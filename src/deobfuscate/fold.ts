import type { NodePath } from "@babel/traverse";
import { traverse, t } from "../babel.js";

type Value = number | string | boolean | null;

// the value of a node if it is a plain literal (or something trivially equal to one)
function literalValue(node: t.Node): { v: Value } | undefined {
  if (t.isNumericLiteral(node)) return { v: node.value };
  if (t.isStringLiteral(node)) return { v: node.value };
  if (t.isBooleanLiteral(node)) return { v: node.value };
  if (t.isNullLiteral(node)) return { v: null };
  if (t.isUnaryExpression(node, { operator: "-" }) && t.isNumericLiteral(node.argument)) return { v: -node.argument.value };
  return undefined;
}

function fromValue(v: Value): t.Expression | undefined {
  if (typeof v === "number") {
    if (!Number.isFinite(v) || Object.is(v, -0)) return undefined;
    return v < 0 ? t.unaryExpression("-", t.numericLiteral(-v)) : t.numericLiteral(v);
  }
  if (typeof v === "string") return t.stringLiteral(v);
  if (typeof v === "boolean") return t.booleanLiteral(v);
  return t.nullLiteral();
}

// truthiness for things we can decide without running anything
function truthy(node: t.Node): boolean | undefined {
  const lit = literalValue(node);
  if (lit) return !!lit.v;
  if (t.isArrayExpression(node) && node.elements.length === 0) return true;
  if (t.isObjectExpression(node) && node.properties.length === 0) return true;
  return undefined;
}

function binary(op: string, a: Value, b: Value): Value | undefined {
  const x = a as any;
  const y = b as any;
  switch (op) {
    case "+": return x + y;
    case "-": return x - y;
    case "*": return x * y;
    case "/": return x / y;
    case "%": return x % y;
    case "**": return x ** y;
    case "&": return x & y;
    case "|": return x | y;
    case "^": return x ^ y;
    case "<<": return x << y;
    case ">>": return x >> y;
    case ">>>": return x >>> y;
    case "==": return x == y;
    case "!=": return x != y;
    case "===": return x === y;
    case "!==": return x !== y;
    case "<": return x < y;
    case ">": return x > y;
    case "<=": return x <= y;
    case ">=": return x >= y;
    default: return undefined;
  }
}

function unary(op: string, node: t.Expression): Value | undefined {
  if (op === "!") {
    const tr = truthy(node);
    return tr === undefined ? undefined : !tr;
  }
  const lit = literalValue(node);
  if (!lit) return undefined;
  const x = lit.v as any;
  switch (op) {
    case "-": return -x;
    case "+": return +x;
    case "~": return ~x;
    default: return undefined;
  }
}

function replaceWithValue(path: NodePath, v: Value | undefined): boolean {
  if (v === undefined) return false;
  const node = fromValue(v);
  if (!node) return false;
  path.replaceWith(node);
  return true;
}

// `if (false) {...}`: keep only the branch that can run. A block with its own
// let/const/class/function must stay a block, otherwise the names leak.
function hasLexicalDeclaration(block: t.BlockStatement): boolean {
  return block.body.some(
    (s) => t.isFunctionDeclaration(s) || t.isClassDeclaration(s) || (t.isVariableDeclaration(s) && s.kind !== "var"),
  );
}

function resolveIf(path: NodePath<t.IfStatement>): void {
  const { test, consequent, alternate } = path.node;
  const tr = truthy(test);
  if (tr === undefined) return;
  const taken = tr ? consequent : alternate;
  if (!taken) {
    path.remove();
  } else if (t.isBlockStatement(taken) && !hasLexicalDeclaration(taken)) {
    path.replaceWithMultiple(taken.body.length ? taken.body : [t.emptyStatement()]);
  } else {
    path.replaceWith(taken);
  }
}

export function foldConstants(ast: t.File): void {
  traverse(ast, {
    IfStatement: { exit: resolveIf },
    UnaryExpression: {
      exit(path) {
        const { operator, argument } = path.node;
        // "-5" is already as folded as it gets
        if (operator === "-" && t.isNumericLiteral(argument)) return;
        replaceWithValue(path, unary(operator, argument));
      },
    },
    BinaryExpression: {
      exit(path) {
        const l = literalValue(path.node.left);
        const r = literalValue(path.node.right);
        if (!l || !r) return;
        replaceWithValue(path, binary(path.node.operator, l.v, r.v));
      },
    },
    LogicalExpression: {
      exit(path) {
        const { left, right, operator } = path.node;
        const lit = literalValue(left);
        if (!lit) return;
        const v = lit.v;
        if (operator === "&&") path.replaceWith(v ? right : left);
        else if (operator === "||") path.replaceWith(v ? left : right);
        else path.replaceWith(v === null ? right : left);
      },
    },
    ConditionalExpression: {
      exit(path) {
        const tr = truthy(path.node.test);
        if (tr === undefined) return;
        path.replaceWith(tr ? path.node.consequent : path.node.alternate);
      },
    },
  });
}

export const OBFUSCATED_NAME = /^_(0x[0-9a-f]+|[a-z]+)$/;

export interface PropagateOptions {
  // inline every literal const, not only the ones that look machine-made
  all?: boolean;
}

// const _0xk = 7;  ... _0xk * (_0xk + 1) ...   ->   7 * (7 + 1)
// Needed to see through predicates that are built from a program-level constant.
export function propagateConstants(ast: t.File, opts: PropagateOptions = {}): void {
  traverse(ast, {
    VariableDeclarator(path) {
      const { id, init } = path.node;
      const decl = path.parent as t.VariableDeclaration;
      if (decl.kind !== "const" || !t.isIdentifier(id) || !init) return;
      if (!opts.all && !OBFUSCATED_NAME.test(id.name)) return;
      if (!literalValue(init)) return;
      const binding = path.scope.getBinding(id.name);
      if (!binding || !binding.constant) return;
      for (const ref of binding.referencePaths) ref.replaceWith(t.cloneNode(init));
      path.remove();
    },
  });
}

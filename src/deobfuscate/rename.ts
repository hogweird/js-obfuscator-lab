import type { Binding } from "@babel/traverse";
import { resetScopes, traverse, t } from "../babel.js";
import { OBFUSCATED_NAME } from "./fold.js";

export interface ReadableNamesOptions {
  // rename every binding, not only the ones that look machine-made
  all?: boolean;
}

const LOOP_INDEX = ["i", "j", "k", "n"];

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function fromInit(init: t.Expression): string {
  if (t.isArrayExpression(init)) return "list";
  if (t.isObjectExpression(init)) return "obj";
  if (t.isStringLiteral(init) || t.isTemplateLiteral(init)) return "text";
  if (t.isNumericLiteral(init) || t.isUnaryExpression(init, { operator: "-" })) return "num";
  if (t.isBooleanLiteral(init)) return "flag";
  if (t.isFunctionExpression(init) || t.isArrowFunctionExpression(init)) return "fn";
  if (t.isNewExpression(init) && t.isIdentifier(init.callee)) return lowerFirst(init.callee.name);
  if (t.isCallExpression(init)) return "result";
  return "value";
}

// a guess at a decent base name from how the binding is declared
function baseName(b: Binding): string {
  const node = b.path.node;
  switch (b.kind) {
    case "param":
      return "arg";
    case "hoisted":
      return "fn";
    case "module":
      return "mod";
  }
  if (b.path.isCatchClause()) return "err";
  if (t.isVariableDeclarator(node)) {
    const decl = b.path.parentPath;
    if (decl?.parentPath?.isForStatement() && decl.parentPath.node.init === decl.node) return "i";
    if (decl?.parentPath?.isForXStatement()) return "item";
    if (node.init) return fromInit(node.init);
  }
  return "value";
}

export function readableNames(ast: t.File, opts: ReadableNamesOptions = {}): void {
  resetScopes();
  const taken = new Set<string>();
  traverse(ast, {
    Identifier(p) {
      taken.add(p.node.name);
    },
  });
  const used = new Map<string, number>();
  const loopIdx = { n: 0 };

  const fresh = (base: string): string => {
    if (base === "i") {
      // for loops get i, j, k, n, then i1, i2 ...
      const idx = loopIdx.n++;
      if (idx < LOOP_INDEX.length && !taken.has(LOOP_INDEX[idx])) {
        taken.add(LOOP_INDEX[idx]);
        return LOOP_INDEX[idx];
      }
      base = "idx";
    }
    let name: string;
    do {
      const count = (used.get(base) ?? 0) + 1;
      used.set(base, count);
      name = count === 1 ? base : base + count;
    } while (taken.has(name));
    taken.add(name);
    return name;
  };

  traverse(ast, {
    Scope(path) {
      for (const [name, binding] of Object.entries(path.scope.bindings)) {
        if (binding.scope !== path.scope) continue;
        if (!opts.all && !OBFUSCATED_NAME.test(name)) continue;
        path.scope.rename(name, fresh(baseName(binding)));
      }
    },
  });
}

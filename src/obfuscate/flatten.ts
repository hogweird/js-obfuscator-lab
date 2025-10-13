import type { NodePath } from "@babel/traverse";
import { traverse, t } from "../babel.js";
import type { Context } from "../context.js";

// Turns   function f() { a(); b(); c(); }
// into    function f() { var s = 17; while (true) { switch (s) { case 17: a(); s = 4; continue; ... } } }
//
// A `switch` body is one lexical scope that is re-created on every trip around the
// loop, so let/const/class declared in one case would be gone in the next. That is
// why top-level declarations are hoisted out as `var` and turned into assignments.
// (const becomes var - fine for a teaching tool, the deobfuscator puts it back.)

const MIN_STATEMENTS = 3;

function hasTopLevelClass(stmts: t.Statement[]): boolean {
  return stmts.some((s) => t.isClassDeclaration(s));
}

function assign(left: t.LVal, right: t.Expression): t.ExpressionStatement {
  return t.expressionStatement(t.assignmentExpression("=", left, right));
}

// `const [a, b] = x, c = 1;` -> a = ..., c = 1;  and the names to hoist
function hoistDeclaration(decl: t.VariableDeclaration, hoisted: Set<string>): t.Statement[] {
  const out: t.Statement[] = [];
  for (const d of decl.declarations) {
    for (const name of Object.keys(t.getBindingIdentifiers(d.id))) hoisted.add(name);
    if (d.init) out.push(assign(d.id, d.init));
  }
  return out;
}

export function flattenFunction(path: NodePath<t.Function>, ctx: Context): boolean {
  const body = path.node.body;
  if (!t.isBlockStatement(body)) return false;
  const fnDecls = body.body.filter((s): s is t.FunctionDeclaration => t.isFunctionDeclaration(s));
  const rest = body.body.filter((s) => !t.isFunctionDeclaration(s));
  if (rest.length < MIN_STATEMENTS || hasTopLevelClass(rest)) return false;

  const hoisted = new Set<string>();
  const blocks: t.Statement[][] = rest.map((s) =>
    t.isVariableDeclaration(s) ? hoistDeclaration(s, hoisted) : [s],
  );

  const ids = ctx.rng.shuffle(blocks.map((_, i) => i * 7 + 3));
  const state = ctx.fresh();
  const cases = blocks.map((stmts, i) => {
    const out = [...stmts];
    const last = out[out.length - 1];
    if (i + 1 < blocks.length) {
      if (!last || !(t.isReturnStatement(last) || t.isThrowStatement(last))) {
        out.push(assign(t.identifier(state), t.numericLiteral(ids[i + 1])), t.continueStatement());
      }
    } else if (!last || !(t.isReturnStatement(last) || t.isThrowStatement(last))) {
      out.push(t.returnStatement());
    }
    return t.switchCase(t.numericLiteral(ids[i]), out);
  });
  ctx.rng.shuffle(cases);

  const prelude: t.Statement[] = [...fnDecls];
  if (hoisted.size) {
    prelude.push(
      t.variableDeclaration("var", [...hoisted].map((n) => t.variableDeclarator(t.identifier(n)))),
    );
  }
  prelude.push(t.variableDeclaration("var", [t.variableDeclarator(t.identifier(state), t.numericLiteral(ids[0]))]));
  body.body = [
    ...prelude,
    t.whileStatement(t.booleanLiteral(true), t.blockStatement([t.switchStatement(t.identifier(state), cases)])),
  ];
  return true;
}

export function flattenControlFlow(ast: t.File, ctx: Context): void {
  traverse(ast, {
    Function: {
      exit(path) {
        flattenFunction(path, ctx);
      },
    },
  });
}

import { traverse, t } from "../babel.js";
import type { Context } from "../context.js";

// wip: turns a function body into  while (true) { switch (state) { ... } }
export function flattenControlFlow(ast: t.File, ctx: Context): void {
  traverse(ast, {
    Function: {
      exit(path) {
        const body = path.node.body;
        if (!t.isBlockStatement(body) || body.body.length < 3) return;
        const stmts = body.body;
        const ids = ctx.rng.shuffle(stmts.map((_, i) => i * 7 + 3));
        const state = ctx.fresh();
        const cases = stmts.map((s, i) => {
          const next = i + 1 < stmts.length ? ids[i + 1] : -1;
          return t.switchCase(t.numericLiteral(ids[i]), [
            s,
            t.expressionStatement(t.assignmentExpression("=", t.identifier(state), t.numericLiteral(next))),
            t.continueStatement(),
          ]);
        });
        ctx.rng.shuffle(cases);
        body.body = [
          t.variableDeclaration("var", [t.variableDeclarator(t.identifier(state), t.numericLiteral(ids[0]))]),
          t.whileStatement(t.booleanLiteral(true), t.blockStatement([t.switchStatement(t.identifier(state), cases)])),
        ];
      },
    },
  });
}

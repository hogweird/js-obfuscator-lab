import { traverse, t, parser } from "../babel.js";
import type { Context } from "../context.js";

export interface StringArrayOptions {
  // placeholder for later: encoding, rotation
}

export function stringArray(ast: t.File, ctx: Context, _opts: StringArrayOptions = {}): void {
  const values: string[] = [];
  const index = new Map<string, number>();
  const arrName = ctx.fresh();

  traverse(ast, {
    StringLiteral(path) {
      const v = path.node.value;
      let i = index.get(v);
      if (i === undefined) {
        i = values.length;
        values.push(v);
        index.set(v, i);
      }
      path.replaceWith(t.memberExpression(t.identifier(arrName), t.numericLiteral(i), true));
      path.skip();
    },
  });

  if (values.length === 0) return;
  const decl = t.variableDeclaration("var", [
    t.variableDeclarator(t.identifier(arrName), t.arrayExpression(values.map((v) => t.stringLiteral(v)))),
  ]);
  ast.program.body.unshift(decl);
}

void parser;

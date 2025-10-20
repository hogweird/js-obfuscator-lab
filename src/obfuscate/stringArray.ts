import type { NodePath } from "@babel/traverse";
import { traverse, t } from "../babel.js";
import { KEY_MAX, decoderSource, encodeString, rotateSource, statements } from "../templates.js";
import type { Context } from "../context.js";

export interface StringArrayOptions {
  // hex-encode the strings (xor with a random key) and add a decoder function
  encode?: boolean;
  // store the array shifted and add a small loop that rotates it back at startup
  rotate?: boolean;
}

// string literals that are syntax, not values: {"a": 1}, class { "m"() {} }, import "x"
function isReplaceable(path: NodePath<t.StringLiteral>): boolean {
  const { parent, node } = path;
  if (t.isImportDeclaration(parent) || t.isExportDeclaration(parent)) return false;
  if (
    (t.isObjectProperty(parent) || t.isObjectMethod(parent) || t.isClassMethod(parent) || t.isClassProperty(parent)) &&
    parent.key === node &&
    !parent.computed
  ) {
    return false;
  }
  return true;
}

export function stringArray(ast: t.File, ctx: Context, opts: StringArrayOptions = {}): void {
  const values: string[] = [];
  const index = new Map<string, number>();
  const arrName = ctx.fresh();
  const decName = opts.encode ? ctx.fresh() : null;
  const key = ctx.rng.int(1, KEY_MAX);

  traverse(ast, {
    StringLiteral(path) {
      if (!isReplaceable(path)) return;
      const v = path.node.value;
      let i = index.get(v);
      if (i === undefined) {
        i = values.length;
        values.push(v);
        index.set(v, i);
      }
      path.replaceWith(
        decName
          ? t.callExpression(t.identifier(decName), [t.numericLiteral(i)])
          : t.memberExpression(t.identifier(arrName), t.numericLiteral(i), true),
      );
      path.skip();
    },
  });

  if (values.length === 0) return;
  const shift = opts.rotate && values.length > 1 ? ctx.rng.int(1, values.length - 1) : 0;
  const encoded = values.map((v) => (opts.encode ? encodeString(v, key) : v));
  // running the rotation loop moves element m of the stored array to (m - shift)
  const stored = encoded.map((_, m) => t.stringLiteral(encoded[(m - shift + encoded.length) % encoded.length]));
  const prelude: t.Statement[] = [
    t.variableDeclaration("var", [t.variableDeclarator(t.identifier(arrName), t.arrayExpression(stored))]),
  ];
  if (shift) prelude.push(...statements(rotateSource(arrName, shift)));
  if (decName) prelude.push(...statements(decoderSource(decName, arrName, key)));
  ast.program.body.unshift(...prelude);
}

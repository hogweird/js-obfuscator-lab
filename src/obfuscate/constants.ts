import type { NodePath } from "@babel/traverse";
import { traverse, t } from "../babel.js";
import type { Context } from "../context.js";

export interface ConstantSplitOptions {
  // how many times a split piece may be split again
  depth?: number;
  // also cut string literals into "ab" + "cd" pieces
  strings?: boolean;
}

const MAX = 1_000_000_000;

function isSplittable(path: NodePath<t.NumericLiteral>): boolean {
  const { node, parent } = path;
  if (!Number.isInteger(node.value) || node.value > MAX) return false;
  // {1: "a"} - a literal key is syntax
  if ((t.isObjectProperty(parent) || t.isObjectMethod(parent)) && parent.key === node && !parent.computed) return false;
  return true;
}

function split(n: number, ctx: Context, depth: number): t.Expression {
  const make = (v: number): t.Expression => (depth > 0 && v > 8 ? split(v, ctx, depth - 1) : t.numericLiteral(v));
  const { rng } = ctx;
  switch (rng.int(0, 2)) {
    case 0: {
      const a = rng.int(0, n + 50);
      // n = (n + a) - a, or a + (n - a) when a <= n
      return a <= n
        ? t.binaryExpression("+", make(a), make(n - a))
        : t.binaryExpression("-", make(a), make(a - n));
    }
    case 1: {
      const a = rng.int(1, 0xffff);
      return t.binaryExpression("^", make(a), make(n ^ a));
    }
    default: {
      const k = rng.int(2, 9);
      const q = Math.floor(n / k);
      const r = n - q * k;
      const prod = t.binaryExpression("*", make(q), t.numericLiteral(k));
      return r === 0 ? prod : t.binaryExpression("+", prod, make(r));
    }
  }
}

function splitString(value: string, ctx: Context): t.Expression {
  const parts = ctx.rng.int(2, Math.min(4, Math.floor(value.length / 2)));
  const cuts = new Set<number>();
  while (cuts.size < parts - 1) cuts.add(ctx.rng.int(1, value.length - 1));
  const points = [0, ...[...cuts].sort((a, b) => a - b), value.length];
  let expr: t.Expression = t.stringLiteral(value.slice(points[0], points[1]));
  for (let i = 1; i < points.length - 1; i++) {
    expr = t.binaryExpression("+", expr, t.stringLiteral(value.slice(points[i], points[i + 1])));
  }
  return expr;
}

export function splitConstants(ast: t.File, ctx: Context, opts: ConstantSplitOptions = {}): void {
  const depth = opts.depth ?? 1;
  traverse(ast, {
    NumericLiteral(path) {
      if (!isSplittable(path)) return;
      path.replaceWith(split(path.node.value, ctx, depth));
      path.skip();
    },
    StringLiteral(path) {
      if (!opts.strings || path.node.value.length < 4) return;
      const { parent, node } = path;
      if (t.isImportDeclaration(parent) || t.isExportDeclaration(parent)) return;
      if ((t.isObjectProperty(parent) || t.isObjectMethod(parent)) && parent.key === node && !parent.computed) return;
      path.replaceWith(splitString(node.value, ctx));
      path.skip();
    },
  });
}

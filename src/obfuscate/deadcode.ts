import { traverse, t, parser } from "../babel.js";
import type { Context } from "../context.js";

export interface DeadCodeOptions {
  // chance (0..1) that a statement gets a junk branch in front of it
  density?: number;
  // "literal": predicates made of plain numbers, "variable": built on a program-level constant
  predicate?: "literal" | "variable";
}

const MESSAGES = ["invalid state", "checksum mismatch", "retry limit reached", "unexpected token", "queue is empty"];

function expr(src: string): t.Expression {
  return parser.parseExpression(src);
}

// Every predicate below is false for any integers, which is easy to prove on paper
// and not so easy to see at a glance - an "opaque predicate".
function falsePredicate(ctx: Context, k: string | null): t.Expression {
  const { rng } = ctx;
  const num = () => (k ? k : String(rng.int(2, 90)));
  const a = num();
  const b = num();
  switch (rng.int(0, 2)) {
    case 0:
      return expr(`(${a} * (${a} + 1)) % 2 === ${rng.pick([1, 3, 5])}`); // n * (n + 1) is always even
    case 1:
      return expr(`(${a} * ${b}) % 4 === 2 && ${a} === ${b}`); // squares are 0 or 1 mod 4
    default:
      return expr(`(${a} ^ ${b}) !== 0 && ${a} === ${b}`);
  }
}

function junk(ctx: Context): t.Statement[] {
  const { rng } = ctx;
  const x = ctx.fresh();
  const n = () => rng.int(3, 999);
  switch (rng.int(0, 2)) {
    case 0:
      return parser.parse(`let ${x} = ${n()} * ${n()}; ${x} ^= ${n()}; console.log(${x});`).program.body;
    case 1:
      return parser.parse(`for (let ${x} = 0; ${x} < ${n()}; ${x}++) { console.log(${x} * ${n()}); }`).program.body;
    default:
      return parser.parse(`let ${x} = "${rng.pick(MESSAGES)}"; throw new Error(${x});`).program.body;
  }
}

export function insertDeadCode(ast: t.File, ctx: Context, opts: DeadCodeOptions = {}): void {
  const density = opts.density ?? 0.3;
  const mode = opts.predicate ?? "literal";
  let k: string | null = null;
  if (mode === "variable") {
    k = ctx.fresh();
    ast.program.body.unshift(
      t.variableDeclaration("const", [t.variableDeclarator(t.identifier(k), t.numericLiteral(ctx.rng.int(5, 60)))]),
    );
  }

  const inserted = new WeakSet<t.Node>();
  traverse(ast, {
    BlockStatement(path) {
      if (inserted.has(path.node)) return path.skip();
      const out: t.Statement[] = [];
      for (const stmt of path.node.body) {
        if (ctx.rng.next() < density) {
          const block = t.blockStatement(junk(ctx));
          inserted.add(block);
          out.push(t.ifStatement(falsePredicate(ctx, k), block));
        }
        out.push(stmt);
      }
      path.node.body = out;
    },
  });
}

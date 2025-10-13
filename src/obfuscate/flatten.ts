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
    if (d.init) out.push(assign(d.id as t.LVal, d.init));
  }
  return out;
}

const terminates = (s: t.Statement | undefined) => !!s && (t.isReturnStatement(s) || t.isThrowStatement(s));

export interface FlattenOptions {
  // split top-level `if` statements into separate dispatcher states
  branches?: boolean;
}

export function flattenFunction(path: NodePath<t.Function>, ctx: Context, opts: FlattenOptions = {}): boolean {
  const body = path.node.body;
  if (!t.isBlockStatement(body)) return false;
  const fnDecls = body.body.filter((s): s is t.FunctionDeclaration => t.isFunctionDeclaration(s));
  const rest = body.body.filter((s) => !t.isFunctionDeclaration(s));
  if (rest.length < MIN_STATEMENTS || hasTopLevelClass(rest)) return false;
  const branches = opts.branches ?? true;

  const hoisted = new Set<string>();
  const n = rest.length;
  const isBranch = (s: t.Statement): s is t.IfStatement => branches && t.isIfStatement(s);

  // one id for each statement, two more for the arms of every split `if`
  let total = n;
  for (const s of rest) if (isBranch(s)) total += s.alternate ? 2 : 1;
  const lastIsPlainIf = isBranch(rest[n - 1]) && !(rest[n - 1] as t.IfStatement).alternate;
  if (lastIsPlainIf) total += 1;
  const pool = ctx.rng.shuffle(Array.from({ length: total }, (_, i) => i * 7 + 3));
  let take = 0;
  const entry = rest.map(() => pool[take++]);
  const exitId = lastIsPlainIf ? pool[take++] : -1;
  const state = ctx.fresh();

  const jump = (target: number): t.Statement[] => [
    assign(t.identifier(state), t.numericLiteral(target)),
    t.continueStatement(),
  ];
  // what comes after statement i: the next statement's state, or leave the function
  const after = (i: number, stmts: t.Statement[]): t.Statement[] => {
    if (terminates(stmts[stmts.length - 1])) return stmts;
    return i + 1 < n ? [...stmts, ...jump(entry[i + 1])] : [...stmts, t.returnStatement()];
  };
  const asBlock = (s: t.Statement) => (t.isBlockStatement(s) ? s : t.blockStatement([s]));

  const cases: t.SwitchCase[] = [];
  rest.forEach((s, i) => {
    if (isBranch(s)) {
      const thenId = pool[take++];
      const elseId = s.alternate ? pool[take++] : i + 1 < n ? entry[i + 1] : exitId;
      const test = t.conditionalExpression(s.test, t.numericLiteral(thenId), t.numericLiteral(elseId));
      cases.push(t.switchCase(t.numericLiteral(entry[i]), [assign(t.identifier(state), test), t.continueStatement()]));
      const arm = (id: number, stmt: t.Statement) =>
        cases.push(t.switchCase(t.numericLiteral(id), after(i, [asBlock(stmt)])));
      arm(thenId, s.consequent);
      if (s.alternate) arm(elseId, s.alternate);
      return;
    }
    const stmts = t.isVariableDeclaration(s) ? hoistDeclaration(s, hoisted) : [s];
    cases.push(t.switchCase(t.numericLiteral(entry[i]), after(i, stmts)));
  });
  if (lastIsPlainIf) cases.push(t.switchCase(t.numericLiteral(exitId), [t.returnStatement()]));
  ctx.rng.shuffle(cases);

  const prelude: t.Statement[] = [...fnDecls];
  if (hoisted.size) {
    prelude.push(
      t.variableDeclaration("var", [...hoisted].map((h) => t.variableDeclarator(t.identifier(h)))),
    );
  }
  prelude.push(t.variableDeclaration("var", [t.variableDeclarator(t.identifier(state), t.numericLiteral(entry[0]))]));
  body.body = [
    ...prelude,
    t.whileStatement(t.booleanLiteral(true), t.blockStatement([t.switchStatement(t.identifier(state), cases)])),
  ];
  return true;
}

export function flattenControlFlow(ast: t.File, ctx: Context, opts: FlattenOptions = {}): void {
  traverse(ast, {
    Function: {
      exit(path) {
        flattenFunction(path, ctx, opts);
      },
    },
  });
}

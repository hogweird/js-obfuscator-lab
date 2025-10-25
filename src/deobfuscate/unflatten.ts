import type { NodePath } from "@babel/traverse";
import { resetScopes, traverse, t } from "../babel.js";

// Reverses control-flow flattening:
//
//   var s = 17; while (true) { switch (s) { case 17: a(); s = 4; continue; case 4: b(); return; } }
//
// becomes  a(); b();  by following the state variable from its initial value.
// Needs the state numbers to be plain literals, so run constant folding first.
// Anything that does not look exactly like the shape we produce is left alone.

class Bail extends Error {}

type Term =
  | { kind: "jump"; to: number }
  | { kind: "cond"; test: t.Expression; a: number; b: number }
  | { kind: "end" };

interface Parsed {
  stmts: t.Statement[];
  term: Term;
}

function isTrue(node: t.Expression | null | undefined): boolean {
  if (node === null || node === undefined) return true; // for (;;)
  return t.isBooleanLiteral(node, { value: true }) || (t.isNumericLiteral(node) && node.value !== 0);
}

// `s = <expr>;` where s is the state variable
function stateAssign(stmt: t.Statement | undefined, state: string): t.Expression | undefined {
  if (!stmt || !t.isExpressionStatement(stmt)) return undefined;
  const e = stmt.expression;
  if (!t.isAssignmentExpression(e, { operator: "=" }) || !t.isIdentifier(e.left, { name: state })) return undefined;
  return e.right;
}

function num(node: t.Node): number {
  if (!t.isNumericLiteral(node)) throw new Bail();
  return node.value;
}

function parseCase(body: t.Statement[], state: string): Parsed {
  const last = body[body.length - 1];
  if (last && t.isContinueStatement(last) && !last.label) {
    const rhs = stateAssign(body[body.length - 2], state);
    if (!rhs) throw new Bail();
    const stmts = body.slice(0, -2);
    if (t.isNumericLiteral(rhs)) return { stmts, term: { kind: "jump", to: rhs.value } };
    if (t.isConditionalExpression(rhs)) {
      return { stmts, term: { kind: "cond", test: rhs.test, a: num(rhs.consequent), b: num(rhs.alternate) } };
    }
    throw new Bail();
  }
  return { stmts: body, term: { kind: "end" } };
}

function asBlock(stmts: t.Statement[]): t.BlockStatement {
  return stmts.length === 1 && t.isBlockStatement(stmts[0]) ? stmts[0] : t.blockStatement(stmts);
}

function rebuild(entry: number, cases: Map<number, t.Statement[]>, state: string): t.Statement[] {
  const seen = new Set<number>();
  const get = (id: number): Parsed => {
    const body = cases.get(id);
    if (!body) throw new Bail();
    return parseCase(body, state);
  };

  // follow a branch arm until it jumps somewhere or ends
  const arm = (id: number): { stmts: t.Statement[]; next?: number } => {
    if (seen.has(id)) throw new Bail();
    seen.add(id);
    const c = get(id);
    if (c.term.kind === "cond") throw new Bail(); // we never nest these
    return { stmts: c.stmts, next: c.term.kind === "jump" ? c.term.to : undefined };
  };

  const out: t.Statement[] = [];
  let id: number | undefined = entry;
  while (id !== undefined) {
    if (seen.has(id)) throw new Bail(); // a loop in the state graph: not ours
    seen.add(id);
    const c = get(id);
    out.push(...c.stmts);
    if (c.term.kind === "end") break;
    if (c.term.kind === "jump") {
      id = c.term.to;
      continue;
    }
    const { test, a, b } = c.term;
    const thenArm = arm(a);
    let join: number | undefined;
    let elseStmts: t.Statement[] | undefined;
    if (thenArm.next === b) {
      join = b; // no else branch: the "then" arm falls straight into the else target
    } else {
      const elseArm = arm(b);
      join = thenArm.next ?? elseArm.next;
      const consistent = (n?: number) => n === undefined || n === join;
      if (!consistent(thenArm.next) || !consistent(elseArm.next)) throw new Bail();
      elseStmts = elseArm.stmts;
    }
    out.push(t.ifStatement(test, asBlock(thenArm.stmts), elseStmts ? asBlock(elseStmts) : null));
    id = join;
  }
  return out;
}

// the flattener adds `return;` at the end of every exit path; at the very end of a function it is noise
function dropTrailingReturn(stmts: t.Statement[]): void {
  const last = stmts[stmts.length - 1];
  if (!last) return;
  if (t.isReturnStatement(last) && !last.argument) {
    stmts.pop();
  } else if (t.isIfStatement(last)) {
    for (const branch of [last.consequent, last.alternate]) {
      if (branch && t.isBlockStatement(branch)) dropTrailingReturn(branch.body);
    }
    if (last.alternate && t.isBlockStatement(last.alternate) && last.alternate.body.length === 0) last.alternate = null;
  }
}

function usesName(stmts: t.Statement[], name: string): boolean {
  let found = false;
  for (const s of stmts) t.traverseFast(s, (n) => void (t.isIdentifier(n, { name }) && (found = true)));
  return found;
}

export function unflattenFunction(path: NodePath<t.Function>): boolean {
  const body = path.node.body;
  if (!t.isBlockStatement(body)) return false;
  const stmts = body.body;

  const loopAt = stmts.findIndex(
    (s) =>
      (t.isWhileStatement(s) && isTrue(s.test)) || (t.isForStatement(s) && !s.init && !s.update && isTrue(s.test)),
  );
  if (loopAt < 0 || loopAt !== stmts.length - 1) return false;
  const loop = stmts[loopAt] as t.WhileStatement | t.ForStatement;
  if (!t.isBlockStatement(loop.body) || loop.body.body.length !== 1) return false;
  const sw = loop.body.body[0];
  if (!t.isSwitchStatement(sw) || !t.isIdentifier(sw.discriminant)) return false;
  const state = sw.discriminant.name;

  try {
    // initial state
    let entry: number | undefined;
    const prelude: t.Statement[] = [];
    for (const s of stmts.slice(0, loopAt)) {
      if (t.isVariableDeclaration(s) && s.declarations.length === 1) {
        const d = s.declarations[0];
        if (t.isIdentifier(d.id, { name: state }) && t.isNumericLiteral(d.init)) {
          entry = d.init.value;
          continue;
        }
      }
      prelude.push(s);
    }
    if (entry === undefined) return false;

    const cases = new Map<number, t.Statement[]>();
    for (const c of sw.cases) {
      if (!c.test) throw new Bail();
      cases.set(num(c.test), c.consequent);
    }
    const rebuilt = rebuild(entry, cases, state);
    dropTrailingReturn(rebuilt);
    if (usesName(rebuilt, state)) throw new Bail();
    body.body = [...prelude, ...rebuilt];
    return true;
  } catch (e) {
    if (e instanceof Bail) return false;
    throw e;
  }
}

export function unflattenControlFlow(ast: t.File): void {
  resetScopes();
  traverse(ast, {
    Function: {
      exit(path) {
        unflattenFunction(path);
      },
    },
  });
}

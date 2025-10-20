import type { NodePath } from "@babel/traverse";
import { resetScopes, traverse, t } from "../babel.js";
import { fingerprint } from "../fingerprint.js";
import { decodeString, decoderSource, rotateSource, statements } from "../templates.js";
import { OBFUSCATED_NAME } from "./fold.js";

const ROTATE_SHAPE = fingerprint(
  ((statements(rotateSource("a", 1))[0] as t.ExpressionStatement).expression as t.CallExpression).callee as t.FunctionExpression,
).shape;
const DECODER_SHAPE = fingerprint(statements(decoderSource("d", "a", 1))[0] as t.FunctionDeclaration).shape;

export interface StringDecodeOptions {
  // also inline arrays whose name does not look machine-made
  all?: boolean;
}

function stringElements(node: t.ArrayExpression): string[] | undefined {
  const out: string[] = [];
  for (const el of node.elements) {
    if (!t.isStringLiteral(el)) return undefined;
    out.push(el.value);
  }
  return out;
}

// is `ref` the `arr` in `arr[3]` (and not being assigned to)?
function indexOf(ref: NodePath, size: number): number | undefined {
  const parent = ref.parentPath;
  if (!parent || !parent.isMemberExpression({ computed: true }) || parent.node.object !== ref.node) return undefined;
  const prop = parent.node.property;
  if (!t.isNumericLiteral(prop) || prop.value >= size) return undefined;
  const gp = parent.parentPath;
  if (gp && (gp.isAssignmentExpression({ left: parent.node }) || gp.isUpdateExpression())) return undefined;
  return prop.value;
}

interface Rotation {
  stmt: NodePath;
  by: number;
}

// (function (a, n) { while (n--) a.push(a.shift()); })(_0xarr, 5);
function asRotation(ref: NodePath): Rotation | undefined {
  const call = ref.parentPath;
  if (!call?.isCallExpression() || call.node.arguments[0] !== ref.node || call.node.arguments.length !== 2) return undefined;
  const { callee, arguments: args } = call.node;
  if (!t.isFunctionExpression(callee) || !t.isNumericLiteral(args[1])) return undefined;
  if (fingerprint(callee).shape !== ROTATE_SHAPE || !call.parentPath?.isExpressionStatement()) return undefined;
  return { stmt: call.parentPath, by: args[1].value };
}

function rotateLeft<T>(items: T[], by: number): T[] {
  return items.map((_, j) => items[(j + by) % items.length]);
}

// splits the references of the array into the rotation call (if any) and everything else
function partitionRefs(refs: NodePath[]): { rotation?: Rotation; others: NodePath[] } {
  let rotation: Rotation | undefined;
  const others: NodePath[] = [];
  for (const r of refs) {
    const rot = asRotation(r);
    if (rot && !rotation) rotation = rot;
    else others.push(r);
  }
  return { rotation, others };
}

// function _0xd(i) { var s = _0xarr[i] ... ^ KEY ... }  plus calls  _0xd(3)
function decodeWithDecoder(program: NodePath<t.Program>): void {
  for (const fnPath of program.get("body")) {
    if (!fnPath.isFunctionDeclaration() || !fnPath.node.id) continue;
    const fp = fingerprint(fnPath.node);
    if (fp.shape !== DECODER_SHAPE || fp.key === undefined || fp.free.length !== 1) continue;

    const arrBinding = program.scope.getBinding(fp.free[0]);
    const decoderBinding = program.scope.getBinding(fnPath.node.id.name);
    const decl = arrBinding?.path;
    if (!arrBinding || !decoderBinding || !decl?.isVariableDeclarator() || !t.isArrayExpression(decl.node.init)) continue;
    const stored = stringElements(decl.node.init);
    if (!stored || arrBinding.constantViolations.length) continue;
    // the array may only be read by the decoder itself (and rotated once at startup)
    const { rotation, others } = partitionRefs(arrBinding.referencePaths);
    if (others.some((r) => !r.findParent((p) => p.node === fnPath.node))) continue;

    const key = fp.key;
    const logical = rotation ? rotateLeft(stored, rotation.by) : stored;
    const values = logical.map((v) => decodeString(v, key));
    const calls = decoderBinding.referencePaths.map((ref) => {
      const call = ref.parentPath;
      if (!call?.isCallExpression() || call.node.callee !== ref.node || call.node.arguments.length !== 1) return undefined;
      const arg = call.node.arguments[0];
      return t.isNumericLiteral(arg) && arg.value < values.length ? { call, i: arg.value } : undefined;
    });
    if (calls.some((c) => !c)) continue;

    for (const c of calls) c!.call.replaceWith(t.stringLiteral(values[c!.i]));
    fnPath.remove();
    rotation?.stmt.remove();
    decl.remove();
  }
}

function decodePlainArrays(program: NodePath<t.Program>, opts: StringDecodeOptions): void {
  for (const stmt of program.get("body")) {
    if (!stmt.isVariableDeclaration()) continue;
    for (const decl of stmt.get("declarations")) {
      const { id, init } = decl.node;
      if (!t.isIdentifier(id) || !t.isArrayExpression(init)) continue;
      if (!opts.all && !OBFUSCATED_NAME.test(id.name)) continue;
      const values = stringElements(init);
      const binding = program.scope.getBinding(id.name);
      if (!values || !binding || binding.constantViolations.length) continue;

      const { rotation, others } = partitionRefs(binding.referencePaths);
      const logical = rotation ? rotateLeft(values, rotation.by) : values;
      const sites = others.map((ref) => ({ ref, i: indexOf(ref, values.length) }));
      if (sites.some((s) => s.i === undefined)) continue; // somebody uses the array in another way
      for (const { ref, i } of sites) ref.parentPath!.replaceWith(t.stringLiteral(logical[i!]));
      rotation?.stmt.remove();
      decl.remove();
    }
  }
}

export function decodeStrings(ast: t.File, opts: StringDecodeOptions = {}): void {
  resetScopes();
  traverse(ast, {
    Program(program) {
      decodeWithDecoder(program);
      decodePlainArrays(program, opts);
      program.stop();
    },
  });
}

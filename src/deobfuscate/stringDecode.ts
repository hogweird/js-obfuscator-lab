import type { NodePath } from "@babel/traverse";
import { traverse, t } from "../babel.js";
import { OBFUSCATED_NAME } from "./fold.js";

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

export function decodeStrings(ast: t.File, opts: StringDecodeOptions = {}): void {
  traverse(ast, {
    Program(program) {
      for (const stmt of program.get("body")) {
        if (!stmt.isVariableDeclaration()) continue;
        for (const decl of stmt.get("declarations")) {
          const { id, init } = decl.node;
          if (!t.isIdentifier(id) || !t.isArrayExpression(init)) continue;
          if (!opts.all && !OBFUSCATED_NAME.test(id.name)) continue;
          const values = stringElements(init);
          const binding = program.scope.getBinding(id.name);
          if (!values || !binding || binding.constantViolations.length) continue;

          const sites = binding.referencePaths.map((ref) => ({ ref, i: indexOf(ref, values.length) }));
          if (sites.some((s) => s.i === undefined)) continue; // somebody uses the array in another way
          for (const { ref, i } of sites) ref.parentPath!.replaceWith(t.stringLiteral(values[i!]));
          decl.remove();
        }
      }
    },
  });
}

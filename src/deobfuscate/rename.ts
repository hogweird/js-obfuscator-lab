import { traverse, t } from "../babel.js";
import { OBFUSCATED_NAME } from "./fold.js";

// first version: just v1, v2, ... in order of appearance
export function readableNames(ast: t.File): void {
  const taken = new Set<string>();
  traverse(ast, {
    Identifier(p) {
      taken.add(p.node.name);
    },
  });
  let n = 0;
  traverse(ast, {
    Scope(path) {
      for (const [name, binding] of Object.entries(path.scope.bindings)) {
        if (binding.scope !== path.scope || !OBFUSCATED_NAME.test(name)) continue;
        let fresh: string;
        do fresh = "v" + ++n;
        while (taken.has(fresh));
        taken.add(fresh);
        path.scope.rename(name, fresh);
      }
    },
  });
}

import { traverse, t } from "../babel.js";
import type { Context } from "../context.js";

// first version: give every binding a new name, v0, v1, ...
export function renameIdentifiers(ast: t.File, _ctx: Context): void {
  let n = 0;
  traverse(ast, {
    Scope(path) {
      for (const name of Object.keys(path.scope.bindings)) {
        const b = path.scope.bindings[name];
        if (b.scope !== path.scope) continue;
        path.scope.rename(name, "v" + n++);
      }
    },
  });
}

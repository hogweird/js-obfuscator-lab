import { traverse, t } from "../babel.js";
import type { Context } from "../context.js";

export type NameStyle = "short" | "hex";

export interface RenameOptions {
  style?: NameStyle;
  // rename program-level names too (default). Turn off when other scripts call into this one.
  topLevel?: boolean;
}

const RESERVED = new Set(["do", "if", "in", "of", "as", "is"]);

function shortName(i: number): string {
  // _a .. _z, _aa, _ab, ...
  let s = "";
  i += 1;
  while (i > 0) {
    i--;
    s = String.fromCharCode(97 + (i % 26)) + s;
    i = Math.floor(i / 26);
  }
  return "_" + s;
}

// direct eval and `with` can reach variables by name at run time, so renaming them would break the program
export function usesDynamicScope(ast: t.File): boolean {
  let found = false;
  traverse(ast, {
    WithStatement(p) {
      found = true;
      p.stop();
    },
    CallExpression(p) {
      if (t.isIdentifier(p.node.callee, { name: "eval" })) {
        found = true;
        p.stop();
      }
    },
  });
  return found;
}

export function collectNames(ast: t.File): Set<string> {
  const names = new Set<string>();
  traverse(ast, {
    Identifier(p) {
      names.add(p.node.name);
    },
  });
  return names;
}

// Renames every declared binding. Free variables (console, Math, ...) are left
// alone, and so are names we already made up (_0x....), so running the pass twice
// or after the string array pass does not shuffle helpers around.
export function renameIdentifiers(ast: t.File, ctx: Context, opts: RenameOptions = {}): void {
  const style = opts.style ?? "hex";
  if (usesDynamicScope(ast)) return;
  for (const n of collectNames(ast)) ctx.used.add(n);
  let counter = 0;
  const next = () => {
    if (style === "hex") return ctx.fresh("_0x");
    let name: string;
    do {
      name = shortName(counter++);
    } while (ctx.used.has(name) || RESERVED.has(name));
    ctx.used.add(name);
    return name;
  };

  traverse(ast, {
    Scope(path) {
      for (const name of Object.keys(path.scope.bindings)) {
        const b = path.scope.bindings[name];
        if (b.scope !== path.scope) continue;
        if (name.startsWith("_0x")) continue;
        if (opts.topLevel === false && path.isProgram()) continue;
        path.scope.rename(name, next());
      }
    },
  });
}

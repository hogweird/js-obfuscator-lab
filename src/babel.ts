// @babel/traverse and @babel/generator are CJS with a `default` export; depending on
// who loads them (node ESM, vite, vitest) we get the function or the module object.
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";
import generateModule from "@babel/generator";
import * as t from "@babel/types";

type Mod<T> = T | { default: T };
const unwrap = <T>(m: Mod<T>): T =>
  typeof m === "function" ? m : (m as { default: T }).default;

export const traverse = unwrap(traverseModule as Mod<typeof traverseModule>);
export const generate = unwrap(generateModule as Mod<typeof generateModule>);
export { parser, t };

export function parse(code: string) {
  return parser.parse(code, { sourceType: "script", allowReturnOutsideFunction: false });
}

export function print(ast: t.File): string {
  return generate(ast, { comments: false }).code;
}

// scopes and bindings are cached per node; after we splice nodes in by hand
// the cache is stale, so passes that care about bindings start with this
export function resetScopes(): void {
  traverse.cache.clear();
}

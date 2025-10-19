import { t } from "./babel.js";

// A name-independent description of a piece of code, so the deobfuscator can
// recognise "the decoder function" even after its variables were renamed.
//  - names declared inside the function are numbered in order of appearance
//  - the right side of `x ^ <number>` is replaced by a hole and returned as `key`
//  - other free names (the string array) become a hole too and are returned in `free`

const KNOWN_GLOBALS = new Set(["String", "parseInt"]);

export interface Fingerprint {
  shape: string;
  key?: number;
  free: string[];
}

function declaredNames(fn: t.Function): Set<string> {
  const names = new Set<string>();
  for (const p of fn.params) for (const n of Object.keys(t.getBindingIdentifiers(p))) names.add(n);
  t.traverseFast(fn.body, (node) => {
    if (t.isVariableDeclarator(node)) for (const n of Object.keys(t.getBindingIdentifiers(node.id))) names.add(n);
  });
  return names;
}

export function fingerprint(fn: t.Function): Fingerprint {
  const local = declaredNames(fn);
  const numbered = new Map<string, number>();
  const free: string[] = [];
  let key: number | undefined;

  const walk = (node: t.Node | null | undefined, isProp = false): string => {
    if (!node) return "_";
    if (t.isIdentifier(node)) {
      if (isProp) return `.${node.name}`;
      if (local.has(node.name)) {
        if (!numbered.has(node.name)) numbered.set(node.name, numbered.size);
        return `$${numbered.get(node.name)}`;
      }
      if (KNOWN_GLOBALS.has(node.name)) return node.name;
      if (!free.includes(node.name)) free.push(node.name);
      return "?";
    }
    if (t.isNumericLiteral(node)) return `n${node.value}`;
    if (t.isStringLiteral(node)) return `s${JSON.stringify(node.value)}`;
    if (t.isBinaryExpression(node, { operator: "^" }) && t.isNumericLiteral(node.right)) {
      key = node.right.value;
      return `(${walk(node.left)}^KEY)`;
    }
    const attrs = ["operator", "kind", "computed", "prefix"]
      .map((a) => ((node as any)[a] !== undefined ? `${a}=${(node as any)[a]}` : ""))
      .join(",");
    const parts = (t.VISITOR_KEYS[node.type] ?? []).map((k) => {
      const child = (node as any)[k];
      if (Array.isArray(child)) return `[${child.map((c: t.Node) => walk(c)).join(",")}]`;
      return walk(child, t.isMemberExpression(node) && k === "property" && !node.computed);
    });
    return `${node.type}<${attrs}>(${parts.join(",")})`;
  };

  // params and body only - the function's own name does not matter
  const shape = `${fn.params.map((p) => walk(p)).join(",")}|${walk(fn.body)}`;
  return { shape, key, free };
}

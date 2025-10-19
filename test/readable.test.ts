import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { readableNames } from "../src/deobfuscate/rename.js";

function run(code: string) {
  const ast = parse(code);
  readableNames(ast);
  return print(ast);
}

describe("readableNames", () => {
  it("replaces machine names", () => {
    const out = run("function _0xaa11(_0xbb22) { return _0xbb22 + 1; }\n_0xaa11(1);");
    expect(out).not.toMatch(/_0x/);
  });

  it("keeps names a human chose", () => {
    const code = "function total(items) {\n  return items.length;\n}";
    expect(run(code)).toBe(code);
  });
});

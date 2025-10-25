import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { restoreDeclarations } from "../src/deobfuscate/declarations.js";

function run(code: string) {
  const ast = parse(code);
  restoreDeclarations(ast);
  return print(ast);
}

describe("restoreDeclarations", () => {
  it("merges var + first assignment", () => {
    const out = run("function f() {\n  var a, b;\n  a = 1;\n  b = a + 1;\n  b = b * 2;\n  return b;\n}");
    expect(out).toBe("function f() {\n  const a = 1;\n  let b = a + 1;\n  b = b * 2;\n  return b;\n}");
  });

  it("does not move a declaration behind an earlier use", () => {
    const code = "function f() {\n  var a;\n  g(a);\n  a = 1;\n  return a;\n}";
    expect(run(code)).toBe(code);
  });

  it("leaves it alone when a nested function could run first", () => {
    const code = "function f() {\n  var a;\n  function g() {\n    return a;\n  }\n  a = 1;\n  return g();\n}";
    expect(run(code)).toBe(code);
  });

  it("does not touch assignments buried in blocks", () => {
    const code = "function f(c) {\n  var a;\n  if (c) {\n    a = 1;\n  }\n  return a;\n}";
    expect(run(code)).toBe(code);
  });
});

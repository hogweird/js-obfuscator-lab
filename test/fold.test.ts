import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { foldConstants, propagateConstants } from "../src/deobfuscate/fold.js";

function fold(code: string) {
  const ast = parse(code);
  foldConstants(ast);
  return print(ast);
}

describe("foldConstants", () => {
  it("folds arithmetic", () => {
    expect(fold("x = 2 * 3 + 4;")).toBe("x = 10;");
    expect(fold("x = (12 ^ 5) - (1 << 4);")).toBe("x = -7;");
  });

  it("folds string concatenation", () => {
    expect(fold('x = "ab" + "cd" + "ef";')).toBe('x = "abcdef";');
  });

  it("leaves things with variables alone", () => {
    expect(fold("x = y + 2 * 3;")).toBe("x = y + 6;");
  });

  it("does not turn division by zero into a literal", () => {
    expect(fold("x = 1 / 0;")).toBe("x = 1 / 0;");
  });

  it("decides conditions", () => {
    expect(fold("x = 3 > 2 ? a : b;")).toBe("x = a;");
    expect(fold("x = (1 === 2) && f();")).toBe("x = false;");
  });

  it("removes branches that can never run", () => {
    expect(fold("if (2 * 2 === 5) { launch(); } done();")).toBe("done();");
    expect(fold("if (1 < 2) { a(); b(); } else { c(); }")).toBe("a();\nb();");
  });

  it("keeps a block that declares something", () => {
    expect(fold("if (true) { let x = 1; use(x); }")).toBe("{\n  let x = 1;\n  use(x);\n}");
  });

  it("treats !![] and ![] as constants", () => {
    expect(fold("x = !![]; y = ![]; z = !0;")).toBe("x = true;\ny = false;\nz = true;");
  });

  it("inlines machine-made constants and then folds the predicate", () => {
    const ast = parse("const _0xab12 = 7; if (_0xab12 * (_0xab12 + 1) % 2 === 1) { trap(); } real();");
    propagateConstants(ast);
    foldConstants(ast);
    expect(print(ast)).toBe("real();");
  });

  it("leaves ordinary constants unless asked", () => {
    const code = "const limit = 10;\nuse(limit);";
    const a = parse(code);
    propagateConstants(a);
    expect(print(a)).toBe(code);
    const b = parse(code);
    propagateConstants(b, { all: true });
    expect(print(b)).toBe("use(10);");
  });
});

import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { readableNames } from "../src/deobfuscate/rename.js";
import { runSample } from "../src/run.js";

function run(code: string, all = false) {
  const ast = parse(code);
  readableNames(ast, { all });
  return print(ast);
}

describe("readableNames", () => {
  it("replaces machine names", () => {
    const out = run("function _0xaa11(_0xbb22) { return _0xbb22 + 1; }\n_0xaa11(1);");
    expect(out).not.toMatch(/_0x/);
    expect(out).toBe("function fn(arg) {\n  return arg + 1;\n}\nfn(1);");
  });

  it("names things after what they are initialised with", () => {
    const out = run('var _0xa = [], _0xb = {}, _0xc = "x", _0xd = 3, _0xe = new Map();\nuse(_0xa, _0xb, _0xc, _0xd, _0xe);');
    expect(out).toContain("use(list, obj, text, num, map);");
  });

  it("uses i, j for loop counters and numbers duplicates", () => {
    const out = run("function _0x1(_0x2, _0x3) {\n  for (var _0x4 = 0; _0x4 < 3; _0x4++) for (var _0x5 = 0; _0x5 < 3; _0x5++) f(_0x4, _0x5);\n}");
    expect(out).toContain("for (var i = 0");
    expect(out).toContain("for (var j = 0");
    expect(out).toContain("function fn(arg, arg2)");
  });

  it("does not collide with names that exist", () => {
    const out = run("var list = 1;\nvar _0x9 = [];\nuse(list, _0x9);");
    expect(out).toContain("use(list, list2);");
  });

  it("keeps names a human chose, unless told otherwise", () => {
    const code = "function total(items) {\n  return items.length;\n}";
    expect(run(code)).toBe(code);
    expect(run(code, true)).toBe("function fn(arg) {\n  return arg.length;\n}");
  });

  it("does not change what the code does", () => {
    const code = "function _0xa(_0xb) { var _0xc = []; for (var _0xd = 0; _0xd < _0xb; _0xd++) _0xc.push(_0xd * 2); return _0xc.join('-'); }\nconsole.log(_0xa(4));";
    expect(runSample(run(code))).toEqual(runSample(code));
  });
});

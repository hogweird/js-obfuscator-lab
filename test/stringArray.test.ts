import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { stringArray } from "../src/obfuscate/stringArray.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function apply(code: string, encode = false) {
  const ast = parse(code);
  stringArray(ast, createContext(7), { encode });
  return print(ast);
}

describe("stringArray", () => {
  it("moves literals into one array", () => {
    const out = apply('console.log("hello", "world", "hello");');
    expect(out).toMatch(/^var _0x[0-9a-f]{4} = \["hello", "world"\];/);
    expect(out.match(/hello/g)).toHaveLength(1);
  });

  it("does not touch property keys", () => {
    const code = 'var o = {"a-b": 1, c: "x"}; console.log(o["a-b"], o.c, "a-b" in o);';
    const out = apply(code);
    expect(out).toContain('"a-b": 1');
    expect(runSample(out)).toEqual(runSample(code));
  });

  it("encodes the array when asked to", () => {
    const out = apply('console.log("hello", "world");', true);
    expect(out).not.toContain("hello");
    expect(out).toContain("String.fromCharCode");
    expect(runSample(out).logs).toEqual(["hello world"]);
  });

  it("encodes non-ascii text too", () => {
    const code = 'console.log("zlutoucky kun \u00fap\u011bl \u010f\u00e1belsk\u00e9 \u00f3dy");';
    expect(runSample(apply(code, true))).toEqual(runSample(code));
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code))).toEqual(runSample(code));
      expect(runSample(apply(code, true))).toEqual(runSample(code));
    });
  }
});

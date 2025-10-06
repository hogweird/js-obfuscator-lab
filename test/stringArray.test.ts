import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { stringArray } from "../src/obfuscate/stringArray.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function apply(code: string) {
  const ast = parse(code);
  stringArray(ast, createContext(7));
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

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code))).toEqual(runSample(code));
    });
  }
});

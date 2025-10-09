import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { splitConstants } from "../src/obfuscate/constants.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function apply(code: string, seed = 3, depth = 1) {
  const ast = parse(code);
  splitConstants(ast, createContext(seed), { depth });
  return print(ast);
}

describe("splitConstants", () => {
  it("replaces numbers with expressions that evaluate to the same value", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const out = apply("console.log(0, 1, 7, 255, 4096, 123456);", seed, 2);
      expect(runSample(out).logs).toEqual(["0 1 7 255 4096 123456"]);
    }
  });

  it("actually changes the literal", () => {
    expect(apply("var x = 1234;")).not.toContain("1234");
  });

  it("keeps numeric property keys", () => {
    const out = apply("var o = {5: "five"}; console.log(o[5]);");
    expect(out).toContain('5: "five"');
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code, 9, 2))).toEqual(runSample(code));
    });
  }
});

import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { insertDeadCode } from "../src/obfuscate/deadcode.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function apply(code: string, predicate: "literal" | "variable", seed = 11, density = 0.6) {
  const ast = parse(code);
  insertDeadCode(ast, createContext(seed), { density, predicate });
  return print(ast);
}

describe("insertDeadCode", () => {
  it("grows the program", () => {
    const code = samples["primes.js"];
    expect(apply(code, "literal").length).toBeGreaterThan(code.length * 1.2);
  });

  it("never lets the junk run", () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const mode of ["literal", "variable"] as const) {
        const r = runSample(apply(samples["cart.js"], mode, seed, 1));
        expect(r).toEqual(runSample(samples["cart.js"]));
      }
    }
  });

  it("variable mode declares one program-level constant", () => {
    const out = apply(samples["fib.js"], "variable");
    expect(out).toMatch(/^const _0x[0-9a-f]{4} = \d+;/);
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code, "literal"))).toEqual(runSample(code));
      expect(runSample(apply(code, "variable"))).toEqual(runSample(code));
    });
  }
});

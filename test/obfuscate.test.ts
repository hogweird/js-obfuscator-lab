import { describe, expect, it } from "vitest";
import { obfuscate, type Level } from "../src/obfuscate/index.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

const levels: Level[] = [1, 2, 3];

describe("obfuscate", () => {
  for (const level of levels) {
    for (const [name, code] of Object.entries(samples)) {
      it(`level ${level} keeps behaviour of ${name}`, () => {
        const out = obfuscate(code, { level, seed: 42 });
        expect(runSample(out.code)).toEqual(runSample(code));
      });
    }
  }

  it("is deterministic for a seed", () => {
    const a = obfuscate(samples["fib.js"], { level: 3, seed: 5 }).code;
    const b = obfuscate(samples["fib.js"], { level: 3, seed: 5 }).code;
    const c = obfuscate(samples["fib.js"], { level: 3, seed: 6 }).code;
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("records one step per pass", () => {
    const { steps } = obfuscate(samples["fib.js"], { level: 3 });
    expect(steps.map((s) => s.pass)).toEqual(["original", "rename", "flatten", "deadCode", "constants", "stringArray"]);
  });
});

import { describe, expect, it } from "vitest";
import { deobfuscate } from "../src/deobfuscate/index.js";
import { obfuscate, type Level } from "../src/obfuscate/index.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

// the passes are random, so one lucky seed proves little: try a bunch
describe("seed sweep", () => {
  for (const [name, code] of Object.entries(samples)) {
    it(`${name}: obfuscate -> deobfuscate over many seeds`, () => {
      const expected = runSample(code);
      for (const level of [1, 2, 3] as Level[]) {
        for (let seed = 100; seed < 112; seed++) {
          const obf = obfuscate(code, { level, seed }).code;
          expect(runSample(obf), `${level}/${seed} obfuscated`).toEqual(expected);
          const back = deobfuscate(obf).code;
          expect(runSample(back), `${level}/${seed} deobfuscated`).toEqual(expected);
        }
      }
    }, 30000);
  }
});

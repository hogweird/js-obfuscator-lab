import { describe, expect, it } from "vitest";
import { deobfuscate } from "../src/deobfuscate/index.js";
import { obfuscate, type Level } from "../src/obfuscate/index.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

// obfuscate -> deobfuscate must behave like the original
describe("round trip", () => {
  for (const level of [1, 2, 3] as Level[]) {
    for (const [name, code] of Object.entries(samples)) {
      it(`level ${level}: ${name}`, () => {
        const obf = obfuscate(code, { level, seed: 17 }).code;
        const back = deobfuscate(obf).code;
        expect(runSample(back)).toEqual(runSample(code));
      });
    }
  }

  it("level 2 loses the string array and the junk branches", () => {
    const obf = obfuscate(samples["cart.js"], { level: 2, seed: 3 }).code;
    const back = deobfuscate(obf).code;
    expect(back).toContain('"TENOFF"');
    expect(back).not.toContain("String.fromCharCode");
    expect(back).not.toMatch(/throw new Error\(_0x/);
  });

  it("level 3 loses the dispatcher loops, junk and string array", () => {
    for (const [name, code] of Object.entries(samples)) {
      const back = deobfuscate(obfuscate(code, { level: 3, seed: 23 }).code).code;
      expect(back, name).not.toMatch(/while \(true\)/);
      expect(back, name).not.toContain("String.fromCharCode");
      expect(back, name).not.toMatch(/throw new Error\(_0x/);
      expect(back, name).not.toMatch(/\^ _0x|_0x[0-9a-f]{4} \* \(_0x/);
    }
  });
});

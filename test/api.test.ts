import { describe, expect, it } from "vitest";
import * as lab from "../src/index.js";

describe("public api", () => {
  it("exposes the two directions", () => {
    const { code } = lab.obfuscate("console.log(1 + 2);", { level: 2, seed: 4 });
    expect(lab.runSample(lab.deobfuscate(code).code).logs).toEqual(["3"]);
  });

  it("has presets for the three levels", () => {
    expect(Object.keys(lab.LEVELS)).toEqual(["1", "2", "3"]);
  });
});

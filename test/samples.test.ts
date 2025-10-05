import { describe, expect, it } from "vitest";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

describe("samples", () => {
  it("has a few of them", () => {
    expect(Object.keys(samples).length).toBeGreaterThanOrEqual(4);
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`${name} runs and prints something`, () => {
      const r = runSample(code);
      expect(r.error).toBeUndefined();
      expect(r.logs.length).toBeGreaterThan(0);
    });
  }
});

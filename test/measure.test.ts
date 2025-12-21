import { describe, expect, it } from "vitest";
import { medianRunMs, medianRunMsInterleaved, size, terserMinify } from "../src/bench/measure.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

describe("measure", () => {
  it("reports bytes and gzip bytes", () => {
    const s = size("a".repeat(1000));
    expect(s.bytes).toBe(1000);
    expect(s.gzip).toBeLessThan(50);
  });

  it("terser output is smaller and behaves the same", async () => {
    for (const [name, code] of Object.entries(samples)) {
      const min = await terserMinify(code);
      expect(min.length, name).toBeLessThan(code.length);
      expect(runSample(min), name).toEqual(runSample(code));
    }
  });

  it("times several variants in one go", () => {
    const [a, b] = medianRunMsInterleaved([samples["fib.js"], samples["primes.js"]], 20, 5);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(0);
  });

  it("times a run", () => {
    expect(medianRunMs(samples["fib.js"], 5)).toBeGreaterThan(0);
  });
});

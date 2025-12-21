import { describe, expect, it } from "vitest";
import { runBench, toMarkdown } from "../src/bench/run.js";

describe("bench", () => {
  it("has one row per sample and variant, original first", async () => {
    const rows = await runBench({ runs: 3 });
    const fib = rows.filter((r) => r.sample === "fib.js");
    expect(fib.map((r) => r.variant)).toEqual(["original", "terser", "level 1", "level 2", "level 3", "level 3 + terser"]);
    expect(fib[0].sizeX).toBe(1);
    expect(fib[1].sizeX).toBeLessThan(1);
    expect(fib[4].sizeX).toBeGreaterThan(fib[3].sizeX);
  }, 20000);

  it("can measure the passes one at a time", async () => {
    const rows = await runBench({ runs: 3, perPass: true });
    const fib = rows.filter((r) => r.sample === "fib.js").map((r) => r.variant);
    expect(fib).toContain("only flatten");
    expect(fib).toContain("only stringArray");
    expect(fib[fib.length - 1]).toBe("level 3 + terser");
  }, 30000);

  it("renders a markdown table", () => {
    const md = toMarkdown([{ sample: "a.js", variant: "x", bytes: 10, gzip: 8, sizeX: 1, ms: 0.5, timeX: 1 }]);
    expect(md.split("\n")[0]).toContain("| sample |");
    expect(md).toContain("| a.js | x | 10 | 8 | 1.00 | 0.500 | 1.00 |");
  });
});

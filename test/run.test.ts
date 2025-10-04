import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runSample } from "../src/run.js";

describe("runSample", () => {
  it("captures console.log output", () => {
    expect(runSample('console.log("a", 1); console.log({x: 2})').logs).toEqual(["a 1", '{"x":2}']);
  });

  it("reports errors instead of throwing", () => {
    expect(runSample("nope()").error).toMatch(/ReferenceError/);
  });

  it("runs the fib sample", () => {
    const out = runSample(readFileSync("samples/fib.js", "utf8"));
    expect(out.error).toBeUndefined();
    expect(out.logs[12]).toBe("fib 12 144 144");
  });
});

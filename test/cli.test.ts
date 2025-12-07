import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "../src/commands.js";
import { runSample } from "../src/run.js";

function capture() {
  const io = { stdout: "", stderr: "", out: (s: string) => (io.stdout += s), err: (s: string) => (io.stderr += s) };
  return io;
}

describe("cli", () => {
  it("prints usage on nonsense", async () => {
    const io = capture();
    expect(await run(["frobnicate"], io)).toBe(2);
    expect(io.stderr).toContain("usage:");
  });

  it("obfuscates to stdout and the result still runs", async () => {
    const io = capture();
    expect(await run(["obfuscate", "samples/fib.js", "--level", "2", "--seed", "3"], io)).toBe(0);
    expect(runSample(io.stdout)).toEqual(runSample(readFileSync("samples/fib.js", "utf8")));
  });

  it("rejects a bad level and an unknown pass", async () => {
    const a = capture();
    expect(await run(["obfuscate", "samples/fib.js", "--level", "9"], a)).toBe(2);
    const b = capture();
    expect(await run(["obfuscate", "samples/fib.js", "--only", "nope"], b)).toBe(2);
    expect(b.stderr).toContain("unknown pass: nope");
  });

  it("--only keeps just the named passes and --steps writes one file per pass", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lab-"));
    const io = capture();
    await run(["obfuscate", "samples/cart.js", "--level", "3", "--only", "rename,constants", "--steps", dir], io);
    expect(readdirSync(dir).sort()).toEqual(["0-original.js", "1-rename.js", "2-constants.js"]);
  });

  it("deobfuscates what it obfuscated", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lab-"));
    const file = join(dir, "o.js");
    await run(["obfuscate", "samples/primes.js", "--level", "3", "--out", file], capture());
    const io = capture();
    expect(await run(["deobfuscate", file], io)).toBe(0);
    expect(runSample(io.stdout)).toEqual(runSample(readFileSync("samples/primes.js", "utf8")));
  });

  it("deobfuscate --names keep leaves the machine names", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lab-"));
    const file = join(dir, "o.js");
    await run(["obfuscate", "samples/fib.js", "--level", "2", "--out", file], capture());
    const keep = capture();
    await run(["deobfuscate", file, "--names", "keep"], keep);
    expect(keep.stdout).toMatch(/_0x[0-9a-f]{4}/);
    const bad = capture();
    expect(await run(["deobfuscate", file, "--names", "x"], bad)).toBe(2);
  });
});

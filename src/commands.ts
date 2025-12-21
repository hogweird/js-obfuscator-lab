import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runBench, toMarkdown } from "./bench/run.js";
import { deobfuscate } from "./deobfuscate/index.js";
import { LEVELS, obfuscate, type Level, type PassConfig } from "./obfuscate/index.js";

export const USAGE = `usage: lab obfuscate   <file.js> [--level 1|2|3] [--only pass,pass] [--seed N] [--out file] [--steps dir]
       lab deobfuscate <file.js> [--names machine|all|keep] [--out file] [--steps dir]
       lab bench [dir] [--runs N] [--per-pass] [--out file.md]

  --level   preset strength, default 2
  --only    keep just these passes of the level: rename,flatten,deadCode,constants,stringArray
  --names   deobfuscate: rename machine-made names (default), every name, or none
  --seed    same seed, same output (default 1)
  --out     write result to a file instead of stdout
  --steps   also write the code after every pass into a directory
`;

export interface IO {
  out(text: string): void;
  err(text: string): void;
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function emit(io: IO, code: string, steps: { pass: string; code: string }[], args: string[]): void {
  const stepsDir = flag(args, "--steps");
  if (stepsDir) {
    mkdirSync(stepsDir, { recursive: true });
    steps.forEach((s, i) => writeFileSync(join(stepsDir, `${i}-${s.pass.replace(/\s+/g, "-")}.js`), s.code + "\n"));
  }
  const out = flag(args, "--out");
  if (out) writeFileSync(out, code + "\n");
  else io.out(code + "\n");
}

async function bench(io: IO, args: string[]): Promise<number> {
  const dir = args[0] && !args[0].startsWith("--") ? args[0] : "samples";
  const rows = await runBench({ dir, runs: Number(flag(args, "--runs") ?? 200), perPass: args.includes("--per-pass") });
  const md = toMarkdown(rows);
  const out = flag(args, "--out");
  if (out) writeFileSync(out, md);
  else io.out(md);
  return 0;
}

function passOverrides(only: string | undefined, io: IO): Partial<PassConfig> | undefined {
  const passes: Partial<PassConfig> = {};
  if (!only) return passes;
  const wanted = only.split(",");
  const known = Object.keys(LEVELS[1]);
  const bad = wanted.filter((w) => !known.includes(w));
  if (bad.length) {
    io.err(`unknown pass: ${bad.join(", ")} (known: ${known.join(", ")})\n`);
    return undefined;
  }
  for (const k of known) if (!wanted.includes(k)) passes[k as keyof PassConfig] = false;
  return passes;
}

// returns the process exit code
export async function run(argv: string[], io: IO): Promise<number> {
  const [cmd, file, ...rest] = argv;
  if (cmd === "bench") return bench(io, argv.slice(1));
  if (!file || (cmd !== "obfuscate" && cmd !== "deobfuscate")) {
    io.err(USAGE);
    return 2;
  }
  const source = readFileSync(file, "utf8");
  if (cmd === "deobfuscate") {
    const names = flag(rest, "--names") ?? "machine";
    if (!["machine", "all", "keep"].includes(names)) {
      io.err("--names must be machine, all or keep\n");
      return 2;
    }
    const r = deobfuscate(source, { names: names as "machine" | "all" | "keep" });
    emit(io, r.code, r.steps, rest);
    return 0;
  }
  const level = Number(flag(rest, "--level") ?? 2);
  if (![1, 2, 3].includes(level)) {
    io.err("level must be 1, 2 or 3\n");
    return 2;
  }
  const passes = passOverrides(flag(rest, "--only"), io);
  if (!passes) return 2;
  const r = obfuscate(source, { level: level as Level, seed: Number(flag(rest, "--seed") ?? 1), passes });
  emit(io, r.code, r.steps, rest);
  return 0;
}

#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { obfuscate, type Level } from "./obfuscate/index.js";

const USAGE = `usage: lab obfuscate <file.js> [--level 1|2|3] [--seed N] [--out file] [--steps dir]

  --level   preset strength, default 2
  --seed    same seed, same output (default 1)
  --out     write result to a file instead of stdout
  --steps   also write the code after every pass into a directory
`;

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function main(argv: string[]): number {
  const [cmd, file, ...rest] = argv;
  if (cmd !== "obfuscate" || !file) {
    process.stderr.write(USAGE);
    return 2;
  }
  const level = Number(flag(rest, "--level") ?? 2);
  if (![1, 2, 3].includes(level)) {
    process.stderr.write("level must be 1, 2 or 3\n");
    return 2;
  }
  const result = obfuscate(readFileSync(file, "utf8"), {
    level: level as Level,
    seed: Number(flag(rest, "--seed") ?? 1),
  });

  const stepsDir = flag(rest, "--steps");
  if (stepsDir) {
    mkdirSync(stepsDir, { recursive: true });
    result.steps.forEach((s, i) => writeFileSync(join(stepsDir, `${i}-${s.pass}.js`), s.code + "\n"));
  }
  const out = flag(rest, "--out");
  if (out) writeFileSync(out, result.code + "\n");
  else process.stdout.write(result.code + "\n");
  return 0;
}

process.exitCode = main(process.argv.slice(2));

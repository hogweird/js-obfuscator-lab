import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LEVELS, obfuscate, type Level, type PassConfig } from "../obfuscate/index.js";
import { medianRunMsInterleaved, size, terserMinify } from "./measure.js";

export interface Row {
  sample: string;
  variant: string;
  bytes: number;
  gzip: number;
  // relative to the untouched sample
  sizeX: number;
  ms: number;
  timeX: number;
}

export interface BenchOptions {
  dir?: string;
  runs?: number;
  seed?: number;
  // also measure each pass of level 3 on its own
  perPass?: boolean;
}

export async function runBench(opts: BenchOptions = {}): Promise<Row[]> {
  const dir = opts.dir ?? "samples";
  const runs = opts.runs ?? 200;
  const seed = opts.seed ?? 1;
  const rows: Row[] = [];

  for (const file of readdirSync(dir).filter((f) => f.endsWith(".js")).sort()) {
    const original = readFileSync(join(dir, file), "utf8");
    const min = await terserMinify(original);
    const variants: [string, string][] = [
      ["original", original],
      ["terser", min],
      ...([1, 2, 3] as Level[]).map((l): [string, string] => [`level ${l}`, obfuscate(original, { level: l, seed }).code]),
    ];
    if (opts.perPass) {
      for (const pass of Object.keys(LEVELS[3]) as (keyof PassConfig)[]) {
        const passes: Partial<PassConfig> = { rename: false, flatten: false, deadCode: false, constants: false, stringArray: false };
        delete passes[pass];
        variants.push([`only ${pass}`, obfuscate(original, { level: 3, seed, passes }).code]);
      }
    }
    variants.push(["level 3 + terser", await terserMinify(variants[variants.length - 1][1])]);

    const base = size(original).bytes;
    const times = medianRunMsInterleaved(variants.map(([, code]) => code), runs);
    const baseMs = times[0];
    for (const [i, [variant, code]] of variants.entries()) {
      const s = size(code);
      const ms = times[i];
      rows.push({
        sample: file,
        variant,
        bytes: s.bytes,
        gzip: s.gzip,
        sizeX: s.bytes / base,
        ms,
        timeX: ms / baseMs,
      });
    }
  }
  return rows;
}

export function toMarkdown(rows: Row[]): string {
  const head = "| sample | variant | bytes | gzip | size x | ms/run | time x |\n|---|---|---:|---:|---:|---:|---:|\n";
  const body = rows
    .map(
      (r) =>
        `| ${r.sample} | ${r.variant} | ${r.bytes} | ${r.gzip} | ${r.sizeX.toFixed(2)} | ${r.ms.toFixed(3)} | ${r.timeX.toFixed(2)} |`,
    )
    .join("\n");
  return head + body + "\n";
}

import { gzipSync } from "node:zlib";
import vm from "node:vm";
import { minify } from "terser";

export interface Size {
  bytes: number;
  gzip: number;
}

export function size(code: string): Size {
  return { bytes: Buffer.byteLength(code), gzip: gzipSync(code, { level: 9 }).length };
}

// the baseline everybody knows: what a normal build would do to the file
export async function terserMinify(code: string): Promise<string> {
  const out = await minify(code, { compress: true, mangle: true });
  if (!out.code) throw new Error("terser returned nothing");
  return out.code;
}

const silent = { console: { log() {} } };

// Compile once, then run the program `runs` times in fresh contexts.
// Returns the median time of one run in milliseconds (lab samples only, see run.ts).
export function medianRunMs(code: string, runs = 200): number {
  const script = new vm.Script(code);
  const times: number[] = [];
  // the first few runs pay for JIT warm-up, throw them away
  for (let i = 0; i < 5; i++) script.runInContext(vm.createContext({ ...silent }), { timeout: 5000 });
  for (let i = 0; i < runs; i++) {
    const ctx = vm.createContext({ ...silent });
    const t0 = process.hrtime.bigint();
    script.runInContext(ctx, { timeout: 5000 });
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)];
}

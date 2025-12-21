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

// Same idea for several variants of one program at once. The variants take turns in
// small chunks, so slow drift on a busy machine hits all of them alike.
export function medianRunMsInterleaved(codes: string[], runs = 200, chunk = 10): number[] {
  const scripts = codes.map((c) => new vm.Script(c));
  const times = codes.map(() => [] as number[]);
  const once = (i: number, record: boolean) => {
    const ctx = vm.createContext({ ...silent });
    const t0 = process.hrtime.bigint();
    scripts[i].runInContext(ctx, { timeout: 5000 });
    if (record) times[i].push(Number(process.hrtime.bigint() - t0) / 1e6);
  };
  for (let i = 0; i < scripts.length; i++) for (let w = 0; w < 5; w++) once(i, false);
  for (let done = 0; done < runs; done += chunk) {
    for (let i = 0; i < scripts.length; i++) for (let r = 0; r < chunk; r++) once(i, true);
  }
  return times.map((ts) => ts.sort((a, b) => a - b)[Math.floor(ts.length / 2)]);
}

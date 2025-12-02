import { deobfuscate } from "../../src/deobfuscate/index";
import { obfuscate, type Level } from "../../src/obfuscate/index";

export type Mode = "obfuscate" | "deobfuscate";

export interface View {
  // code after each pass; steps[0] is the input of the first pass
  steps: { pass: string; code: string }[];
  error?: string;
}

// What the sandbox shows: the passes of one direction, applied to one sample.
// In "deobfuscate" mode the input is the sample obfuscated with the chosen level and seed.
export function buildView(source: string, mode: Mode, level: Level, seed: number): View {
  try {
    if (mode === "obfuscate") return { steps: obfuscate(source, { level, seed }).steps };
    const obf = obfuscate(source, { level, seed }).code;
    return { steps: deobfuscate(obf).steps };
  } catch (e) {
    return { steps: [], error: String(e) };
  }
}

export function bytes(code: string): number {
  return new TextEncoder().encode(code).length;
}

export interface DiffLine {
  text: string;
  added: boolean;
}

// Not a real diff: a line is "added" when the same line text does not occur before.
// Good enough to see where a pass touched the code, and cheap.
export function diffLines(before: string, after: string): DiffLine[] {
  const seen = new Map<string, number>();
  for (const l of before.split("\n")) seen.set(l, (seen.get(l) ?? 0) + 1);
  return after.split("\n").map((text) => {
    const n = seen.get(text) ?? 0;
    if (n > 0) seen.set(text, n - 1);
    return { text, added: n === 0 };
  });
}

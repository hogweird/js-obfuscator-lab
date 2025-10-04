import { createRng, type Rng } from "./rng.js";

// shared state for one obfuscation run
export interface Context {
  rng: Rng;
  used: Set<string>;
  fresh(prefix?: string): string;
}

export function createContext(seed: number, used: Iterable<string> = []): Context {
  const rng = createRng(seed);
  const taken = new Set(used);
  return {
    rng,
    used: taken,
    fresh(prefix = "_0x") {
      let name: string;
      do {
        name = prefix + rng.hex(4);
      } while (taken.has(name));
      taken.add(name);
      return name;
    },
  };
}

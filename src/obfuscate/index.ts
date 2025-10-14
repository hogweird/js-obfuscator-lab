import { parse, print, t } from "../babel.js";
import { createContext, type Context } from "../context.js";
import { splitConstants, type ConstantSplitOptions } from "./constants.js";
import { insertDeadCode, type DeadCodeOptions } from "./deadcode.js";
import { flattenControlFlow, type FlattenOptions } from "./flatten.js";
import { collectNames, renameIdentifiers, type RenameOptions } from "./rename.js";
import { stringArray, type StringArrayOptions } from "./stringArray.js";

export type Level = 1 | 2 | 3;

export interface PassConfig {
  rename: RenameOptions | false;
  flatten: FlattenOptions | false;
  deadCode: DeadCodeOptions | false;
  constants: ConstantSplitOptions | false;
  stringArray: StringArrayOptions | false;
}

export interface ObfuscateOptions {
  level?: Level;
  seed?: number;
  // overrides on top of the level preset
  passes?: Partial<PassConfig>;
}

export interface Step {
  pass: string;
  code: string;
}

export interface ObfuscateResult {
  code: string;
  steps: Step[];
}

const off: PassConfig = { rename: false, flatten: false, deadCode: false, constants: false, stringArray: false };

export const LEVELS: Record<Level, PassConfig> = {
  1: { ...off, rename: { style: "short" }, stringArray: {} },
  2: {
    ...off,
    rename: { style: "hex" },
    deadCode: { density: 0.15, predicate: "literal" },
    constants: { depth: 1 },
    stringArray: { encode: true },
  },
  3: {
    ...off,
    rename: { style: "hex" },
    flatten: { branches: true },
    deadCode: { density: 0.3, predicate: "variable" },
    constants: { depth: 2, strings: true },
    stringArray: { encode: true },
  },
};

type Pass = [name: string, run: (ast: t.File, ctx: Context) => void];

// order matters: rename first (so helper names stay recognisable as helpers),
// flatten before dead code (so junk lands inside the state machine), string array last
function plan(cfg: PassConfig): Pass[] {
  const out: Pass[] = [];
  if (cfg.rename) out.push(["rename", (a, c) => renameIdentifiers(a, c, cfg.rename as RenameOptions)]);
  if (cfg.flatten) out.push(["flatten", (a, c) => flattenControlFlow(a, c, cfg.flatten as FlattenOptions)]);
  if (cfg.deadCode) out.push(["deadCode", (a, c) => insertDeadCode(a, c, cfg.deadCode as DeadCodeOptions)]);
  if (cfg.constants) out.push(["constants", (a, c) => splitConstants(a, c, cfg.constants as ConstantSplitOptions)]);
  if (cfg.stringArray) out.push(["stringArray", (a, c) => stringArray(a, c, cfg.stringArray as StringArrayOptions)]);
  return out;
}

export function obfuscate(source: string, opts: ObfuscateOptions = {}): ObfuscateResult {
  const cfg: PassConfig = { ...LEVELS[opts.level ?? 2], ...opts.passes };
  const ast = parse(source);
  const ctx = createContext(opts.seed ?? 1, collectNames(ast));
  const steps: Step[] = [{ pass: "original", code: print(ast) }];
  for (const [name, run] of plan(cfg)) {
    run(ast, ctx);
    console.log("after", name); // TODO remove
    steps.push({ pass: name, code: print(ast) });
  }
  return { code: steps[steps.length - 1].code, steps };
}

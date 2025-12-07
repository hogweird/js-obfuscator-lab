import { parse, print, t } from "../babel.js";
import { restoreDeclarations } from "./declarations.js";
import { foldConstants, propagateConstants } from "./fold.js";
import { readableNames } from "./rename.js";
import { decodeStrings } from "./stringDecode.js";
import { unflattenControlFlow } from "./unflatten.js";

export interface Step {
  pass: string;
  code: string;
}

export interface DeobfuscateResult {
  code: string;
  steps: Step[];
}

type Pass = [name: string, run: (ast: t.File) => void];

export interface DeobfuscateOptions {
  // machine: rename names that look machine-made (default), all: every binding, keep: leave names alone
  names?: "machine" | "all" | "keep";
}

const passes = (opts: DeobfuscateOptions): Pass[] => [
  ["fold", (ast) => foldConstants(ast)],
  ["propagate", (ast) => propagateConstants(ast)],
  ["fold again", (ast) => foldConstants(ast)],
  ["strings", (ast) => decodeStrings(ast)],
  ["fold strings", (ast) => foldConstants(ast)],
  ["unflatten", (ast) => unflattenControlFlow(ast)],
  ["declarations", (ast) => restoreDeclarations(ast)],
  ...(opts.names === "keep" ? [] : [["rename", (ast: t.File) => readableNames(ast, { all: opts.names === "all" })] as Pass]),
];

export function deobfuscate(source: string, opts: DeobfuscateOptions = {}): DeobfuscateResult {
  let code = print(parse(source));
  const steps: Step[] = [{ pass: "input", code }];
  for (const [name, run] of passes(opts)) {
    // print + parse between passes: fresh scopes, and source positions that match the new order
    const ast = parse(code);
    run(ast);
    code = print(ast);
    steps.push({ pass: name, code });
  }
  return { code, steps };
}

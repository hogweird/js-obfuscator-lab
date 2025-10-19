import { parse, print, t } from "../babel.js";
import { foldConstants, propagateConstants } from "./fold.js";
import { decodeStrings } from "./stringDecode.js";

export interface Step {
  pass: string;
  code: string;
}

export interface DeobfuscateResult {
  code: string;
  steps: Step[];
}

type Pass = [name: string, run: (ast: t.File) => void];

const PASSES: Pass[] = [
  ["propagate", (ast) => propagateConstants(ast)],
  ["fold", (ast) => foldConstants(ast)],
  ["strings", (ast) => decodeStrings(ast)],
  ["fold again", (ast) => foldConstants(ast)],
];

export function deobfuscate(source: string): DeobfuscateResult {
  let code = print(parse(source));
  const steps: Step[] = [{ pass: "input", code }];
  for (const [name, run] of PASSES) {
    // print + parse between passes: fresh scopes, and source positions that match the new order
    const ast = parse(code);
    run(ast);
    code = print(ast);
    steps.push({ pass: name, code });
  }
  return { code, steps };
}

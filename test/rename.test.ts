import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { renameIdentifiers } from "../src/obfuscate/rename.js";
import { runSample } from "../src/run.js";

const fib = readFileSync("samples/fib.js", "utf8");

describe("renameIdentifiers", () => {
  it("removes the original names", () => {
    const ast = parse(fib);
    renameIdentifiers(ast, createContext(1));
    const out = print(ast);
    expect(out).not.toMatch(/fibRec|fibIter|next/);
  });

  it("keeps behaviour", () => {
    const ast = parse(fib);
    renameIdentifiers(ast, createContext(1));
    expect(runSample(print(ast))).toEqual(runSample(fib));
  });
});

import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { flattenControlFlow } from "../src/obfuscate/flatten.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function apply(code: string, seed = 5) {
  const ast = parse(code);
  flattenControlFlow(ast, createContext(seed));
  return print(ast);
}

describe("flattenControlFlow", () => {
  it("produces a dispatcher loop", () => {
    const out = apply("function f(a) { var x = a + 1; var y = x * 2; return y; } console.log(f(2));");
    expect(out).toMatch(/while \(true\)/);
    expect(out).toMatch(/switch \(/);
    expect(runSample(out).logs).toEqual(["6"]);
  });

  // TODO this breaks: let/const end up scoped to one loop iteration
  it("copes with let and const", () => {
    const code = "function f(a) { const x = a + 1; let y = x * 2; y += 1; return x + y; } console.log(f(2));";
    expect(runSample(apply(code)).logs).toEqual(["10"]);
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code))).toEqual(runSample(code));
    });
  }
});

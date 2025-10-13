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

  it("copes with let and const", () => {
    const code = "function f(a) { const x = a + 1; let y = x * 2; y += 1; return x + y; } console.log(f(2));";
    expect(runSample(apply(code)).logs).toEqual(["10"]);
  });

  it("copes with destructuring and function declarations", () => {
    const code = `function f(o) {
      const { a, b } = o, [c] = [a + b];
      function twice(v) { return v * 2; }
      let r = twice(c);
      return r + 1;
    }
    console.log(f({ a: 1, b: 2 }));`;
    expect(runSample(apply(code)).logs).toEqual(["7"]);
  });

  it("returns undefined when the function has no return", () => {
    const code = "var out = []; function f() { out.push(1); out.push(2); out.push(3); } console.log(typeof f(), out.length);";
    expect(runSample(apply(code)).logs).toEqual(["undefined 3"]);
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code))).toEqual(runSample(code));
    });
  }
});

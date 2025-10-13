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

  it("splits top-level ifs into states", () => {
    const code = `function f(n) {
      var out = [];
      if (n > 2) { out.push("big"); } else { out.push("small"); out.push(n); }
      if (n % 2 === 0) out.push("even");
      return out.join(",");
    }
    console.log(f(1), f(2), f(3), f(4));`;
    const out = apply(code);
    expect(out).toMatch(/\? \d+ : \d+/);
    expect(runSample(out)).toEqual(runSample(code));
  });

  it("handles an if as the very last statement", () => {
    const code = `var log = [];
    function f(n) { log.push("a"); log.push("b"); if (n) log.push("c"); }
    f(0); f(1); console.log(log.join(""));`;
    expect(runSample(apply(code)).logs).toEqual(["abab" + "c"]);
  });

  it("handles early returns inside branches", () => {
    const code = `function f(n) {
      var r = 0;
      if (n < 0) { return "neg"; }
      r = n * 2;
      if (r > 10) return "big"; else r++;
      return r;
    }
    console.log(f(-1), f(3), f(9));`;
    expect(runSample(apply(code))).toEqual(runSample(code));
  });

  it("works with branches turned off", () => {
    const ast = parse("function f(n) { var a = 1; if (n) a = 2; return a; } console.log(f(1));");
    flattenControlFlow(ast, createContext(1), { branches: false });
    expect(print(ast)).not.toMatch(/\? \d+ : \d+/);
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(apply(code))).toEqual(runSample(code));
    });
  }
});

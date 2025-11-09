import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { unflattenControlFlow } from "../src/deobfuscate/unflatten.js";
import { flattenControlFlow } from "../src/obfuscate/flatten.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function flatten(code: string, seed: number, branches = true) {
  const ast = parse(code);
  flattenControlFlow(ast, createContext(seed), { branches });
  return print(ast);
}

function unflatten(code: string) {
  const ast = parse(code);
  unflattenControlFlow(ast);
  return print(ast);
}

describe("unflattenControlFlow", () => {
  it("restores straight-line code in the original order", () => {
    const code = "function f(a) {\n  a = a + 1;\n  a = a * 2;\n  console.log(a);\n  return a;\n}\nf(1);";
    const flat = flatten(code, 3, false);
    expect(flat).toMatch(/switch/);
    const back = unflatten(flat);
    expect(back).not.toMatch(/switch|while/);
    expect(back.indexOf("a + 1")).toBeLessThan(back.indexOf("a * 2"));
    expect(runSample(back)).toEqual(runSample(code));
  });

  it("leaves ordinary loops alone", () => {
    const code = "function f(n) {\n  while (true) {\n    n++;\n    if (n > 3) return n;\n  }\n}";
    expect(unflatten(code)).toBe(code);
  });

  it("gives up on a dispatcher it does not understand", () => {
    // state is changed by a computed value, so we cannot follow it statically
    const code = `function f(x) {
  var s = 1;
  while (true) {
    switch (s) {
      case 1:
        s = x + 1;
        continue;
      case 2:
        return "two";
      default:
        return "other";
    }
  }
}`;
    expect(unflatten(code)).toBe(code);
  });

  it("gives up if a case falls into a loop of states", () => {
    const code = `function f() {
  var s = 1;
  while (true) {
    switch (s) {
      case 1:
        s = 2;
        continue;
      case 2:
        s = 1;
        continue;
    }
  }
}`;
    expect(unflatten(code)).toBe(code);
  });

  for (const [name, code] of Object.entries(samples)) {
    for (const branches of [false, true]) {
      it(`${name} (branches: ${branches}) keeps behaviour`, () => {
        for (let seed = 1; seed <= 3; seed++) {
          const back = unflatten(flatten(code, seed, branches));
          expect(back).not.toMatch(/while \(true\)/);
          expect(runSample(back)).toEqual(runSample(code));
        }
      });
    }
  }
});

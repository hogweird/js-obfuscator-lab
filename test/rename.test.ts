import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { renameIdentifiers } from "../src/obfuscate/rename.js";
import { runSample } from "../src/run.js";
import { samples } from "./helpers.js";

function rename(code: string, style: "short" | "hex" = "hex") {
  const ast = parse(code);
  renameIdentifiers(ast, createContext(1), { style });
  return print(ast);
}

describe("renameIdentifiers", () => {
  it("removes the original names", () => {
    const out = rename(samples["fib.js"]);
    expect(out).not.toMatch(/fibRec|fibIter|next/);
    expect(out).toMatch(/_0x[0-9a-f]{4}/);
  });

  it("leaves globals and properties alone", () => {
    const out = rename("var list = []; list.push(Math.max(1, 2)); console.log(list.length);");
    expect(out).toContain("Math.max");
    expect(out).toContain(".push(");
    expect(out).toContain("console.log");
    expect(out).toContain(".length");
  });

  it("does not collide with names that are already in the program", () => {
    const code = "var _a = 1; var other = 2; console.log(_a + other);";
    const out = rename(code, "short");
    expect(runSample(out).logs).toEqual(["3"]);
    // two distinct bindings must stay distinct
    expect(new Set(out.match(/_[a-z]+/g)).size).toBe(2);
  });

  it("handles shadowing in nested scopes", () => {
    const code = "var x = 1; function f(x) { return x + 1; } console.log(f(5), x);";
    expect(runSample(rename(code, "short")).logs).toEqual(["6 1"]);
  });

  it("can leave program-level names alone", () => {
    const ast = parse("var shared = 1; function api(x) { var local = x + shared; return local; }");
    renameIdentifiers(ast, createContext(1), { topLevel: false });
    const out = print(ast);
    expect(out).toContain("shared");
    expect(out).toContain("api");
    expect(out).not.toContain("local");
  });

  it("does not rename when the program uses eval or with", () => {
    const evalCode = 'var secret = 41; console.log(eval("secret + 1"));';
    expect(runSample(rename(evalCode)).logs).toEqual(["42"]);
    expect(rename(evalCode)).toContain("secret");
    expect(rename("var o = {a: 1}; with (o) { console.log(a); }")).toContain("var o");
  });

  for (const [name, code] of Object.entries(samples)) {
    it(`keeps behaviour of ${name}`, () => {
      expect(runSample(rename(code))).toEqual(runSample(code));
      expect(runSample(rename(code, "short"))).toEqual(runSample(code));
    });
  }
});

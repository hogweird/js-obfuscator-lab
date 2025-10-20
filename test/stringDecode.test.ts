import { describe, expect, it } from "vitest";
import { parse, print } from "../src/babel.js";
import { createContext } from "../src/context.js";
import { stringArray } from "../src/obfuscate/stringArray.js";
import { decodeStrings } from "../src/deobfuscate/stringDecode.js";

function decode(code: string, all = false) {
  const ast = parse(code);
  decodeStrings(ast, { all });
  return print(ast);
}

describe("decodeStrings (plain array)", () => {
  it("puts the strings back", () => {
    const out = decode('var _0x1a2b = ["hi", "there"];\nconsole.log(_0x1a2b[1], _0x1a2b[0], _0x1a2b[1]);');
    expect(out).toBe('console.log("there", "hi", "there");');
  });

  it("gives up if the array is used some other way", () => {
    const code = 'var _0x1a2b = ["hi"];\nconsole.log(_0x1a2b[0], _0x1a2b.length);';
    expect(decode(code)).toBe(code);
  });

  it("does not touch a normal user array without all", () => {
    const code = 'var names = ["a", "b"];\nconsole.log(names[0]);';
    expect(decode(code)).toBe(code);
    expect(decode(code, true)).toBe('console.log("a");');
  });
});

describe("decodeStrings (decoder function)", () => {
  const original = 'console.log("alpha", "beta");\nvar s = "gamma";\nconsole.log(s + "alpha");';

  it("undoes the encoded string array", () => {
    const ast = parse(original);
    stringArray(ast, createContext(2), { encode: true });
    expect(print(ast)).not.toContain("alpha");
    decodeStrings(ast);
    expect(print(ast)).toBe(original);
  });

  it("undoes rotation, with and without encoding", () => {
    const src = 'console.log("one", "two", "three", "four", "five");\nconsole.log("two");';
    for (const encode of [false, true]) {
      for (let seed = 1; seed <= 12; seed++) {
        const ast = parse(src);
        stringArray(ast, createContext(seed), { encode, rotate: true });
        const mid = print(ast);
        expect(mid).toContain("while (");
        const again = parse(mid);
        decodeStrings(again);
        expect(print(again)).toBe(src);
      }
    }
  });

  it("does not care what the helpers are called", () => {
    const ast = parse(original);
    stringArray(ast, createContext(9), { encode: true });
    const src = print(ast).replace(/_0x[0-9a-f]{4}/g, (m) => "q" + m.slice(3));
    const again = parse(src);
    decodeStrings(again, { all: true });
    expect(print(again)).toBe(original);
  });
});

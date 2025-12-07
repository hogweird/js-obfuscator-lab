import { describe, expect, it } from "vitest";
import { deobfuscate } from "../src/deobfuscate/index.js";
import { obfuscate, type Level } from "../src/obfuscate/index.js";
import { runSample } from "../src/run.js";

const cases: Record<string, string> = {
  "strict mode": `"use strict";
function f(a) { var b = a + 1; var c = b * 2; if (c > 5) { c -= 1; } return [a, b, c].join(); }
console.log(f(1), f(4));`,
  "arrow functions": `const add = (a, b) => { const s = a + b; const d = s * 2; return d - a; };
const sq = (x) => x * x;
console.log(add(2, 3), sq(7));`,
  "nested functions": `function outer(n) {
  var total = 0;
  function inner(k) { var a = k * 2; var b = a + 1; return b; }
  for (var i = 0; i < n; i++) total += inner(i);
  var msg = "total=" + total;
  return msg;
}
console.log(outer(5));`,
  "try/finally and switch": `function g(x) {
  var log = [];
  try { log.push("try"); if (x) throw new Error("boom"); log.push("ok"); } catch (e) { log.push(e.message); } finally { log.push("fin"); }
  switch (x) { case 0: log.push("zero"); break; case 1: log.push("one"); break; default: log.push("many"); }
  return log.join("/");
}
console.log(g(0), g(1), g(2));`,
  "this and arguments": `var o = { base: 10, calc: function (a, b) { var s = a + b; var t = s + this.base; return t + arguments.length; } };
console.log(o.calc(1, 2));`,
  "shadowed names and globals": `var Math2 = Math;
function f(Math) { var r = Math + 1; var q = r * 2; return q; }
console.log(f(1), Math2.max(1, 2), typeof undefinedThing);`,
  "unicode and escapes": `console.log("caf\\u00e9 \\n tab\\t \\"quoted\\" \\u2603", 'it\\'s');`,
  "numbers": `console.log(0, 1, 0.5, 1e3, 0xff, 2147483647, 4294967295, 1e21, -3, 1 / 3);`,
  "empty and tiny": `;`,
};

describe("edge cases", () => {
  for (const [name, code] of Object.entries(cases)) {
    it(name, () => {
      const expected = runSample(code);
      expect(expected.error, "the case itself must run").toBeUndefined();
      for (const level of [1, 2, 3] as Level[]) {
        for (let seed = 1; seed <= 8; seed++) {
          const obf = obfuscate(code, { level, seed }).code;
          expect(runSample(obf), `${level}/${seed}`).toEqual(expected);
          expect(runSample(deobfuscate(obf).code), `${level}/${seed} back`).toEqual(expected);
        }
      }
    });
  }
});

import { describe, expect, it } from "vitest";
import { buildView, diffLines, passesOf } from "../web/src/model";
import { samples } from "./helpers";

describe("sandbox model", () => {
  it("lists the passes of a level in order", () => {
    const v = buildView(samples["fib.js"], "obfuscate", 3, 1);
    expect(v.steps.map((s) => s.pass)).toEqual(["original", "rename", "flatten", "deadCode", "constants", "stringArray"]);
  });

  it("deobfuscate mode ends on readable code", () => {
    const v = buildView(samples["cart.js"], "deobfuscate", 3, 5);
    expect(v.error).toBeUndefined();
    expect(v.steps[0].pass).toBe("input");
    expect(v.steps[v.steps.length - 1].code).toContain('"TENOFF"');
  });

  it("reports parse errors instead of throwing", () => {
    const v = buildView("function (", "obfuscate", 1, 1);
    expect(v.steps).toEqual([]);
    expect(v.error).toMatch(/SyntaxError/);
  });

  it("marks lines that were not there before", () => {
    const d = diffLines("a\nb\nc", "a\nx\nb\nc\nc");
    expect(d.map((l) => l.added)).toEqual([false, true, false, false, true]);
  });

  it("can switch passes off", () => {
    const v = buildView(samples["fib.js"], "obfuscate", 3, 1, ["flatten", "deadCode"]);
    expect(v.steps.map((s) => s.pass)).toEqual(["original", "rename", "constants", "stringArray"]);
    expect(passesOf(1)).toEqual(["rename", "stringArray"]);
  });
});

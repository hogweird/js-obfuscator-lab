import { readdirSync, readFileSync } from "node:fs";

export const samples: Record<string, string> = Object.fromEntries(
  readdirSync("samples")
    .filter((f) => f.endsWith(".js"))
    .map((f) => [f, readFileSync(`samples/${f}`, "utf8")]),
);

# Changelog

## unreleased

### 2026-01
- bench: variants are timed interleaved, `--per-pass`; numbers refreshed in `docs/bench.md`
- babel 7.28.5, typescript 5.9.3

### 2025-12
- sandbox: sample/level/seed pickers, per-pass checkboxes, highlighted additions
- cli split into `commands.ts`, `--only`, `--names`
- rename: `topLevel` option, backs off for `eval` / `with`
- vitest 4

### 2025-11
- deobfuscation: constant folding, const propagation, string decode (plain, encoded, rotated),
  unflattening, declaration restore, readable names
- bench table against terser, first numbers in `docs/bench.md`

### 2025-10
- obfuscation passes: rename, string array, constants, dead code, flattening
- round-trip tests over the samples

# js-obfuscator-lab

A small teaching lab: a handful of Babel AST passes that obfuscate JavaScript, and the
matching passes that take them apart again. The point is to see *how* common
transformations work, and why none of them is a lock.

Everything runs on the small programs in `samples/`. This is not a protection tool and it
is not meant to hide anything from anyone.

## Setup

```sh
npm ci
npm test          # unit tests + round trips for every sample
npm run build     # compiles the cli to dist/
```

## Use it

```sh
node dist/cli.js obfuscate samples/cart.js --level 3 --seed 7 --out /tmp/cart.obf.js
node dist/cli.js deobfuscate /tmp/cart.obf.js
node dist/cli.js obfuscate samples/fib.js --steps /tmp/steps   # code after every pass
node dist/cli.js bench                                          # size / speed table
```

Same seed, same output. Levels are presets of the five passes:

| level | passes |
|---|---|
| 1 | rename (short names), plain string array |
| 2 | rename (hex names), encoded string array, number splitting, literal dead code |
| 3 | rename, control-flow flattening, dead code with opaque predicates, number + string splitting, encoded + rotated string array |

## Tests

The important ones are the round trips (`test/roundtrip.test.ts`, `test/sweep.test.ts`):
obfuscate a sample, deobfuscate the result, run all three versions in `node:vm` and compare
what they print.

(more docs coming, see the pass list in `src/obfuscate` and `src/deobfuscate`)

# js-obfuscator-lab

A small teaching lab: a handful of Babel AST passes that obfuscate JavaScript, and the
matching passes that take them apart again. The point is to see *how* common
transformations work, and why none of them is a lock.

Everything runs on the small programs in `samples/`. This is not a protection tool and it
is not meant to hide anything from anyone.

## Scope

This is a classroom tool. Inputs are the small programs in `samples/`, the transformations are the
textbook ones, and the whole point of the second half of the repo is that each of them can be
undone. Nothing here tries to get past scanners, packs or hides payloads, or fetches and runs
remote code. The benchmark compares against a plain terser build, nothing else.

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

## Known gaps

- opaque predicates only use arithmetic identities; a pattern-matching tool that knows them
  would remove them as easily as `fold.ts` does
- no source maps, so a step-by-step view of which node became which is not available
- the sandbox page has been built and served in a container, but only exercised through the
  model tests, not in several browsers

## Tests

The important ones are the round trips (`test/roundtrip.test.ts`, `test/sweep.test.ts`):
obfuscate a sample, deobfuscate the result, run all three versions in `node:vm` and compare
what they print.

## Sandbox

```sh
npm run web:dev     # vite on http://localhost:5173
npm run web:build   # static build into web-dist/
```

Pick a sample, a level and a seed, then click through the passes: the left pane is the code before
the pass, the right one after, with the lines the pass added highlighted. Passes of the level can
be switched off with the checkboxes, and "deobfuscate" shows the undo passes working on the same
sample obfuscated with your settings. Left/right arrow keys move between steps. The page only
shows code, it never runs it.

## The passes

All examples use this input:

```js
function greet(name) {
  var msg = "hello " + name;
  if (name.length > 5) {
    msg += "!";
  }
  console.log(msg);
  return msg.length;
}
greet("world");
```

Each pass is a function `(ast, ctx) => void` in `src/obfuscate/`; `ctx` carries the seeded
random generator and a source of fresh names. `obfuscate()` in `src/obfuscate/index.ts`
chains them in a fixed order (rename, flatten, dead code, constants, string array) and keeps
the code after every pass in `result.steps`.

### rename (`rename.ts`)

Every declared binding gets a meaningless name. Free variables (`console`, `Math`) and property
names stay, because renaming those would change behaviour. Code that uses `eval` or `with` is
left alone for the same reason.

```js
function _0xe531(_0x381f) {
  var _0x9bc5 = "hello " + _0x381f;
  ...
```

Undo: `deobfuscate/rename.ts` picks names from how a binding is declared (`list` for an array
literal, `i`/`j` for loop counters, `arg` for parameters). The original names are gone for good,
so this is a guess, not a recovery.

### string array (`stringArray.ts`)

String literals move into one array. With `encode` they are stored as hex of the char codes
xor a random key and read through a decoder function; with `rotate` the array is stored shifted
and a small loop rotates it back at startup.

```js
var _0xe531 = ["9f1f", "9f499f519f4c9f529f5a", "9f569f5b9f529f529f519f1e"];
(function (a, n) { while (n--) a.push(a.shift()); })(_0xe531, 2);
function _0x381f(i) { /* hex -> chars -> xor key */ }
function greet(name) {
  var msg = _0x381f(0) + name;
  ...
```

Undo: `deobfuscate/stringDecode.ts`. It does not run the decoder. It recognises the decoder's shape
(`fingerprint.ts` compares the function with the template after numbering local names, so
renaming does not hide it), reads the key out of it, and decodes the array itself. Real
deobfuscators usually evaluate the decoder in a sandbox instead, which is more general and a lot
more dangerous. Here the pass only knows our own template.

### constants (`constants.ts`)

Numbers become arithmetic that evaluates to the same value, long strings become concatenations.

```js
var msg = "h" + "e" + "llo " + name;
if (name.length > 76 - 48 - (45273 ^ 45262)) {
```

Undo: `deobfuscate/fold.ts` folds literal-only expressions bottom-up (`+ - * / % ** & | ^ << >> >>>`,
comparisons, `!`, `&&`, `||`, `?:`). It refuses results that are not finite numbers.

### dead code (`deadcode.ts`)

Branches that never run, guarded by opaque predicates: conditions that are always false but need
a little maths to see it (n * (n + 1) is always even, squares are 0 or 1 mod 4). On level 2 the
operands are plain numbers, on level 3 they come from one program-level `const`.

```js
const _0xe531 = 18;
function greet(name) {
  var msg = "hello " + name;
  if (_0xe531 * (_0xe531 + 1) % 2 === 5) {
    for (let _0x7bef = 0; _0x7bef < 349; _0x7bef++) { console.log(_0x7bef * 788); }
  }
```

Undo: `propagateConstants` inlines literal `const`s with machine-made names, `foldConstants` evaluates
the predicate, and `if (false)` branches are dropped. A predicate that depends on run-time input
would survive: that is the whole idea of a *good* opaque predicate, and this lab does not generate
them.

### control-flow flattening (`flatten.ts`)

The top-level statements of a function become cases of a `switch` inside `while (true)`, and a
state variable decides which one runs next. Top-level `if` statements turn into
`state = test ? a : b`. Declarations are hoisted out of the switch (a `switch` body is one scope
that is rebuilt on every loop trip) and `const` becomes `var`.

```js
function greet(name) {
  var msg;
  var _0x381f = 24;
  while (true) {
    switch (_0x381f) {
      case 24:
        msg = "hello " + name;
        _0x381f = 17;
        continue;
      case 17:
        _0x381f = name.length > 5 ? 31 : 3;
        continue;
      ...
```

Undo: `deobfuscate/unflatten.ts` starts at the initial state and follows the assignments to the state
variable, rebuilding straight-line code and `if`/`else`. It needs the state numbers to be literals
(so folding runs first) and gives up if the dispatcher does not have exactly the shape we generate.
`deobfuscate/declarations.ts` then merges `var x; ... x = 1;` back into `const x = 1;` when nothing
reads `x` earlier.

## What is not covered

- property renaming, self-defending code, proxies, anything that needs a runtime
- loops and nested blocks are not flattened, only the top level of each function
- the deobfuscator knows the shapes this lab produces. Other tools' output needs other passes
- `node:vm` is used to compare behaviour and is not a sandbox: only run the samples in this repo

## Tests

The important ones are the round trips (`test/roundtrip.test.ts`, `test/sweep.test.ts`):
obfuscate a sample, deobfuscate the result, run all three versions in `node:vm` and compare
what they print. Pass-level tests sit next to them in `test/`.

Benchmarks (size and run time against a terser baseline) are in [docs/bench.md](docs/bench.md).
Exercises for a class are in [docs/exercises.md](docs/exercises.md), recent changes in [CHANGELOG.md](CHANGELOG.md).

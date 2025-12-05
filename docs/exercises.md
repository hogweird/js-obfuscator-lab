# Exercises

Everything here uses the programs in `samples/`. Build once with `npm ci && npm run build`.

## 1. Undo one pass by hand

```sh
node dist/cli.js obfuscate samples/fib.js --level 2 --only constants --seed 3 --out /tmp/fib.js
```

Open `/tmp/fib.js`. Pick three arithmetic expressions and evaluate them on paper. Then run
`node dist/cli.js deobfuscate /tmp/fib.js` and compare with your answers. Which parts of
`src/deobfuscate/fold.ts` did the work?

## 2. Read a string array

```sh
node dist/cli.js obfuscate samples/wordfreq.js --only stringArray --level 3 --out /tmp/wf.js
```

1. How many strings are in the array? Which one is index 0 *after* the rotation loop ran?
2. The decoder xors with a key. Where is the key stored? What would change if it were computed
   at run time instead?
3. Why does `src/deobfuscate/stringDecode.ts` refuse to touch the array if it finds one reference
   it does not understand?

## 3. Follow a dispatcher

```sh
node dist/cli.js obfuscate samples/cart.js --level 3 --only flatten --out /tmp/cart.js
```

Draw the state graph of `total()` (boxes for cases, arrows for `state = ...; continue`). Then run
the deobfuscator and compare your drawing with the code it rebuilt.

## 4. Break the deobfuscator

Write a small program that survives `deobfuscate` still obfuscated, for example by:

- making an opaque predicate depend on a function argument
- computing the next state in a flattened function from something other than a literal
- using the string array from two places in a way `indexOf` in `stringDecode.ts` rejects

Add it as a test next to `test/unflatten.test.ts` (or `fold.test.ts`) and describe in the commit
message what the pass would need in order to cope.

## 5. A new pass, on a branch

Make a branch and add a pass that wraps every `return x;` as `return (0, x);`. Obfuscator side
goes in `src/obfuscate/`, the undo in `src/deobfuscate/`, register both in the two `index.ts`
files, and add the pair to `test/sweep.test.ts`. Open a pull request against `main` in your own fork.

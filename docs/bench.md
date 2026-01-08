# Benchmarks

Measured 2026-01-05 with `node dist/cli.js bench --runs 300 --per-pass` (seed 1), node 22 in the dev
container, one machine, nothing else tuned. Treat the numbers as rough: the samples are tiny,
so "time x" below about 1.1 is noise.

- bytes / gzip: size of the file, raw and gzip level 9
- size x: bytes relative to the original
- ms/run: median of 300 runs of the compiled script in a fresh `node:vm` context (compile time not
  included). Variants of one sample are timed in turns, so a busy machine slows all of them alike
- terser: `compress + mangle` with default options, the baseline a normal build would give you
- only <pass>: that pass of level 3 on its own
- level 3 + terser: what is left of the obfuscation after minifying it again

## What the table says

- Size: level 2 is roughly 2 to 3.5 times the original, level 3 roughly 4 to 7 times. Terser is
  around 0.6 times. Most of the growth is the dead code branches, the split constants and the
  encoded string array (hex, four characters per character).
- Speed: on these samples the hot loops sit inside single statements, and flattening only
  touches the top level of a function, so the run time barely moves (matrix.js: about 1.05 times
  at level 3). The cost shows up on functions with many short statements, and in the string
  decoder when strings are read in a loop (cart.js about 1.3 times, wordfreq.js about 2.3 times).
- Minifying the obfuscated code again (`level 3 + terser`) brings the size close to, and for
  matrix.js and tasks.js below, the original, because terser deletes the junk branches it can prove dead.
  It does not undo flattening or the string array, which is the point of this column.

| sample | variant | bytes | gzip | size x | ms/run | time x |
|---|---|---:|---:|---:|---:|---:|
| cart.js | original | 1181 | 551 | 1.00 | 0.186 | 1.00 |
| cart.js | terser | 780 | 434 | 0.66 | 0.186 | 1.00 |
| cart.js | level 1 | 1155 | 564 | 0.98 | 0.187 | 1.01 |
| cart.js | level 2 | 3009 | 1288 | 2.55 | 0.237 | 1.28 |
| cart.js | level 3 | 6101 | 2326 | 5.17 | 0.249 | 1.34 |
| cart.js | only rename | 1298 | 582 | 1.10 | 0.184 | 0.99 |
| cart.js | only flatten | 1518 | 629 | 1.29 | 0.189 | 1.02 |
| cart.js | only deadCode | 1962 | 788 | 1.66 | 0.185 | 1.00 |
| cart.js | only constants | 1563 | 764 | 1.32 | 0.185 | 0.99 |
| cart.js | only stringArray | 1830 | 786 | 1.55 | 0.241 | 1.30 |
| cart.js | level 3 + terser | 1393 | 654 | 1.18 | 0.239 | 1.29 |
| fib.js | original | 360 | 225 | 1.00 | 0.256 | 1.00 |
| fib.js | terser | 196 | 155 | 0.54 | 0.258 | 1.01 |
| fib.js | level 1 | 334 | 204 | 0.93 | 0.260 | 1.02 |
| fib.js | level 2 | 1016 | 514 | 2.82 | 0.277 | 1.08 |
| fib.js | level 3 | 1336 | 608 | 3.71 | 0.278 | 1.09 |
| fib.js | only rename | 466 | 222 | 1.29 | 0.260 | 1.02 |
| fib.js | only flatten | 612 | 280 | 1.70 | 0.258 | 1.01 |
| fib.js | only deadCode | 1001 | 429 | 2.78 | 0.268 | 1.05 |
| fib.js | only constants | 553 | 329 | 1.54 | 0.257 | 1.00 |
| fib.js | only stringArray | 526 | 313 | 1.46 | 0.278 | 1.09 |
| fib.js | level 3 + terser | 364 | 264 | 1.01 | 0.278 | 1.09 |
| matrix.js | original | 914 | 418 | 1.00 | 1.238 | 1.00 |
| matrix.js | terser | 521 | 296 | 0.57 | 1.231 | 0.99 |
| matrix.js | level 1 | 867 | 400 | 0.95 | 1.247 | 1.01 |
| matrix.js | level 2 | 2828 | 1230 | 3.09 | 1.251 | 1.01 |
| matrix.js | level 3 | 6230 | 2283 | 6.82 | 1.301 | 1.05 |
| matrix.js | only rename | 1225 | 464 | 1.34 | 1.268 | 1.02 |
| matrix.js | only flatten | 1683 | 520 | 1.84 | 1.245 | 1.01 |
| matrix.js | only deadCode | 2176 | 728 | 2.38 | 1.274 | 1.03 |
| matrix.js | only constants | 1393 | 671 | 1.52 | 1.257 | 1.01 |
| matrix.js | only stringArray | 1192 | 550 | 1.30 | 1.275 | 1.03 |
| matrix.js | level 3 + terser | 829 | 458 | 0.91 | 1.271 | 1.03 |
| primes.js | original | 1015 | 500 | 1.00 | 1.712 | 1.00 |
| primes.js | terser | 596 | 363 | 0.59 | 1.704 | 1.00 |
| primes.js | level 1 | 953 | 474 | 0.94 | 1.719 | 1.00 |
| primes.js | level 2 | 3638 | 1544 | 3.58 | 1.747 | 1.02 |
| primes.js | level 3 | 6607 | 2512 | 6.51 | 1.779 | 1.04 |
| primes.js | only rename | 1289 | 522 | 1.27 | 1.753 | 1.02 |
| primes.js | only flatten | 1738 | 619 | 1.71 | 1.741 | 1.02 |
| primes.js | only deadCode | 2357 | 826 | 2.32 | 1.837 | 1.07 |
| primes.js | only constants | 1538 | 763 | 1.52 | 1.749 | 1.02 |
| primes.js | only stringArray | 1400 | 664 | 1.38 | 1.768 | 1.03 |
| primes.js | level 3 + terser | 984 | 539 | 0.97 | 1.779 | 1.04 |
| tasks.js | original | 1165 | 567 | 1.00 | 0.177 | 1.00 |
| tasks.js | terser | 692 | 402 | 0.59 | 0.176 | 1.00 |
| tasks.js | level 1 | 1115 | 543 | 0.96 | 0.183 | 1.04 |
| tasks.js | level 2 | 2535 | 1140 | 2.18 | 0.209 | 1.18 |
| tasks.js | level 3 | 6260 | 2394 | 5.37 | 0.226 | 1.28 |
| tasks.js | only rename | 1285 | 574 | 1.10 | 0.178 | 1.01 |
| tasks.js | only flatten | 1877 | 685 | 1.61 | 0.192 | 1.09 |
| tasks.js | only deadCode | 2527 | 918 | 2.17 | 0.179 | 1.01 |
| tasks.js | only constants | 1361 | 697 | 1.17 | 0.177 | 1.00 |
| tasks.js | only stringArray | 1524 | 741 | 1.31 | 0.213 | 1.20 |
| tasks.js | level 3 + terser | 1049 | 581 | 0.90 | 0.213 | 1.20 |
| wordfreq.js | original | 1186 | 555 | 1.00 | 0.215 | 1.00 |
| wordfreq.js | terser | 741 | 434 | 0.62 | 0.213 | 0.99 |
| wordfreq.js | level 1 | 1081 | 536 | 0.91 | 0.254 | 1.19 |
| wordfreq.js | level 2 | 3452 | 1381 | 2.91 | 0.500 | 2.33 |
| wordfreq.js | level 3 | 7373 | 2608 | 6.22 | 0.500 | 2.33 |
| wordfreq.js | only rename | 1313 | 580 | 1.11 | 0.215 | 1.00 |
| wordfreq.js | only flatten | 2070 | 702 | 1.75 | 0.214 | 1.00 |
| wordfreq.js | only deadCode | 2273 | 864 | 1.92 | 0.220 | 1.03 |
| wordfreq.js | only constants | 1519 | 764 | 1.28 | 0.213 | 0.99 |
| wordfreq.js | only stringArray | 1933 | 776 | 1.63 | 0.489 | 2.28 |
| wordfreq.js | level 3 + terser | 1494 | 659 | 1.26 | 0.490 | 2.29 |

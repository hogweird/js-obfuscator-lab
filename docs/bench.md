# Benchmarks

Measured 2025-11-15 with `node dist/cli.js bench --runs 300` (seed 1), node 22 in the dev
container, one machine, nothing else tuned. Treat the numbers as rough: the samples are tiny,
so "time x" below about 1.1 is noise.

- bytes / gzip: size of the file, raw and gzip level 9
- size x: bytes relative to the original
- ms/run: median of 300 runs of the compiled script in a fresh `node:vm` context (compile time not included)
- terser: `compress + mangle` with default options, the baseline a normal build would give you
- level 3 + terser: what is left of the obfuscation after minifying it again

| sample | variant | bytes | gzip | size x | ms/run | time x |
|---|---|---:|---:|---:|---:|---:|
| cart.js | original | 1181 | 551 | 1.00 | 0.220 | 1.00 |
| cart.js | terser | 780 | 434 | 0.66 | 0.209 | 0.95 |
| cart.js | level 1 | 1155 | 564 | 0.98 | 0.207 | 0.94 |
| cart.js | level 2 | 3009 | 1288 | 2.55 | 0.243 | 1.11 |
| cart.js | level 3 | 6101 | 2326 | 5.17 | 0.255 | 1.16 |
| cart.js | level 3 + terser | 1994 | 832 | 1.69 | 0.258 | 1.17 |
| fib.js | original | 360 | 225 | 1.00 | 0.262 | 1.00 |
| fib.js | terser | 196 | 155 | 0.54 | 0.257 | 0.98 |
| fib.js | level 1 | 334 | 204 | 0.93 | 0.258 | 0.99 |
| fib.js | level 2 | 1016 | 514 | 2.82 | 0.279 | 1.07 |
| fib.js | level 3 | 1336 | 608 | 3.71 | 0.276 | 1.05 |
| fib.js | level 3 + terser | 523 | 329 | 1.45 | 0.277 | 1.06 |
| matrix.js | original | 914 | 418 | 1.00 | 0.895 | 1.00 |
| matrix.js | terser | 521 | 296 | 0.57 | 0.951 | 1.06 |
| matrix.js | level 1 | 867 | 400 | 0.95 | 1.017 | 1.14 |
| matrix.js | level 2 | 2828 | 1230 | 3.09 | 1.084 | 1.21 |
| matrix.js | level 3 | 6230 | 2283 | 6.82 | 1.181 | 1.32 |
| matrix.js | level 3 + terser | 1371 | 635 | 1.50 | 1.207 | 1.35 |
| primes.js | original | 1015 | 500 | 1.00 | 1.147 | 1.00 |
| primes.js | terser | 596 | 363 | 0.59 | 1.231 | 1.07 |
| primes.js | level 1 | 953 | 474 | 0.94 | 1.275 | 1.11 |
| primes.js | level 2 | 3638 | 1544 | 3.58 | 1.404 | 1.22 |
| primes.js | level 3 | 6607 | 2512 | 6.51 | 1.448 | 1.26 |
| primes.js | level 3 + terser | 1563 | 727 | 1.54 | 1.550 | 1.35 |
| tasks.js | original | 1165 | 567 | 1.00 | 0.181 | 1.00 |
| tasks.js | terser | 692 | 402 | 0.59 | 0.178 | 0.98 |
| tasks.js | level 1 | 1115 | 543 | 0.96 | 0.183 | 1.01 |
| tasks.js | level 2 | 2535 | 1140 | 2.18 | 0.210 | 1.16 |
| tasks.js | level 3 | 6260 | 2394 | 5.37 | 0.239 | 1.32 |
| tasks.js | level 3 + terser | 1455 | 729 | 1.25 | 0.242 | 1.33 |
| wordfreq.js | original | 1186 | 555 | 1.00 | 0.221 | 1.00 |
| wordfreq.js | terser | 741 | 434 | 0.62 | 0.220 | 1.00 |
| wordfreq.js | level 1 | 1081 | 536 | 0.91 | 0.270 | 1.23 |
| wordfreq.js | level 2 | 3452 | 1381 | 2.91 | 0.506 | 2.29 |
| wordfreq.js | level 3 | 7373 | 2608 | 6.22 | 0.526 | 2.38 |
| wordfreq.js | level 3 + terser | 2024 | 823 | 1.71 | 0.507 | 2.30 |

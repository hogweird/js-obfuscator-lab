// sieve + a few number puzzles, mostly loops and arithmetic
function sieve(limit) {
  var flags = [];
  for (var i = 0; i <= limit; i++) flags.push(true);
  flags[0] = false;
  flags[1] = false;
  for (var p = 2; p * p <= limit; p++) {
    if (flags[p]) {
      for (var m = p * p; m <= limit; m += p) flags[m] = false;
    }
  }
  var out = [];
  for (var j = 0; j <= limit; j++) if (flags[j]) out.push(j);
  return out;
}

function gcd(a, b) {
  while (b !== 0) {
    var t = a % b;
    a = b;
    b = t;
  }
  return a;
}

function collatzSteps(n) {
  var steps = 0;
  while (n !== 1) {
    n = n % 2 === 0 ? n / 2 : 3 * n + 1;
    steps++;
  }
  return steps;
}

var primes = sieve(100);
console.log("primes up to 100:", primes.length, primes.slice(-3).join(","));
console.log("gcd", gcd(1071, 462), gcd(17, 5));
var best = 0;
var bestN = 0;
for (var n = 1; n < 300; n++) {
  var s = collatzSteps(n);
  if (s > best) {
    best = s;
    bestN = n;
  }
}
console.log("longest collatz under 300:", bestN, best);

// small warm-up sample: fibonacci, two ways
function fibRec(n) {
  if (n < 2) return n;
  return fibRec(n - 1) + fibRec(n - 2);
}

function fibIter(n) {
  var a = 0;
  var b = 1;
  for (var i = 0; i < n; i++) {
    var next = a + b;
    a = b;
    b = next;
  }
  return a;
}

for (var k = 0; k <= 12; k++) {
  console.log("fib", k, fibRec(k), fibIter(k));
}

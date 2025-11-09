// hot loops on purpose: shows what flattening and constant splitting cost at run time
function makeMatrix(n, seed) {
  var m = [];
  var x = seed;
  for (var i = 0; i < n; i++) {
    var row = [];
    for (var j = 0; j < n; j++) {
      x = (x * 31 + 7) % 1009;
      row.push(x % 10);
    }
    m.push(row);
  }
  return m;
}

function multiply(a, b) {
  var n = a.length;
  var out = [];
  for (var i = 0; i < n; i++) {
    var row = [];
    for (var j = 0; j < n; j++) {
      var sum = 0;
      for (var k = 0; k < n; k++) sum += a[i][k] * b[k][j];
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

function trace(m) {
  var t = 0;
  for (var i = 0; i < m.length; i++) t += m[i][i];
  return t;
}

var a = makeMatrix(24, 5);
var b = makeMatrix(24, 11);
var c = multiply(a, b);
console.log("trace", trace(c), "corner", c[0][0], c[23][23]);
console.log("squared trace", trace(multiply(c, a)));

// counts words in a made-up text and prints a small report
function tokenize(text) {
  var words = [];
  var current = "";
  for (var i = 0; i < text.length; i++) {
    var ch = text.charAt(i).toLowerCase();
    if (ch >= "a" && ch <= "z") {
      current += ch;
    } else if (current.length > 0) {
      words.push(current);
      current = "";
    }
  }
  if (current.length > 0) words.push(current);
  return words;
}

function countWords(words) {
  var counts = {};
  words.forEach(function (w) {
    counts[w] = (counts[w] || 0) + 1;
  });
  return counts;
}

function top(counts, n) {
  var entries = Object.keys(counts).map(function (k) {
    return [k, counts[k]];
  });
  entries.sort(function (a, b) {
    return b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
  });
  return entries.slice(0, n);
}

var text =
  "The quick brown fox jumps over the lazy dog. The dog sleeps, the fox runs; " +
  "a quick fox is a happy fox, and the lazy dog is a happy dog.";
var report = top(countWords(tokenize(text)), 5);
for (var i = 0; i < report.length; i++) {
  console.log(report[i][0] + ": " + report[i][1]);
}
console.log("distinct words:", Object.keys(countWords(tokenize(text))).length);

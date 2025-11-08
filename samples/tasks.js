// task queue: classes, closures, arrow functions, destructuring, template literals
class Queue {
  constructor() {
    this.items = [];
  }
  push(item) {
    this.items.push(item);
    return this;
  }
  pop() {
    return this.items.shift();
  }
  get size() {
    return this.items.length;
  }
}

function makeCounter(start) {
  let count = start;
  return {
    inc: () => ++count,
    get: () => count,
  };
}

function describeTask({ id, title, tags = [] }) {
  const label = `#${id} ${title}`;
  const suffix = tags.length ? ` [${tags.join(", ")}]` : "";
  return label + suffix;
}

function* ids(n) {
  for (let i = 1; i <= n; i++) yield i;
}

function run() {
  const q = new Queue();
  const counter = makeCounter(10);
  for (const id of ids(4)) {
    q.push({ id, title: "task " + id, tags: id % 2 ? ["odd"] : [] });
    counter.inc();
  }
  const seen = [];
  outer: while (q.size > 0) {
    const task = q.pop();
    for (const tag of task.tags) {
      if (tag === "odd" && task.id === 3) continue outer;
    }
    seen.push(describeTask(task));
  }
  console.log(seen.join(" | "));
  console.log("counter", counter.get(), "left", q.size);
}

run();

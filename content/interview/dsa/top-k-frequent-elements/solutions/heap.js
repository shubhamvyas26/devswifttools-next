// JavaScript has no built-in heap, so this is a small min-heap of [count, number] pairs.
class MinHeap {
  constructor() {
    this.a = [];
  }

  size() {
    return this.a.length;
  }

  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (a[parent][0] <= a[i][0]) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }

  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      while (true) {
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        let smallest = i;
        if (left < a.length && a[left][0] < a[smallest][0]) smallest = left;
        if (right < a.length && a[right][0] < a[smallest][0]) smallest = right;
        if (smallest === i) break;
        [a[smallest], a[i]] = [a[i], a[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

function topKFrequent(nums, k) {
  const count = new Map();
  for (let i = 0; i < nums.length; i++) {
    const x = nums[i];
    count.set(x, (count.get(x) ?? 0) + 1);
  }
  const heap = new MinHeap();
  for (const [x, c] of count) {
    heap.push([c, x]);
    if (heap.size() > k) {
      heap.pop();
    }
  }
  const result = new Array(k);
  for (let j = k - 1; j >= 0; j--) {
    result[j] = heap.pop()[1];
  }
  return result;
}

// --- tests ---
const cases = [
  [[3, 1, 3, 2, 1, 3, 4, 1, 3], 2, [1, 3]],
  [[1, 1, 1, 2, 2, 3], 2, [1, 2]],
  [[7], 1, [7]],
  [[-1, -1, 5, -1, 5, 9], 1, [-1]],
  [[4, 4, 4, 6, 6, 8], 2, [4, 6]],
  [[1, 1, 2, 2, 3], 2, [1, 2]],
  [[1, 2, 3], 3, [1, 2, 3]],
];
for (const [nums, k, want] of cases) {
  const before = [...nums];
  const got = topKFrequent(nums, k);
  if (JSON.stringify(nums) !== JSON.stringify(before)) throw new Error(`${before}: input changed`);
  const sorted = [...got].sort((a, b) => a - b);
  if (JSON.stringify(sorted) !== JSON.stringify(want)) throw new Error(`${nums}, ${k}: got ${got}`);
}
console.log('ok');

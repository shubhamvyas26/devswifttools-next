---
title: Min Stack
summary: >-
  Design a stack that also returns its smallest element in constant
  time: scanning on every request, then storing the minimum alongside
  each element so pops can never lose it.
status: published
updated: '2026-12-07'
level: intermediate
---
## Understanding the problem

Design a stack with four operations, **each in O(1) time**:

- `push(val)` puts `val` on top.
- `pop()` removes the top element.
- `top()` returns the top element.
- `getMin()` returns the smallest element currently in the stack.

`pop`, `top` and `getMin` are only called when the stack isn't empty.

For example: push −2, push 0, push −3. `getMin()` is −3. Pop (removing −3). `top()` is 0 and `getMin()` is −2.

### What the limits tell us

Values are any 32-bit integers, and there can be up to 30,000 calls. The O(1) rule is the real constraint: `getMin` can't look through the stack.

The hard part is `pop`. Keeping a single "current minimum" variable is easy when pushing: compare and update. But when the minimum is popped, what's the new minimum? A single variable has forgotten.

## Approach 1: Scan for the minimum

### Intuition

Use an ordinary stack and, when asked for the minimum, look at every element. Everything is O(1) except `getMin`, which is O(n). It's correct, and it shows exactly which operation needs fixing.


```go
package main

import "fmt"

type MinStack struct{ items []int }

func (s *MinStack) Push(v int) { s.items = append(s.items, v) }
func (s *MinStack) Pop()       { s.items = s.items[:len(s.items)-1] }
func (s *MinStack) Top() int   { return s.items[len(s.items)-1] }
func (s *MinStack) GetMin() int {
	m := s.items[0]
	for _, v := range s.items {
		m = min(m, v)
	}
	return m
}

// --- tests ---
func main() {
	s := &MinStack{}
	s.Push(-2)
	s.Push(0)
	s.Push(-3)
	got := []int{s.GetMin()}
	s.Pop()
	got = append(got, s.Top(), s.GetMin())
	s.Push(-2)
	s.Pop()
	got = append(got, s.GetMin())
	want := []int{-3, 0, -2, -2}
	if fmt.Sprint(got) != fmt.Sprint(want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class MinStack {
  constructor() {
    this.items = [];
  }
  push(v) {
    this.items.push(v);
  }
  pop() {
    this.items.pop();
  }
  top() {
    return this.items[this.items.length - 1];
  }
  getMin() {
    return Math.min(...this.items);
  }
}

// --- tests ---
const s = new MinStack();
s.push(-2); s.push(0); s.push(-3);
const got = [s.getMin()];
s.pop();
got.push(s.top(), s.getMin());
s.push(-2); s.pop();
got.push(s.getMin());
if (JSON.stringify(got) !== JSON.stringify([-3, 0, -2, -2])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class MinStack:
    def __init__(self):
        self.items = []

    def push(self, val):
        self.items.append(val)

    def pop(self):
        self.items.pop()

    def top(self):
        return self.items[-1]

    def get_min(self):
        return min(self.items)

# --- tests ---
s = MinStack()
s.push(-2); s.push(0); s.push(-3)
got = [s.get_min()]
s.pop()
got += [s.top(), s.get_min()]
s.push(-2); s.pop()
got.append(s.get_min())
assert got == [-3, 0, -2, -2], got
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

class MinStack {
    private final List<Integer> items = new ArrayList<>();
    void push(int v) { items.add(v); }
    void pop() { items.remove(items.size() - 1); }
    int top() { return items.get(items.size() - 1); }
    int getMin() { return Collections.min(items); }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        MinStack s = new MinStack();
        s.push(-2); s.push(0); s.push(-3);
        List<Integer> got = new ArrayList<>(List.of(s.getMin()));
        s.pop();
        got.add(s.top()); got.add(s.getMin());
        s.push(-2); s.pop();
        got.add(s.getMin());
        if (!got.equals(List.of(-3, 0, -2, -2))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

### Complexity

`push`, `pop` and `top` are O(1); `getMin` is O(n). With 30,000 calls on a stack that big, that's up to about 900 million steps in the worst case.

## Approach 2: Store the minimum with every element

### Intuition

A stack only ever changes at the top. So the minimum of the stack **below any element never changes** while that element is there. That means each element can remember, at the moment it's pushed, "the minimum of everything from me down". When it's popped, the element below it still holds the correct minimum for what remains.

Store pairs: `(value, minimum so far)`. Pushing `v` stores `(v, min(v, previous minimum))`. `getMin` reads the second half of the top pair. Popping just removes the top pair, and the new top already knows its own minimum.

### Algorithm

- `push(v)`: if the stack is empty, push `(v, v)`; otherwise push `(v, min(v, top's minimum))`.
- `pop()`: remove the top pair.
- `top()`: the top pair's value.
- `getMin()`: the top pair's minimum.


```go
package main

import "fmt"

type MinStack struct{ vals, mins []int }

func (s *MinStack) Push(v int) {
	m := v
	if len(s.mins) > 0 {
		m = min(v, s.mins[len(s.mins)-1])
	}
	s.vals = append(s.vals, v)
	s.mins = append(s.mins, m)
}
func (s *MinStack) Pop() {
	s.vals = s.vals[:len(s.vals)-1]
	s.mins = s.mins[:len(s.mins)-1]
}
func (s *MinStack) Top() int    { return s.vals[len(s.vals)-1] }
func (s *MinStack) GetMin() int { return s.mins[len(s.mins)-1] }

// --- tests ---
func main() {
	s := &MinStack{}
	s.Push(-2)
	s.Push(0)
	s.Push(-3)
	got := []int{s.GetMin()}
	s.Pop()
	got = append(got, s.Top(), s.GetMin())
	s.Push(-2)
	s.Pop()
	got = append(got, s.GetMin())
	want := []int{-3, 0, -2, -2}
	if fmt.Sprint(got) != fmt.Sprint(want) {
		panic(fmt.Sprint("got ", got))
	}
	fmt.Println("ok")
}
```

```javascript
class MinStack {
  constructor() {
    this.items = []; // [value, minimum so far]
  }
  push(v) {
    const m = this.items.length ? Math.min(v, this.getMin()) : v;
    this.items.push([v, m]);
  }
  pop() {
    this.items.pop();
  }
  top() {
    return this.items[this.items.length - 1][0];
  }
  getMin() {
    return this.items[this.items.length - 1][1];
  }
}

// --- tests ---
const s = new MinStack();
s.push(-2); s.push(0); s.push(-3);
const got = [s.getMin()];
s.pop();
got.push(s.top(), s.getMin());
s.push(-2); s.pop();
got.push(s.getMin());
if (JSON.stringify(got) !== JSON.stringify([-3, 0, -2, -2])) throw new Error(`got ${got}`);
console.log('ok');
```

```python
class MinStack:
    def __init__(self):
        self.items = []  # (value, minimum so far)

    def push(self, val):
        m = min(val, self.items[-1][1]) if self.items else val
        self.items.append((val, m))

    def pop(self):
        self.items.pop()

    def top(self):
        return self.items[-1][0]

    def get_min(self):
        return self.items[-1][1]

# --- tests ---
s = MinStack()
s.push(-2); s.push(0); s.push(-3)
got = [s.get_min()]
s.pop()
got += [s.top(), s.get_min()]
s.push(-2); s.pop()
got.append(s.get_min())
assert got == [-3, 0, -2, -2], got
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

class MinStack {
    private final Deque<int[]> items = new ArrayDeque<>(); // {value, minimum so far}
    void push(int v) {
        int m = items.isEmpty() ? v : Math.min(v, items.peek()[1]);
        items.push(new int[] {v, m});
    }
    void pop() { items.pop(); }
    int top() { return items.peek()[0]; }
    int getMin() { return items.peek()[1]; }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        MinStack s = new MinStack();
        s.push(-2); s.push(0); s.push(-3);
        List<Integer> got = new ArrayList<>(List.of(s.getMin()));
        s.pop();
        got.add(s.top()); got.add(s.getMin());
        s.push(-2); s.pop();
        got.add(s.getMin());
        if (!got.equals(List.of(-3, 0, -2, -2))) throw new RuntimeException("got " + got);
        System.out.println("ok");
    }
}
```

![Diagram: the stack holds pairs of value and minimum so far: minus 3 with minimum minus 3 on top, then 0 with minimum minus 2, then minus 2 with minimum minus 2; popping minus 3 leaves 0 on top, whose pair already stores the minimum, minus 2](/diagrams/dsa/min-stack.svg)

### Walkthrough on the example

| Operation | Stack (bottom → top) | Returns |
|---|---|---|
| push −2 | (−2, −2) | |
| push 0 | (−2, −2) (0, −2) | |
| push −3 | (−2, −2) (0, −2) (−3, −3) | |
| getMin | | −3 |
| pop | (−2, −2) (0, −2) | |
| top | | 0 |
| getMin | | −2 |

After the pop, nobody had to work out the new minimum: the pair `(0, −2)` had stored it when 0 was pushed.

### How the code works

Line numbers are from the Python tab.

Line 3 holds the pairs. Line 6 works out the minimum to store: the smaller of the new value and the minimum stored with the current top, or the value itself on an empty stack. Line 7 pushes the pair. `pop`, `top` and `get_min` each touch only the top pair.

The Go version keeps two parallel slices, values and minimums, which grow and shrink together; that's the same idea without a pair type.

### Why it's correct

Each pair's minimum is, by construction, the minimum of its own value and every value below it. Since elements below the top never change while it's in the stack, that stored minimum stays true. The top pair's minimum is therefore the minimum of the whole stack, after any sequence of pushes and pops.

### Complexity

Every operation is O(1) time. The extra space is one extra number per element, O(n). A common refinement keeps a separate stack of minimums and pushes to it only when a new value is less than or equal to the current minimum, which saves space when the minimum rarely changes. The `≤` matters: each duplicate of the minimum gets its own entry, so popping one copy doesn't lose the other.

## Which one to use

Store the minimum with each element. It's simple, every operation is O(1), and the reasoning ("the stack below never changes") is the insight interviewers look for.

| Approach | `getMin` time | Extra space | Good for |
|---|---|---|---|
| Scan the stack | O(n) | O(1) | a first version |
| Store (value, minimum) pairs | O(1) | O(n) | the answer to give |
| Separate stack of minimums, pushed on `≤` | O(1) | O(n), often less | when minimums change rarely |

## Questions interviewers ask

- **Why can't a single `min` variable work?** When the minimum is popped, it has no record of the next smallest value.
- **Why does storing the minimum per element work?** Elements below the top never change, so each stored minimum stays valid.
- **With a separate minimum stack, why push on `≤` rather than `<`?** So duplicate minimums each have an entry; popping one copy doesn't lose the other.
- **Can you do it in O(1) extra space?** Yes, by storing encoded differences from the current minimum, but it's fiddly and risks overflow.
- **How would you build a min-queue?** Two min-stacks (one for pushing, one for popping), or a monotonic deque.

---
title: Design an in-memory key-value store with transactions
summary: >-
  A small database in memory: set, get, delete, counting keys by value
  in O(1), and nested transactions with commit and rollback built from
  undo logs, with working code in four languages and the follow-ups
  interviewers ask.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A feature-flag service kept its flags in a dictionary. An admin script changed twenty flags in a row and crashed on the twelfth, leaving production with half a configuration: eleven new flags, nine old ones. What it needed was a **transaction**: make all the changes, and either keep all of them or none.

This is a common machine-coding round: build a key-value store with `SET`, `GET`, `DELETE`, `COUNT` (how many keys hold a value), and `BEGIN`, `COMMIT` and `ROLLBACK`, where transactions can be **nested**.

## Requirements

### What it must do

1. `set(key, value)`, `get(key)`, `delete(key)`.
2. `count(value)`: how many keys currently hold that value, in O(1).
3. `begin()` opens a transaction; transactions can nest.
4. `rollback()` undoes every change since the innermost open `begin`, and closes it.
5. `commit()` closes the innermost transaction and keeps its changes; they become part of the enclosing transaction, so rolling the outer one back still undoes them.
6. `rollback` or `commit` with no open transaction is an error.

### What it must be good at

- **O(1)** `get`, `set`, `delete` and `count`.
- **Cheap transactions:** a rollback costs time in proportion to the keys changed in that transaction, not to the size of the store.

### Out of scope

Persistence to disk, many clients at once and isolation between them (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `KvStore` | the data, a count per value, a stack of undo logs | all the operations |
| Undo log | for each key changed in one transaction, the value it had **before** that transaction touched it (or "absent") | is replayed on rollback |

## Class diagram

```text
KvStore
 ├── data: key → value
 ├── counts: value → how many keys hold it
 └── undo: stack of { key → value before this transaction (or absent) }
        begin()    pushes an empty log
        rollback() pops a log and restores every key in it
        commit()   pops a log and merges it into the one below
```

### Undo logs, not copies

Copying the whole store at `begin` would make transactions cost O(size of store). Instead, each transaction records only the **first** previous value of each key it changes. Later changes to the same key in the same transaction don't need recording: rollback must go back to the value before the transaction, not to an intermediate one.

### Committing a nested transaction

When an inner transaction commits, its changes must still be undoable by the outer one. So its log is **merged** into the outer log: for each key, the outer log keeps its own entry if it already has one (the older value wins); otherwise it takes the inner one. Committing the outermost transaction simply drops the log.

### Keeping count in O(1)

`counts` is updated on every change: decrement the old value's count, increment the new one's. Rollbacks go through the same `set`/`delete` paths, so counts stay right during undo too.

## Design patterns used, and why

- **Command-style undo:** each transaction keeps what it needs to reverse itself, like the [command pattern](/learn/lld/command-pattern)'s undo stack, but per key rather than per operation.
- **One write path:** every change, including the ones rollback makes, goes through one private function that keeps `data` and `counts` in step.

## The code

The tests cover the basic operations and counts, a rollback, nested transactions where the inner commits and the outer rolls back, repeated writes to one key, and errors when no transaction is open.


```go
package main

import (
	"errors"
	"fmt"
)

var ErrNoTransaction = errors.New("no transaction")

// prev is a key's value before a transaction touched it; ok=false means it was absent.
type prev struct {
	value string
	ok    bool
}

type KvStore struct {
	data   map[string]string
	counts map[string]int
	undo   []map[string]prev
}

func New() *KvStore { return &KvStore{data: map[string]string{}, counts: map[string]int{}} }

func (s *KvStore) Get(k string) (string, bool) { v, ok := s.data[k]; return v, ok }
func (s *KvStore) Count(v string) int          { return s.counts[v] }

func (s *KvStore) Set(k, v string) { s.write(k, prev{v, true}) }
func (s *KvStore) Delete(k string) { s.write(k, prev{}) }

// write is the one path that changes data, so counts and undo logs stay in step.
func (s *KvStore) write(k string, to prev) {
	old, had := s.data[k]
	if n := len(s.undo); n > 0 {
		if _, seen := s.undo[n-1][k]; !seen { // only the first change matters
			s.undo[n-1][k] = prev{old, had}
		}
	}
	s.apply(k, to)
}

func (s *KvStore) apply(k string, to prev) {
	if old, had := s.data[k]; had {
		s.counts[old]--
		if s.counts[old] == 0 {
			delete(s.counts, old)
		}
	}
	if to.ok {
		s.data[k] = to.value
		s.counts[to.value]++
	} else {
		delete(s.data, k)
	}
}

func (s *KvStore) Begin() { s.undo = append(s.undo, map[string]prev{}) }

func (s *KvStore) Rollback() error {
	n := len(s.undo)
	if n == 0 {
		return ErrNoTransaction
	}
	for k, p := range s.undo[n-1] {
		s.apply(k, p)
	}
	s.undo = s.undo[:n-1]
	return nil
}

func (s *KvStore) Commit() error {
	n := len(s.undo)
	if n == 0 {
		return ErrNoTransaction
	}
	if n > 1 { // merge into the outer log; the outer, older entry wins
		for k, p := range s.undo[n-1] {
			if _, seen := s.undo[n-2][k]; !seen {
				s.undo[n-2][k] = p
			}
		}
	}
	s.undo = s.undo[:n-1]
	return nil
}

// --- tests ---
func main() {
	s := New()
	s.Set("a", "on")
	s.Set("b", "on")
	s.Set("c", "off")
	if s.Count("on") != 2 || s.Count("off") != 1 {
		panic("counts")
	}
	s.Delete("b")
	if _, ok := s.Get("b"); ok || s.Count("on") != 1 {
		panic("delete")
	}

	s.Begin()
	s.Set("a", "off")
	s.Set("a", "maybe") // a second write to a in the same transaction
	s.Set("d", "on")
	s.Rollback()
	if v, _ := s.Get("a"); v != "on" {
		panic("rollback restores the value before the transaction")
	}
	if _, ok := s.Get("d"); ok || s.Count("on") != 1 || s.Count("maybe") != 0 {
		panic("rollback removes new keys and fixes counts")
	}

	s.Begin()
	s.Set("a", "off")
	s.Begin()
	s.Delete("c")
	s.Set("e", "on")
	s.Commit() // inner commit: changes join the outer transaction
	if _, ok := s.Get("c"); ok {
		panic("committed inner change is visible")
	}
	s.Rollback() // outer rollback undoes both levels
	a, _ := s.Get("a")
	c, _ := s.Get("c")
	_, hasE := s.Get("e")
	if a != "on" || c != "off" || hasE || s.Count("on") != 1 || s.Count("off") != 1 {
		panic(fmt.Sprint(s.data, s.counts))
	}

	if !errors.Is(s.Rollback(), ErrNoTransaction) || !errors.Is(s.Commit(), ErrNoTransaction) {
		panic("no open transaction")
	}
	s.Begin()
	s.Set("x", "1")
	s.Commit()
	if v, _ := s.Get("x"); v != "1" {
		panic("outermost commit keeps changes")
	}
	fmt.Println("ok")
}
```

```javascript
const ABSENT = Symbol('absent');

class KvStore {
  #data = new Map();
  #counts = new Map();
  #undo = []; // stack of Map(key -> value before this transaction, or ABSENT)

  get(k) {
    return this.#data.get(k);
  }
  count(v) {
    return this.#counts.get(v) ?? 0;
  }
  set(k, v) {
    this.#write(k, v);
  }
  delete(k) {
    this.#write(k, ABSENT);
  }

  // The one path that changes data, so counts and undo logs stay in step.
  #write(k, to) {
    const log = this.#undo.at(-1);
    if (log && !log.has(k)) log.set(k, this.#data.has(k) ? this.#data.get(k) : ABSENT); // only the first change matters
    this.#apply(k, to);
  }

  #apply(k, to) {
    if (this.#data.has(k)) {
      const old = this.#data.get(k);
      const n = this.#counts.get(old) - 1;
      n ? this.#counts.set(old, n) : this.#counts.delete(old);
    }
    if (to === ABSENT) this.#data.delete(k);
    else {
      this.#data.set(k, to);
      this.#counts.set(to, this.count(to) + 1);
    }
  }

  begin() {
    this.#undo.push(new Map());
  }

  rollback() {
    const log = this.#undo.pop();
    if (!log) throw new Error('no transaction');
    for (const [k, v] of log) this.#apply(k, v);
  }

  commit() {
    const log = this.#undo.pop();
    if (!log) throw new Error('no transaction');
    const outer = this.#undo.at(-1);
    if (outer) for (const [k, v] of log) if (!outer.has(k)) outer.set(k, v); // the outer, older entry wins
  }
}

// --- tests ---
const s = new KvStore();
s.set('a', 'on');
s.set('b', 'on');
s.set('c', 'off');
if (s.count('on') !== 2 || s.count('off') !== 1) throw new Error('counts');
s.delete('b');
if (s.get('b') !== undefined || s.count('on') !== 1) throw new Error('delete');

s.begin();
s.set('a', 'off');
s.set('a', 'maybe'); // a second write to a in the same transaction
s.set('d', 'on');
s.rollback();
if (s.get('a') !== 'on' || s.get('d') !== undefined || s.count('on') !== 1 || s.count('maybe') !== 0) {
  throw new Error('rollback');
}

s.begin();
s.set('a', 'off');
s.begin();
s.delete('c');
s.set('e', 'on');
s.commit(); // inner commit: changes join the outer transaction
if (s.get('c') !== undefined) throw new Error('committed inner change is visible');
s.rollback(); // outer rollback undoes both levels
if (s.get('a') !== 'on' || s.get('c') !== 'off' || s.get('e') !== undefined || s.count('on') !== 1 || s.count('off') !== 1) {
  throw new Error('nested rollback');
}

for (const op of ['rollback', 'commit']) {
  let threw = false;
  try {
    s[op]();
  } catch {
    threw = true;
  }
  if (!threw) throw new Error(`${op} with no transaction`);
}
s.begin();
s.set('x', '1');
s.commit();
if (s.get('x') !== '1') throw new Error('outermost commit keeps changes');
console.log('ok');
```

```python
from collections import Counter

ABSENT = object()


class NoTransaction(Exception):
    pass


class KvStore:
    def __init__(self):
        self._data = {}
        self._counts = Counter()
        self._undo = []  # stack of {key: value before this transaction, or ABSENT}

    def get(self, k):
        return self._data.get(k)

    def count(self, v):
        return self._counts[v]

    def set(self, k, v):
        self._write(k, v)

    def delete(self, k):
        self._write(k, ABSENT)

    def _write(self, k, to):
        """The one path that changes data, so counts and undo logs stay in step."""
        if self._undo:
            self._undo[-1].setdefault(k, self._data.get(k, ABSENT))  # only the first change matters
        self._apply(k, to)

    def _apply(self, k, to):
        if k in self._data:
            old = self._data[k]
            self._counts[old] -= 1
            if not self._counts[old]:
                del self._counts[old]
        if to is ABSENT:
            self._data.pop(k, None)
        else:
            self._data[k] = to
            self._counts[to] += 1

    def begin(self):
        self._undo.append({})

    def rollback(self):
        if not self._undo:
            raise NoTransaction
        for k, v in self._undo.pop().items():
            self._apply(k, v)

    def commit(self):
        if not self._undo:
            raise NoTransaction
        log = self._undo.pop()
        if self._undo:
            outer = self._undo[-1]
            for k, v in log.items():
                outer.setdefault(k, v)  # the outer, older entry wins

# --- tests ---
s = KvStore()
s.set("a", "on"); s.set("b", "on"); s.set("c", "off")
assert s.count("on") == 2 and s.count("off") == 1
s.delete("b")
assert s.get("b") is None and s.count("on") == 1

s.begin()
s.set("a", "off")
s.set("a", "maybe")  # a second write to a in the same transaction
s.set("d", "on")
s.rollback()
assert s.get("a") == "on" and s.get("d") is None
assert s.count("on") == 1 and s.count("maybe") == 0

s.begin()
s.set("a", "off")
s.begin()
s.delete("c")
s.set("e", "on")
s.commit()  # inner commit: changes join the outer transaction
assert s.get("c") is None
s.rollback()  # outer rollback undoes both levels
assert (s.get("a"), s.get("c"), s.get("e")) == ("on", "off", None)
assert s.count("on") == 1 and s.count("off") == 1

for op in (s.rollback, s.commit):
    try:
        op()
        raise AssertionError("no open transaction")
    except NoTransaction:
        pass
s.begin(); s.set("x", "1"); s.commit()
assert s.get("x") == "1"
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

class NoTransaction extends RuntimeException {}

class KvStore {
    private final Map<String, String> data = new HashMap<>();
    private final Map<String, Integer> counts = new HashMap<>();
    // stack of {key -> value before this transaction; Optional.empty() means it was absent}
    private final Deque<Map<String, Optional<String>>> undo = new ArrayDeque<>();

    String get(String k) { return data.get(k); }
    int count(String v) { return counts.getOrDefault(v, 0); }
    void set(String k, String v) { write(k, Optional.of(v)); }
    void delete(String k) { write(k, Optional.empty()); }

    /** The one path that changes data, so counts and undo logs stay in step. */
    private void write(String k, Optional<String> to) {
        Map<String, Optional<String>> log = undo.peek();
        if (log != null) log.putIfAbsent(k, Optional.ofNullable(data.get(k))); // only the first change matters
        apply(k, to);
    }

    private void apply(String k, Optional<String> to) {
        String old = data.get(k);
        if (old != null) counts.computeIfPresent(old, (v, n) -> n == 1 ? null : n - 1);
        if (to.isPresent()) {
            data.put(k, to.get());
            counts.merge(to.get(), 1, Integer::sum);
        } else {
            data.remove(k);
        }
    }

    void begin() { undo.push(new HashMap<>()); }

    void rollback() {
        if (undo.isEmpty()) throw new NoTransaction();
        undo.pop().forEach(this::apply);
    }

    void commit() {
        if (undo.isEmpty()) throw new NoTransaction();
        Map<String, Optional<String>> log = undo.pop();
        Map<String, Optional<String>> outer = undo.peek();
        if (outer != null) log.forEach(outer::putIfAbsent); // the outer, older entry wins
    }
}

// --- tests ---
class Main {
    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) {
        KvStore s = new KvStore();
        s.set("a", "on");
        s.set("b", "on");
        s.set("c", "off");
        check(s.count("on") == 2 && s.count("off") == 1, "counts");
        s.delete("b");
        check(s.get("b") == null && s.count("on") == 1, "delete");

        s.begin();
        s.set("a", "off");
        s.set("a", "maybe"); // a second write to a in the same transaction
        s.set("d", "on");
        s.rollback();
        check("on".equals(s.get("a")) && s.get("d") == null && s.count("on") == 1 && s.count("maybe") == 0, "rollback");

        s.begin();
        s.set("a", "off");
        s.begin();
        s.delete("c");
        s.set("e", "on");
        s.commit(); // inner commit: changes join the outer transaction
        check(s.get("c") == null, "committed inner change is visible");
        s.rollback(); // outer rollback undoes both levels
        check("on".equals(s.get("a")) && "off".equals(s.get("c")) && s.get("e") == null
            && s.count("on") == 1 && s.count("off") == 1, "nested rollback");

        for (Runnable op : new Runnable[] {s::rollback, s::commit}) {
            try {
                op.run();
                check(false, "no open transaction");
            } catch (NoTransaction expected) {
                // nothing to close
            }
        }
        s.begin();
        s.set("x", "1");
        s.commit();
        check("1".equals(s.get("x")), "outermost commit keeps changes");
        System.out.println("ok");
    }
}
```

## How the code works

**Recording the first change only.** Inside a transaction, the first write to a key saves the key's value from before the transaction (or "absent") in the top log. In the tests, `a` is set to "off" and then "maybe"; the log holds only "on", so rollback restores "on" directly.

**Rollback replays the log.** Each saved key goes back to its saved value, or is deleted if it was absent, through `apply`, which also fixes `counts`. Rollback bypasses `write`, so undoing doesn't record anything in the log being undone.

**Commit merges downward.** The inner transaction deleted `c` and created `e`. Its log (`c` was "off", `e` was absent) merges into the outer log, which already holds `a` was "on". The outer rollback then restores all three: `a` is "on", `c` is "off", and `e` is gone. Without the merge, the inner changes would have survived the outer rollback.

## A walk through the nested test

| Step | Data after | Undo stack (innermost last) |
|---|---|---|
| start | a=on, c=off | — |
| begin; set a=off | a=off, c=off | {a: on} |
| begin; delete c; set e=on | a=off, e=on | {a: on}, {c: off, e: absent} |
| commit | a=off, e=on | {a: on, c: off, e: absent} |
| rollback | a=on, c=off | — |

## Complexity

`get`, `set`, `delete` and `count` are O(1) on average. `begin` is O(1). `rollback` and `commit` are O(k) for the k keys changed in that transaction. Memory for transactions is O(keys changed), not O(store size).

## Extensions and follow-ups

### "Survive a restart"

Append every change to a log file and replay it on start-up (a write-ahead log), with periodic snapshots so replay stays short. A transaction's changes are written with a commit marker, and a transaction with no marker is ignored on replay.

### "Many clients at once"

The simplest correct answer is one lock around every operation, with each client's transaction stack kept per connection. Real isolation, where one client doesn't see another's uncommitted changes, needs either locks held until commit or multi-version storage; that's database internals, worth naming but not building in the interview.

### "Keys should expire"

Store an expiry time per key and check it on `get`, as in the [cache design](/learn/lld/lru-cache-design). Decide whether expiry inside a transaction can be rolled back; usually it can't.

### "Snapshot instead of undo logs?"

Copying the store at `begin` makes rollback trivial but costs O(n) per transaction. Persistent (immutable, structure-sharing) maps make snapshots cheap, at the price of slower writes.

## Questions interviewers ask

- **How do you implement rollback without copying the store?** An undo log per transaction holding each changed key's previous value.
- **Why record only the first change to a key?** Rollback must restore the value from before the transaction, not an intermediate one.
- **What happens to an inner transaction's changes on commit?** They merge into the outer transaction's log, so an outer rollback still undoes them.
- **How is `count(value)` O(1)?** A second map from value to number of keys, updated on every write.
- **How would you make it durable?** A write-ahead log plus periodic snapshots.

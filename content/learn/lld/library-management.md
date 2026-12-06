---
title: Design a library management system
summary: >-
  Lend books without losing track of copies: titles versus physical
  copies, members with a loan limit, due dates and late fines, borrowing
  the last copy safely under concurrency, working code in four languages
  and the follow-ups interviewers ask.
status: published
updated: '2026-12-07'
level: beginner
---
## The problem

This is the prompt from [How an LLD interview runs](/learn/lld/how-an-lld-interview-runs): "Design a library system." A city library lends books from several desks. Its old system tracked **titles** with a count of copies, so when a damaged copy of a popular book was thrown away, nobody knew which member had last borrowed it. It also let two desks lend the last copy of a book at the same moment, so one member walked away with a loan for a book that was still on the other desk.

## Requirements

### What it must do

1. The library holds **copies** of **books**; a book (one ISBN) can have many copies, each with its own id.
2. A member borrows a book by ISBN and gets any free copy.
3. A member may have at most **5** loans at once.
4. A loan is due after **14 days**. Returning late costs **₹10 per day** late.
5. Several desks lend at the same time; the last copy can't be lent twice.

### What it must be good at

- **O(1)** borrow and return, however many copies there are.
- **Testable:** dates are passed in as day numbers.

### Out of scope

Search, reservations, renewals and paying fines (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Book` | ISBN, title | — |
| `Copy` | copy id, ISBN | is free or on loan |
| `Member` | id, current loans | knows if it's at the limit |
| `Loan` | copy, member, due day | works out the fine on return |
| `Library` | books, free copies per ISBN, loans by copy id, members, a lock | `borrow`, `return_copy` |

## Class diagram

```text
Library ──has many──▶ Book ──has many──▶ Copy
   │                                       ▲
   ├──has many──▶ Member ──has many──▶ Loan ┘ (one copy, one member, a due day)
   ├── free: ISBN → list of free copy ids
   └── loans: copy id → Loan
```

### Two lookups that make it fast

- **Free copies by ISBN:** a list per ISBN. Borrowing takes one off the end; returning puts one back. Both are O(1), the same trick as the [parking lot](/learn/lld/parking-lot)'s free-spot trays.
- **Loans by copy id:** a return scans a copy's barcode, so the loan is found in a hash map in O(1).

### Where the rules live

The loan limit is checked against the member's loans. The fine is worked out by the `Loan`, which knows its due day. `Library` coordinates and holds the lock, but doesn't do the arithmetic itself: that's what keeps it from becoming the god class the intro lesson warned about.

## Design patterns used, and why

- **Information expert:** each rule lives with the data it needs (`Loan.fine`, `Member.at_limit`).
- **One lock around check-and-change:** "is there a free copy?" and "take it" happen as one step.

## The code

The tests borrow and return, check the loan limit, a book with no free copies, a late return's fine, an unknown copy, and 50 desks racing for the last copy.


```go
package main

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
)

const (
	maxLoans      = 5
	loanDays      = 14
	finePerDayPai = 1000 // ₹10 in paise
)

var (
	ErrNoMember  = errors.New("no such member")
	ErrLimit     = errors.New("loan limit reached")
	ErrNoCopy    = errors.New("no copy available")
	ErrNotOnLoan = errors.New("copy is not on loan")
)

type Loan struct {
	CopyID, Member string
	Due            int
}

// Fine is ₹10 for every day after the due day.
func (l Loan) Fine(returnDay int) int { return max(0, returnDay-l.Due) * finePerDayPai }

type Member struct{ loans map[string]bool }

func (m *Member) atLimit() bool { return len(m.loans) >= maxLoans }

type Library struct {
	mu      sync.Mutex
	free    map[string][]string // ISBN -> free copy ids
	isbnOf  map[string]string   // copy id -> ISBN
	loans   map[string]Loan     // copy id -> loan
	members map[string]*Member
}

func NewLibrary() *Library {
	return &Library{free: map[string][]string{}, isbnOf: map[string]string{},
		loans: map[string]Loan{}, members: map[string]*Member{}}
}

func (l *Library) AddCopy(isbn, copyID string) {
	l.free[isbn] = append(l.free[isbn], copyID)
	l.isbnOf[copyID] = isbn
}

func (l *Library) AddMember(id string) { l.members[id] = &Member{map[string]bool{}} }

func (l *Library) Borrow(memberID, isbn string, today int) (Loan, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	m, ok := l.members[memberID]
	switch {
	case !ok:
		return Loan{}, ErrNoMember
	case m.atLimit():
		return Loan{}, ErrLimit
	case len(l.free[isbn]) == 0:
		return Loan{}, ErrNoCopy
	}
	copies := l.free[isbn]
	copyID := copies[len(copies)-1]
	l.free[isbn] = copies[:len(copies)-1]
	loan := Loan{copyID, memberID, today + loanDays}
	l.loans[copyID] = loan
	m.loans[copyID] = true
	return loan, nil
}

// Return takes back a copy and returns the fine in paise.
func (l *Library) Return(copyID string, today int) (int, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	loan, ok := l.loans[copyID]
	if !ok {
		return 0, ErrNotOnLoan
	}
	delete(l.loans, copyID)
	delete(l.members[loan.Member].loans, copyID)
	isbn := l.isbnOf[copyID]
	l.free[isbn] = append(l.free[isbn], copyID)
	return loan.Fine(today), nil
}

// --- tests ---
func main() {
	lib := NewLibrary()
	lib.AddMember("asha")
	lib.AddMember("ravi")
	lib.AddCopy("978-0", "c1")
	for i := range 6 {
		lib.AddCopy("978-1", fmt.Sprint("d", i))
	}

	loan, err := lib.Borrow("asha", "978-0", 1)
	if err != nil || loan.Due != 15 {
		panic(fmt.Sprint(loan, err))
	}
	if _, err := lib.Borrow("ravi", "978-0", 1); !errors.Is(err, ErrNoCopy) {
		panic("only one copy")
	}
	for range 4 {
		lib.Borrow("asha", "978-1", 1)
	}
	if _, err := lib.Borrow("asha", "978-1", 1); !errors.Is(err, ErrLimit) {
		panic("five loans at most")
	}
	if fine, err := lib.Return("c1", 18); err != nil || fine != 3000 {
		panic(fmt.Sprint("3 days late: ", fine, err))
	}
	if _, err := lib.Return("c1", 18); !errors.Is(err, ErrNotOnLoan) {
		panic("returned twice")
	}
	if l, err := lib.Borrow("ravi", "978-0", 18); err != nil || l.CopyID != "c1" {
		panic("the returned copy can be borrowed again")
	}
	if fine, _ := lib.Return("c1", 20); fine != 0 {
		panic("on time: no fine")
	}

	race := NewLibrary()
	race.AddCopy("978-9", "last")
	var wins atomic.Int32
	var wg sync.WaitGroup
	for i := range 50 {
		id := fmt.Sprint("m", i)
		race.AddMember(id)
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := race.Borrow(id, "978-9", 1); err == nil {
				wins.Add(1)
			}
		}()
	}
	wg.Wait()
	if wins.Load() != 1 {
		panic(fmt.Sprint("winners: ", wins.Load()))
	}
	fmt.Println("ok")
}
```

```javascript
const MAX_LOANS = 5;
const LOAN_DAYS = 14;
const FINE_PER_DAY = 1000; // ₹10 in paise

class Loan {
  constructor(copyId, member, due) {
    Object.assign(this, { copyId, member, due });
  }
  // ₹10 for every day after the due day.
  fine(returnDay) {
    return Math.max(0, returnDay - this.due) * FINE_PER_DAY;
  }
}

class Member {
  loans = new Set();
  get atLimit() {
    return this.loans.size >= MAX_LOANS;
  }
}

// borrow() and returnCopy() never await, so two desks' calls can't interleave.
class Library {
  #free = new Map(); // ISBN -> free copy ids
  #isbnOf = new Map(); // copy id -> ISBN
  #loans = new Map(); // copy id -> Loan
  #members = new Map();

  addCopy(isbn, copyId) {
    if (!this.#free.has(isbn)) this.#free.set(isbn, []);
    this.#free.get(isbn).push(copyId);
    this.#isbnOf.set(copyId, isbn);
  }

  addMember(id) {
    this.#members.set(id, new Member());
  }

  borrow(memberId, isbn, today) {
    const m = this.#members.get(memberId);
    if (!m) throw new Error('no such member');
    if (m.atLimit) throw new Error('loan limit reached');
    const copies = this.#free.get(isbn) ?? [];
    if (copies.length === 0) throw new Error('no copy available');
    const loan = new Loan(copies.pop(), memberId, today + LOAN_DAYS);
    this.#loans.set(loan.copyId, loan);
    m.loans.add(loan.copyId);
    return loan;
  }

  // Takes back a copy and returns the fine in paise.
  returnCopy(copyId, today) {
    const loan = this.#loans.get(copyId);
    if (!loan) throw new Error('copy is not on loan');
    this.#loans.delete(copyId);
    this.#members.get(loan.member).loans.delete(copyId);
    this.#free.get(this.#isbnOf.get(copyId)).push(copyId);
    return loan.fine(today);
  }
}

// --- tests ---
const error = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.message;
  }
  return null;
};
const lib = new Library();
lib.addMember('asha');
lib.addMember('ravi');
lib.addCopy('978-0', 'c1');
for (let i = 0; i < 6; i++) lib.addCopy('978-1', `d${i}`);

if (lib.borrow('asha', '978-0', 1).due !== 15) throw new Error('due in 14 days');
if (error(() => lib.borrow('ravi', '978-0', 1)) !== 'no copy available') throw new Error('only one copy');
for (let i = 0; i < 4; i++) lib.borrow('asha', '978-1', 1);
if (error(() => lib.borrow('asha', '978-1', 1)) !== 'loan limit reached') throw new Error('five loans at most');
if (lib.returnCopy('c1', 18) !== 3000) throw new Error('3 days late');
if (error(() => lib.returnCopy('c1', 18)) !== 'copy is not on loan') throw new Error('returned twice');
if (lib.borrow('ravi', '978-0', 18).copyId !== 'c1') throw new Error('borrow the returned copy');
if (lib.returnCopy('c1', 20) !== 0) throw new Error('on time: no fine');

const race = new Library();
race.addCopy('978-9', 'last');
const results = await Promise.allSettled(
  Array.from({ length: 50 }, async (_, i) => {
    race.addMember(`m${i}`);
    return race.borrow(`m${i}`, '978-9', 1);
  }),
);
if (results.filter((r) => r.status === 'fulfilled').length !== 1) throw new Error('one winner');
console.log('ok');
```

```python
import threading
from dataclasses import dataclass, field

MAX_LOANS = 5
LOAN_DAYS = 14
FINE_PER_DAY = 1000  # ₹10 in paise


class LibraryError(Exception):
    pass


@dataclass(frozen=True)
class Loan:
    copy_id: str
    member: str
    due: int

    def fine(self, return_day):
        """₹10 for every day after the due day."""
        return max(0, return_day - self.due) * FINE_PER_DAY


@dataclass
class Member:
    loans: set = field(default_factory=set)

    def at_limit(self):
        return len(self.loans) >= MAX_LOANS


class Library:
    def __init__(self):
        self._free = {}      # ISBN -> free copy ids
        self._isbn_of = {}   # copy id -> ISBN
        self._loans = {}     # copy id -> Loan
        self._members = {}
        self._lock = threading.Lock()

    def add_copy(self, isbn, copy_id):
        self._free.setdefault(isbn, []).append(copy_id)
        self._isbn_of[copy_id] = isbn

    def add_member(self, member_id):
        self._members[member_id] = Member()

    def borrow(self, member_id, isbn, today):
        with self._lock:
            m = self._members.get(member_id)
            if m is None:
                raise LibraryError("no such member")
            if m.at_limit():
                raise LibraryError("loan limit reached")
            if not self._free.get(isbn):
                raise LibraryError("no copy available")
            loan = Loan(self._free[isbn].pop(), member_id, today + LOAN_DAYS)
            self._loans[loan.copy_id] = loan
            m.loans.add(loan.copy_id)
            return loan

    def return_copy(self, copy_id, today):
        """Takes back a copy and returns the fine in paise."""
        with self._lock:
            loan = self._loans.pop(copy_id, None)
            if loan is None:
                raise LibraryError("copy is not on loan")
            self._members[loan.member].loans.discard(copy_id)
            self._free[self._isbn_of[copy_id]].append(copy_id)
            return loan.fine(today)

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

def error(fn):
    try:
        fn()
    except LibraryError as e:
        return str(e)

lib = Library()
lib.add_member("asha"); lib.add_member("ravi")
lib.add_copy("978-0", "c1")
for i in range(6):
    lib.add_copy("978-1", f"d{i}")

assert lib.borrow("asha", "978-0", 1).due == 15
assert error(lambda: lib.borrow("ravi", "978-0", 1)) == "no copy available"
for _ in range(4):
    lib.borrow("asha", "978-1", 1)
assert error(lambda: lib.borrow("asha", "978-1", 1)) == "loan limit reached"
assert lib.return_copy("c1", 18) == 3000  # 3 days late
assert error(lambda: lib.return_copy("c1", 18)) == "copy is not on loan"
assert lib.borrow("ravi", "978-0", 18).copy_id == "c1"
assert lib.return_copy("c1", 20) == 0

race = Library()
race.add_copy("978-9", "last")
for i in range(50):
    race.add_member(f"m{i}")
barrier = threading.Barrier(50)

def attempt(i):
    barrier.wait()
    return error(lambda: race.borrow(f"m{i}", "978-9", 1)) is None

with ThreadPoolExecutor(50) as ex:
    assert sum(ex.map(attempt, range(50))) == 1
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

class LibraryError extends RuntimeException {
    LibraryError(String msg) { super(msg); }
}

record Loan(String copyId, String member, int due) {
    static final int FINE_PER_DAY = 1000; // ₹10 in paise

    /** ₹10 for every day after the due day. */
    int fine(int returnDay) { return Math.max(0, returnDay - due) * FINE_PER_DAY; }
}

class Member {
    static final int MAX_LOANS = 5;
    final Set<String> loans = new HashSet<>();
    boolean atLimit() { return loans.size() >= MAX_LOANS; }
}

class Library {
    static final int LOAN_DAYS = 14;
    private final Map<String, Deque<String>> free = new HashMap<>(); // ISBN -> free copy ids
    private final Map<String, String> isbnOf = new HashMap<>();      // copy id -> ISBN
    private final Map<String, Loan> loans = new HashMap<>();         // copy id -> loan
    private final Map<String, Member> members = new HashMap<>();

    synchronized void addCopy(String isbn, String copyId) {
        free.computeIfAbsent(isbn, k -> new ArrayDeque<>()).push(copyId);
        isbnOf.put(copyId, isbn);
    }

    synchronized void addMember(String id) { members.put(id, new Member()); }

    synchronized Loan borrow(String memberId, String isbn, int today) {
        Member m = members.get(memberId);
        if (m == null) throw new LibraryError("no such member");
        if (m.atLimit()) throw new LibraryError("loan limit reached");
        Deque<String> copies = free.get(isbn);
        if (copies == null || copies.isEmpty()) throw new LibraryError("no copy available");
        Loan loan = new Loan(copies.pop(), memberId, today + LOAN_DAYS);
        loans.put(loan.copyId(), loan);
        m.loans.add(loan.copyId());
        return loan;
    }

    /** Takes back a copy and returns the fine in paise. */
    synchronized int returnCopy(String copyId, int today) {
        Loan loan = loans.remove(copyId);
        if (loan == null) throw new LibraryError("copy is not on loan");
        members.get(loan.member()).loans.remove(copyId);
        free.get(isbnOf.get(copyId)).push(copyId);
        return loan.fine(today);
    }
}

// --- tests ---
class Main {
    static String error(Runnable r) {
        try {
            r.run();
            return null;
        } catch (LibraryError e) {
            return e.getMessage();
        }
    }

    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) throws Exception {
        Library lib = new Library();
        lib.addMember("asha");
        lib.addMember("ravi");
        lib.addCopy("978-0", "c1");
        for (int i = 0; i < 6; i++) lib.addCopy("978-1", "d" + i);

        check(lib.borrow("asha", "978-0", 1).due() == 15, "due in 14 days");
        check("no copy available".equals(error(() -> lib.borrow("ravi", "978-0", 1))), "only one copy");
        for (int i = 0; i < 4; i++) lib.borrow("asha", "978-1", 1);
        check("loan limit reached".equals(error(() -> lib.borrow("asha", "978-1", 1))), "five loans at most");
        check(lib.returnCopy("c1", 18) == 3000, "3 days late");
        check("copy is not on loan".equals(error(() -> lib.returnCopy("c1", 18))), "returned twice");
        check(lib.borrow("ravi", "978-0", 18).copyId().equals("c1"), "borrow the returned copy");
        check(lib.returnCopy("c1", 20) == 0, "on time: no fine");

        Library race = new Library();
        race.addCopy("978-9", "last");
        AtomicInteger wins = new AtomicInteger();
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 50; i++) {
            String id = "m" + i;
            race.addMember(id);
            threads.add(Thread.ofVirtual().start(() -> {
                if (error(() -> race.borrow(id, "978-9", 1)) == null) wins.incrementAndGet();
            }));
        }
        for (Thread t : threads) t.join();
        check(wins.get() == 1, "winners: " + wins.get());
        System.out.println("ok");
    }
}
```

## How the code works

**Copies, not counts.** Every physical copy has an id, and the library keeps a list of free copy ids per ISBN. Borrowing pops one off; returning pushes it back. Because the loan records the exact copy, a damaged copy can be traced to its last borrower, which the old count-based system couldn't do.

**Checks, then changes, under one lock.** `borrow` checks the member exists, isn't at the limit, and that a free copy exists, and only then takes the copy and records the loan, all while holding the library's lock (`synchronized` in Java; JavaScript needs none because nothing awaits). In the race test, 50 desks try to lend the only copy at once and exactly one succeeds.

**Fines come from the loan.** A loan made on day 1 is due on day 15. Returned on day 18, it's 3 days late: ₹30, or 3,000 paise. Returned on or before the due day, the fine is zero. Returning a copy that isn't on loan is an error, which catches a barcode scanned twice.

## A walk through the tests

| Day | Action | Result |
|---|---|---|
| 1 | Asha borrows ISBN 978-0 | copy c1, due day 15 |
| 1 | Ravi borrows 978-0 | refused: no copy available |
| 1 | Asha borrows four copies of 978-1 | she now has 5 loans |
| 1 | Asha borrows a sixth | refused: loan limit reached |
| 18 | c1 returned | fine ₹30 |
| 18 | c1 returned again | refused: copy is not on loan |
| 18 | Ravi borrows 978-0 | copy c1, due day 32 |
| 20 | c1 returned | no fine |

## Complexity

`borrow` and `return_copy` are O(1): hash-map lookups and a push or pop at the end of a list. Memory is O(copies + loans + members).

## Extensions and follow-ups

### "Members can reserve a book that's out"

Keep a queue of member ids per ISBN. On return, if the queue isn't empty, the copy isn't put back on the free list; it's held for the first member in the queue for a few days. Borrowing must then refuse held copies to everyone else. Only `return_copy` and `borrow` change.

### "Students pay half the fine"

Make the fine rule a [strategy](/learn/lld/strategy-pattern) chosen per member type, and have `Loan.fine` ask it. The rest of the design stays the same.

### "Block members who owe more than ₹100"

Keep a running fine balance on `Member` and add one more check in `borrow`. Paying a fine is a method on the member.

### "One lock for the whole library is slow"

Lock per ISBN instead: borrowing two different books never conflicts. The member's loan count is then shared state across ISBNs, so it needs its own lock or an atomic counter, taken in a fixed order to avoid deadlock. See [thread-safe designs](/learn/lld/thread-safe-designs).

## Questions interviewers ask

- **Why separate `Book` and `Copy`?** A title has many physical copies, and loans, damage and location belong to a specific copy.
- **How do you find a free copy in O(1)?** Keep a list of free copy ids per ISBN; pop to borrow, push to return.
- **Where does the fine calculation belong?** On the loan, which knows its due day; pass the return day in.
- **How do you stop two desks lending the last copy?** Check and take the copy inside one lock or one database transaction.
- **How would you add reservations?** A queue per ISBN; a returned copy goes to the first person waiting instead of the free list.

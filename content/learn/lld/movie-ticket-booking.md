---
title: Design a movie ticket booking system
summary: >-
  Book cinema seats without selling the same seat twice: requirements,
  shows and seats, temporary holds that expire while the customer pays,
  all-or-nothing seat selection under concurrency, working code in four
  languages and the follow-ups interviewers ask.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

On release night, two friends in different cities both picked seats F7 and F8 for the 9 pm show and both paid. The app had checked "are these seats free?" for each of them, seen yes both times, and then booked both. One of them arrived to find someone in their seat.

The other complaint was the opposite: customers who picked seats and then abandoned the payment page kept those seats locked for the rest of the day, so the show looked sold out when half the hall was empty.

A booking system has to do two things at once: **never give one seat to two people**, and **never keep a seat for someone who has walked away**.

## Requirements

### What it must do

1. A customer picks one or more seats for a show and gets a **hold** on them.
2. A hold is **all or nothing**: if any chosen seat is taken, none are held.
3. A hold lasts **5 minutes**. Confirming within that time (after payment) turns it into a booking; after it, the seats are free again.
4. Two customers holding the same seat at the same moment: exactly one succeeds.
5. A customer can see which seats are free right now.

### What it must be good at

- **Correct under concurrency:** thousands of people try for the same seats when bookings open.
- **Testable expiry:** time is passed in.

### Out of scope

Payments themselves, pricing tiers, the listings of cinemas and films, and sharing state across servers (covered under extensions).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Show` | film, hall, start time, every seat's status, a lock | `hold`, `confirm`, `free_seats` |
| `Seat` status | free, held (by which hold, until when), or booked | — |
| `Hold` | id, user, seats, expiry time | becomes a booking on `confirm` |
| `Booking` | id, user, seats | the final record |

Cinemas, halls and films are plain data around this core; the hard part of the problem is the seats of **one show**, so the lock and the rules live in `Show`.

## Class diagram

```text
Cinema ──has many──▶ Hall ──has many──▶ Show (film, start, lock)
                                          │
                                          ├── seats: F7 → free | held(hold, until) | booked(booking)
                                          └──has many──▶ Hold ──confirm──▶ Booking
```

### Why the lock is per show

Every rule is about seats of the same show, so one lock per show is enough: two customers booking different shows never wait for each other, and inside a show, "check that every chosen seat is free, then mark them all held" happens as one step.

### How holds expire

A held seat stores its hold's expiry time. Expiry is checked **whenever a seat is looked at**: a hold whose time has passed counts as free. There's no timer to cancel and nothing to clean up for the rules to be correct; a periodic sweep is only needed to free memory.

## Design patterns used, and why

- **Check-then-act under one lock:** all of a hold's checks and changes happen inside the show's lock, which is what fixes the double booking.
- **Injected clock:** `now` is passed in, so tests can move time forward 5 minutes instantly.
- A **state machine** per seat (free → held → booked, or held → free on expiry), small enough that a status value is clearer than [state classes](/learn/lld/state-pattern).

## The code

The tests hold and confirm seats, show that an overlapping hold fails without holding anything, let a hold expire and another customer take the seats, refuse to confirm an expired hold, and race 200 threads for the same two seats.


```go
package main

import (
	"errors"
	"fmt"
	"slices"
	"sync"
	"sync/atomic"
)

const holdMs = 5 * 60 * 1000

var (
	ErrTaken   = errors.New("seat not available")
	ErrNoSeat  = errors.New("no such seat")
	ErrExpired = errors.New("hold expired or unknown")
)

type seat struct {
	holdID  int   // 0 when not held
	until   int64 // hold expiry
	booking int   // 0 when not booked
}

type Hold struct {
	ID    int
	User  string
	Seats []string
	Until int64
}

type Show struct {
	mu     sync.Mutex
	seats  map[string]*seat
	holds  map[int]Hold
	nextID int
}

func NewShow(seatIDs []string) *Show {
	s := &Show{seats: map[string]*seat{}, holds: map[int]Hold{}}
	for _, id := range seatIDs {
		s.seats[id] = &seat{}
	}
	return s
}

func (st *seat) free(now int64) bool {
	return st.booking == 0 && (st.holdID == 0 || now >= st.until)
}

// Hold reserves every seat or none.
func (s *Show) Hold(user string, ids []string, now int64) (Hold, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, id := range ids { // check them all first...
		st, ok := s.seats[id]
		if !ok {
			return Hold{}, ErrNoSeat
		}
		if !st.free(now) {
			return Hold{}, fmt.Errorf("%w: %s", ErrTaken, id)
		}
	}
	s.nextID++ // ...then change them all
	h := Hold{s.nextID, user, slices.Clone(ids), now + holdMs}
	for _, id := range ids {
		s.seats[id].holdID, s.seats[id].until = h.ID, h.Until
	}
	s.holds[h.ID] = h
	return h, nil
}

// Confirm turns a live hold into a booking, after payment.
func (s *Show) Confirm(holdID int, now int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	h, ok := s.holds[holdID]
	delete(s.holds, holdID)
	if !ok || now >= h.Until {
		return ErrExpired
	}
	for _, id := range h.Seats {
		s.seats[id].booking = holdID
	}
	return nil
}

func (s *Show) FreeSeats(now int64) []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []string
	for id, st := range s.seats {
		if st.free(now) {
			out = append(out, id)
		}
	}
	slices.Sort(out)
	return out
}

// --- tests ---
func main() {
	show := NewShow([]string{"F6", "F7", "F8", "F9"})
	h, err := show.Hold("asha", []string{"F7", "F8"}, 0)
	if err != nil {
		panic(err)
	}
	if _, err := show.Hold("ravi", []string{"F8", "F9"}, 1000); !errors.Is(err, ErrTaken) {
		panic("F8 is held")
	}
	if !slices.Equal(show.FreeSeats(1000), []string{"F6", "F9"}) {
		panic("all or nothing: F9 must still be free")
	}
	if show.Confirm(h.ID, 60_000) != nil {
		panic("confirm within 5 minutes")
	}
	if _, err := show.Hold("ravi", []string{"F7"}, 10*holdMs); !errors.Is(err, ErrTaken) {
		panic("booked seats never free up")
	}

	late, _ := show.Hold("meera", []string{"F9"}, 0)
	if !slices.Equal(show.FreeSeats(holdMs), []string{"F6", "F9"}) {
		panic("hold expired at 5 minutes")
	}
	if _, err := show.Hold("ravi", []string{"F9"}, holdMs); err != nil {
		panic("the expired seat can be taken")
	}
	if !errors.Is(show.Confirm(late.ID, holdMs), ErrExpired) {
		panic("an expired hold can't be confirmed")
	}

	race := NewShow([]string{"A1", "A2"})
	var wins atomic.Int32
	var wg sync.WaitGroup
	for i := range 200 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := race.Hold(fmt.Sprint("user", i), []string{"A1", "A2"}, 0); err == nil {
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
const HOLD_MS = 5 * 60 * 1000;

class Show {
  #seats = new Map(); // id -> { holdId, until, booking }
  #holds = new Map();
  #nextId = 0;

  constructor(seatIds) {
    for (const id of seatIds) this.#seats.set(id, { holdId: 0, until: 0, booking: 0 });
  }

  #isFree(s, now) {
    return s.booking === 0 && (s.holdId === 0 || now >= s.until);
  }

  // Reserves every seat or none. No await inside, so nothing can run in between.
  hold(user, ids, now) {
    for (const id of ids) {
      const s = this.#seats.get(id);
      if (!s) throw new Error('no such seat');
      if (!this.#isFree(s, now)) throw new Error(`seat not available: ${id}`);
    }
    const h = { id: ++this.#nextId, user, seats: [...ids], until: now + HOLD_MS };
    for (const id of ids) Object.assign(this.#seats.get(id), { holdId: h.id, until: h.until });
    this.#holds.set(h.id, h);
    return h;
  }

  confirm(holdId, now) {
    const h = this.#holds.get(holdId);
    this.#holds.delete(holdId);
    if (!h || now >= h.until) throw new Error('hold expired or unknown');
    for (const id of h.seats) this.#seats.get(id).booking = holdId;
  }

  freeSeats(now) {
    return [...this.#seats].filter(([, s]) => this.#isFree(s, now)).map(([id]) => id).sort();
  }
}

// --- tests ---
const fails = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};
const show = new Show(['F6', 'F7', 'F8', 'F9']);
const h = show.hold('asha', ['F7', 'F8'], 0);
if (!fails(() => show.hold('ravi', ['F8', 'F9'], 1000))) throw new Error('F8 is held');
if (show.freeSeats(1000).join() !== 'F6,F9') throw new Error('all or nothing');
show.confirm(h.id, 60_000);
if (!fails(() => show.hold('ravi', ['F7'], 10 * HOLD_MS))) throw new Error('booked seats never free up');

const late = show.hold('meera', ['F9'], 0);
if (show.freeSeats(HOLD_MS).join() !== 'F6,F9') throw new Error('hold expired at 5 minutes');
show.hold('ravi', ['F9'], HOLD_MS);
if (!fails(() => show.confirm(late.id, HOLD_MS))) throw new Error('an expired hold');

const race = new Show(['A1', 'A2']);
const results = await Promise.allSettled(
  Array.from({ length: 200 }, async (_, i) => race.hold(`user${i}`, ['A1', 'A2'], 0)),
);
if (results.filter((r) => r.status === 'fulfilled').length !== 1) throw new Error('one winner');
console.log('ok');
```

```python
import itertools
import threading
from dataclasses import dataclass

HOLD_MS = 5 * 60 * 1000


class SeatTaken(Exception):
    pass


class HoldExpired(Exception):
    pass


@dataclass
class Seat:
    hold_id: int = 0
    until: int = 0
    booking: int = 0

    def is_free(self, now):
        return self.booking == 0 and (self.hold_id == 0 or now >= self.until)


@dataclass
class Hold:
    id: int
    user: str
    seats: tuple
    until: int


class Show:
    def __init__(self, seat_ids):
        self._seats = {sid: Seat() for sid in seat_ids}
        self._holds = {}
        self._ids = itertools.count(1)
        self._lock = threading.Lock()

    def hold(self, user, ids, now):
        """Reserves every seat or none."""
        with self._lock:
            for sid in ids:  # check them all first...
                if sid not in self._seats:
                    raise KeyError(sid)
                if not self._seats[sid].is_free(now):
                    raise SeatTaken(sid)
            h = Hold(next(self._ids), user, tuple(ids), now + HOLD_MS)
            for sid in ids:  # ...then change them all
                self._seats[sid].hold_id, self._seats[sid].until = h.id, h.until
            self._holds[h.id] = h
            return h

    def confirm(self, hold_id, now):
        with self._lock:
            h = self._holds.pop(hold_id, None)
            if h is None or now >= h.until:
                raise HoldExpired(hold_id)
            for sid in h.seats:
                self._seats[sid].booking = hold_id

    def free_seats(self, now):
        with self._lock:
            return sorted(sid for sid, s in self._seats.items() if s.is_free(now))

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

def fails(fn, err):
    try:
        fn()
        return False
    except err:
        return True

show = Show(["F6", "F7", "F8", "F9"])
h = show.hold("asha", ["F7", "F8"], 0)
assert fails(lambda: show.hold("ravi", ["F8", "F9"], 1000), SeatTaken)
assert show.free_seats(1000) == ["F6", "F9"], "all or nothing"
show.confirm(h.id, 60_000)
assert fails(lambda: show.hold("ravi", ["F7"], 10 * HOLD_MS), SeatTaken)

late = show.hold("meera", ["F9"], 0)
assert show.free_seats(HOLD_MS) == ["F6", "F9"]
show.hold("ravi", ["F9"], HOLD_MS)
assert fails(lambda: show.confirm(late.id, HOLD_MS), HoldExpired)

race = Show(["A1", "A2"])
barrier = threading.Barrier(50)

def attempt(i):
    barrier.wait()
    try:
        race.hold(f"user{i}", ["A1", "A2"], 0)
        return 1
    except SeatTaken:
        return 0

with ThreadPoolExecutor(50) as ex:
    assert sum(ex.map(attempt, range(50))) == 1
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicInteger;

class SeatTaken extends RuntimeException {
    SeatTaken(String seat) { super("seat not available: " + seat); }
}

class HoldExpired extends RuntimeException {}

record Hold(int id, String user, List<String> seats, long until) {}

class Show {
    static final long HOLD_MS = 5 * 60 * 1000;

    private static final class Seat {
        int holdId, booking;
        long until;
        boolean isFree(long now) { return booking == 0 && (holdId == 0 || now >= until); }
    }

    private final Map<String, Seat> seats = new TreeMap<>();
    private final Map<Integer, Hold> holds = new HashMap<>();
    private int nextId;

    Show(List<String> seatIds) { for (String id : seatIds) seats.put(id, new Seat()); }

    /** Reserves every seat or none. */
    synchronized Hold hold(String user, List<String> ids, long now) {
        for (String id : ids) { // check them all first...
            Seat s = seats.get(id);
            if (s == null) throw new IllegalArgumentException("no such seat " + id);
            if (!s.isFree(now)) throw new SeatTaken(id);
        }
        Hold h = new Hold(++nextId, user, List.copyOf(ids), now + HOLD_MS);
        for (String id : ids) { // ...then change them all
            seats.get(id).holdId = h.id();
            seats.get(id).until = h.until();
        }
        holds.put(h.id(), h);
        return h;
    }

    synchronized void confirm(int holdId, long now) {
        Hold h = holds.remove(holdId);
        if (h == null || now >= h.until()) throw new HoldExpired();
        for (String id : h.seats()) seats.get(id).booking = holdId;
    }

    synchronized List<String> freeSeats(long now) {
        List<String> out = new ArrayList<>();
        seats.forEach((id, s) -> { if (s.isFree(now)) out.add(id); });
        return out;
    }
}

// --- tests ---
class Main {
    static boolean fails(Runnable r, Class<? extends RuntimeException> err) {
        try {
            r.run();
            return false;
        } catch (RuntimeException e) {
            return err.isInstance(e);
        }
    }

    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) throws Exception {
        long holdMs = Show.HOLD_MS;
        Show show = new Show(List.of("F6", "F7", "F8", "F9"));
        Hold h = show.hold("asha", List.of("F7", "F8"), 0);
        check(fails(() -> show.hold("ravi", List.of("F8", "F9"), 1000), SeatTaken.class), "F8 is held");
        check(show.freeSeats(1000).equals(List.of("F6", "F9")), "all or nothing");
        show.confirm(h.id(), 60_000);
        check(fails(() -> show.hold("ravi", List.of("F7"), 10 * holdMs), SeatTaken.class), "booked stays booked");

        Hold late = show.hold("meera", List.of("F9"), 0);
        check(show.freeSeats(holdMs).equals(List.of("F6", "F9")), "hold expired at 5 minutes");
        show.hold("ravi", List.of("F9"), holdMs);
        check(fails(() -> show.confirm(late.id(), holdMs), HoldExpired.class), "an expired hold");

        Show race = new Show(List.of("A1", "A2"));
        AtomicInteger wins = new AtomicInteger();
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 200; i++) {
            String user = "user" + i;
            threads.add(Thread.ofVirtual().start(() -> {
                try {
                    race.hold(user, List.of("A1", "A2"), 0);
                    wins.incrementAndGet();
                } catch (SeatTaken expected) {
                    // someone else got there first
                }
            }));
        }
        for (Thread t : threads) t.join();
        check(wins.get() == 1, "winners: " + wins.get());
        System.out.println("ok");
    }
}
```

## How the code works

**All or nothing.** `hold` makes two passes over the chosen seats: the first only **checks**, the second only **changes**. If any seat fails the check, the method returns before the second pass, so nothing was changed. In the tests, Ravi asks for F8 and F9 while Asha holds F8; the hold fails and F9 is still free.

**One step under one lock.** Both passes happen while holding the show's lock (`synchronized` in Java). Without it, two threads could both finish the first pass, both see the seats free, and both hold them, which was the original double booking. JavaScript gets the same guarantee because `hold` never awaits. The race test sends 200 simultaneous requests for A1 and A2 and checks that exactly one wins.

**Expiry without a timer.** A seat is free if it isn't booked and either isn't held or its hold's time has passed. Meera's hold on F9, made at time 0, stops counting at exactly 5 minutes, so Ravi can take F9 then, and Meera's late `confirm` is refused. `confirm` removes the hold whether it succeeds or not, so a hold can be used only once.

## A walk through the tests

| Time | Action | Result | Free seats after |
|---|---|---|---|
| 0:00 | Asha holds F7, F8 | hold 1, until 5:00 | F6, F9 |
| 0:01 | Ravi holds F8, F9 | refused: F8 taken | F6, F9 |
| 1:00 | Asha confirms hold 1 | booked | F6, F9 |
| 0:00 | Meera holds F9 (same show, a second scenario) | hold 2, until 5:00 | F6 |
| 5:00 | (Meera's hold has expired) | — | F6, F9 |
| 5:00 | Ravi holds F9 | hold 3 | F6 |
| 5:00 | Meera confirms hold 2 | refused: expired | F6 |

## Complexity

`hold` and `confirm` are O(k) for k seats chosen, a handful at most. `free_seats` is O(n) for n seats in the hall, a few hundred. The lock is held only for those few steps, so even a popular show handles many requests per second in one process.

## Extensions and follow-ups

### "Thousands of servers, one show"

Seat state moves to a database. The all-or-nothing hold becomes one transaction: `UPDATE seats SET hold_id = ?, until = ? WHERE show_id = ? AND seat IN (...) AND booking IS NULL AND (hold_id IS NULL OR until <= now)`, then check that the number of rows changed equals the number of seats asked for; if not, roll back. The database's row locks do what the show's lock does here. Redis `SET seat:F7 hold NX PX 300000` per seat is another common answer, with care to release the seats already taken if a later one fails.

### "Payment succeeded just after the hold expired"

Refuse the confirm and refund automatically, or give the hold a short grace period after which payment is no longer accepted. Never book a seat that someone else may now hold.

### "Free up memory for expired holds"

A periodic sweep removes holds past their time and clears their seats. Correctness doesn't depend on it, because expired holds already count as free.

### "Don't leave single empty seats"

That's a rule in `hold`'s check pass: refuse a selection that would leave one free seat isolated between taken ones. Adding it touches one method.

## Questions interviewers ask

- **How do you stop two people booking the same seat?** Check and mark all chosen seats in one atomic step: a lock in one process, a transaction or conditional update in a database.
- **Why hold seats before payment?** Payment takes time; a hold reserves the seats without booking them permanently.
- **How do holds expire?** Store an expiry time and treat a held seat as free once it has passed; sweeping is only for memory.
- **How do you make a multi-seat hold all or nothing?** Check every seat first, then change them all, inside the same lock or transaction.
- **Why lock per show rather than globally?** Different shows never share seats, so they shouldn't wait for each other.

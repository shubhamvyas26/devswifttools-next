---
title: Event Sourcing Pattern
summary: >-
  Storing every change as an immutable event and deriving state from them:
  aggregates and streams, optimistic concurrency, projections, snapshots,
  changing event formats, deleting personal data, and when the pattern isn't
  worth it.
status: published
updated: '2026-12-07'
level: intermediate
---
## "Where did my deposit go?"

A customer says they deposited ₹50,000 last Tuesday and it never showed up. The `accounts` table says the balance is ₹2,300. That's all it says. It doesn't record what the balance was on Tuesday, which operations changed it, or whether a bug overwrote something. Then an auditor asks for every change to every account over seven years, and you have monthly statements and some application logs.

A table that stores only the **current state** throws history away on every `UPDATE`. **Event sourcing** keeps the history as the source of truth. Each change is stored as an immutable **event**, such as `AccountOpened`, `MoneyDeposited` or `MoneyWithdrawn`, and the current state is whatever you get by replaying them in order.

This is how ledgers have always worked: accountants never erase an entry, they add a correcting one. Git stores commits, not just the latest files. Event sourcing applies the same idea to application data.

## The pieces

| Piece | What it is |
|---|---|
| Event | A fact that happened, named in the past tense (`OrderPlaced`, not `PlaceOrder`), never changed or deleted |
| Stream | The ordered events for one entity, such as `account-42` |
| Aggregate | The code that rebuilds an entity from its stream, checks business rules and decides which new events to record |
| Event store | Append-only storage for streams, with an expected-version check on append |
| Projection | A read model built by consuming events: a balance table, a search index, a monthly report |
| Snapshot | A saved copy of an aggregate's state at some version, so loading doesn't replay thousands of events |

## How a change is made

![Sequence diagram: a command to withdraw ₹200 loads the account-42 stream from the latest snapshot plus later events, rebuilds the balance, checks there are enough funds, and appends MoneyWithdrawn with expected version 17; if nobody else wrote, it is stored as version 18 and projections update; if another write got there first, the append fails and the handler reloads and re-checks](/diagrams/event-sourcing/command-flow.svg)

1. **Load** the aggregate by replaying its stream, starting from the latest snapshot if there is one.
2. **Decide.** Check the command against the current state and produce new events, or reject it.
3. **Append** the new events with the version you loaded. If someone else appended in the meantime, the store refuses (**optimistic concurrency**). You reload and try again, so two withdrawals can never both spend the same balance.
4. **Project.** Subscribers update read models asynchronously.

The aggregate itself is usually two small functions: one that applies an event to the state, and one that decides what events a command produces. The code below adds a tiny in-memory event store with an optimistic-concurrency check on append. The tests replay a stream, then run the race from the diagram: two withdrawals of ₹700 both load the account at version 2 with ₹800, the first appends, the second is refused, and on retry it sees the new balance and is rejected for insufficient funds.


```go
package main

import (
	"errors"
	"fmt"
)

var (
	ErrInsufficientFunds = errors.New("insufficient funds")
	ErrConflict          = errors.New("stream changed since it was loaded")
)

type Event struct {
	Type   string // "MoneyDeposited" or "MoneyWithdrawn"
	Amount int64  // paise
}

type Account struct {
	Balance int64
	Version int
}

// Apply replays one fact; it never fails and never calls anything outside.
func (a *Account) Apply(e Event) {
	switch e.Type {
	case "MoneyDeposited":
		a.Balance += e.Amount
	case "MoneyWithdrawn":
		a.Balance -= e.Amount
	}
	a.Version++
}

// Withdraw decides: it checks the command against the state and returns new events.
func (a *Account) Withdraw(amount int64) ([]Event, error) {
	if amount > a.Balance {
		return nil, ErrInsufficientFunds
	}
	return []Event{{"MoneyWithdrawn", amount}}, nil
}

type Store struct{ streams map[string][]Event }

func (s *Store) Load(id string) *Account {
	a := &Account{}
	for _, e := range s.streams[id] {
		a.Apply(e)
	}
	return a
}

// Append succeeds only if nobody has appended since expectedVersion.
func (s *Store) Append(id string, expectedVersion int, events []Event) error {
	if len(s.streams[id]) != expectedVersion {
		return ErrConflict
	}
	s.streams[id] = append(s.streams[id], events...)
	return nil
}

// --- tests ---
func main() {
	s := &Store{streams: map[string][]Event{}}
	s.Append("acc-42", 0, []Event{{"MoneyDeposited", 100_000}})
	a := s.Load("acc-42")
	ev, _ := a.Withdraw(20_000)
	if s.Append("acc-42", a.Version, ev) != nil {
		panic("first withdrawal")
	}
	if a = s.Load("acc-42"); a.Balance != 80_000 || a.Version != 2 {
		panic(fmt.Sprint(a))
	}

	first, second := s.Load("acc-42"), s.Load("acc-42") // both see ₹800 at version 2
	e1, _ := first.Withdraw(70_000)
	e2, _ := second.Withdraw(70_000)
	if s.Append("acc-42", first.Version, e1) != nil {
		panic("the first one wins")
	}
	if !errors.Is(s.Append("acc-42", second.Version, e2), ErrConflict) {
		panic("the second must be refused")
	}
	retry := s.Load("acc-42")
	if _, err := retry.Withdraw(70_000); !errors.Is(err, ErrInsufficientFunds) || retry.Balance != 10_000 {
		panic("on retry the balance is ₹100")
	}
	fmt.Println("ok")
}
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

sealed interface Event permits MoneyDeposited, MoneyWithdrawn {}
record MoneyDeposited(long amount) implements Event {}
record MoneyWithdrawn(long amount) implements Event {}

class InsufficientFunds extends RuntimeException {}
class Conflict extends RuntimeException {}

class Account {
    long balance; // paise
    int version;

    /** Replays one fact; never fails and never calls anything outside. */
    void apply(Event e) {
        switch (e) {
            case MoneyDeposited d -> balance += d.amount();
            case MoneyWithdrawn w -> balance -= w.amount();
        }
        version++;
    }

    /** Decides: checks the command against the state and returns new events. */
    List<Event> withdraw(long amount) {
        if (amount > balance) throw new InsufficientFunds();
        return List.of(new MoneyWithdrawn(amount));
    }
}

class Store {
    private final Map<String, List<Event>> streams = new HashMap<>();

    Account load(String id) {
        Account a = new Account();
        streams.getOrDefault(id, List.of()).forEach(a::apply);
        return a;
    }

    /** Succeeds only if nobody has appended since expectedVersion. */
    void append(String id, int expectedVersion, List<Event> events) {
        List<Event> stream = streams.computeIfAbsent(id, k -> new ArrayList<>());
        if (stream.size() != expectedVersion) throw new Conflict();
        stream.addAll(events);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Store s = new Store();
        s.append("acc-42", 0, List.of(new MoneyDeposited(100_000)));
        Account a = s.load("acc-42");
        s.append("acc-42", a.version, a.withdraw(20_000));
        a = s.load("acc-42");
        if (a.balance != 80_000 || a.version != 2) throw new RuntimeException("replay");

        Account first = s.load("acc-42"), second = s.load("acc-42"); // both see ₹800 at version 2
        List<Event> e1 = first.withdraw(70_000), e2 = second.withdraw(70_000);
        s.append("acc-42", first.version, e1);
        try {
            s.append("acc-42", second.version, e2);
            throw new RuntimeException("the second must be refused");
        } catch (Conflict expected) {
            // reload and decide again
        }
        Account retry = s.load("acc-42");
        try {
            retry.withdraw(70_000);
            throw new RuntimeException("on retry the balance is ₹100");
        } catch (InsufficientFunds expected) {
            if (retry.balance != 10_000) throw new RuntimeException("balance");
        }
        System.out.println("ok");
    }
}
```

```python
from dataclasses import dataclass


class InsufficientFunds(Exception):
    pass


class Conflict(Exception):
    pass


@dataclass(frozen=True)
class Event:
    type: str    # "MoneyDeposited" or "MoneyWithdrawn"
    amount: int  # paise


class Account:
    def __init__(self):
        self.balance, self.version = 0, 0

    def apply(self, e):
        """Replays one fact; never fails and never calls anything outside."""
        if e.type == "MoneyDeposited":
            self.balance += e.amount
        elif e.type == "MoneyWithdrawn":
            self.balance -= e.amount
        self.version += 1

    def withdraw(self, amount):
        """Decides: checks the command against the state and returns new events."""
        if amount > self.balance:
            raise InsufficientFunds
        return [Event("MoneyWithdrawn", amount)]


class Store:
    def __init__(self):
        self.streams = {}

    def load(self, stream_id):
        a = Account()
        for e in self.streams.get(stream_id, []):
            a.apply(e)
        return a

    def append(self, stream_id, expected_version, events):
        """Succeeds only if nobody has appended since expected_version."""
        stream = self.streams.setdefault(stream_id, [])
        if len(stream) != expected_version:
            raise Conflict
        stream.extend(events)

# --- tests ---
s = Store()
s.append("acc-42", 0, [Event("MoneyDeposited", 100_000)])
a = s.load("acc-42")
s.append("acc-42", a.version, a.withdraw(20_000))
a = s.load("acc-42")
assert (a.balance, a.version) == (80_000, 2)

first, second = s.load("acc-42"), s.load("acc-42")  # both see ₹800 at version 2
e1, e2 = first.withdraw(70_000), second.withdraw(70_000)
s.append("acc-42", first.version, e1)
try:
    s.append("acc-42", second.version, e2)
    raise AssertionError("the second must be refused")
except Conflict:
    pass
retry = s.load("acc-42")
try:
    retry.withdraw(70_000)
    raise AssertionError("on retry the balance is ₹100")
except InsufficientFunds:
    assert retry.balance == 10_000
print("ok")
```

```javascript
class InsufficientFunds extends Error {}
class Conflict extends Error {}

class Account {
  balance = 0; // paise
  version = 0;

  // Replays one fact; never fails and never calls anything outside.
  apply(e) {
    if (e.type === 'MoneyDeposited') this.balance += e.amount;
    if (e.type === 'MoneyWithdrawn') this.balance -= e.amount;
    this.version++;
  }

  // Decides: checks the command against the state and returns new events.
  withdraw(amount) {
    if (amount > this.balance) throw new InsufficientFunds();
    return [{ type: 'MoneyWithdrawn', amount }];
  }
}

class Store {
  #streams = new Map();

  load(id) {
    const a = new Account();
    for (const e of this.#streams.get(id) ?? []) a.apply(e);
    return a;
  }

  // Succeeds only if nobody has appended since expectedVersion.
  append(id, expectedVersion, events) {
    const stream = this.#streams.get(id) ?? [];
    if (stream.length !== expectedVersion) throw new Conflict();
    this.#streams.set(id, [...stream, ...events]);
  }
}

// --- tests ---
const s = new Store();
s.append('acc-42', 0, [{ type: 'MoneyDeposited', amount: 100_000 }]);
let a = s.load('acc-42');
s.append('acc-42', a.version, a.withdraw(20_000));
a = s.load('acc-42');
if (a.balance !== 80_000 || a.version !== 2) throw new Error('replay');

const first = s.load('acc-42'), second = s.load('acc-42'); // both see ₹800 at version 2
const e1 = first.withdraw(70_000), e2 = second.withdraw(70_000);
s.append('acc-42', first.version, e1);
let refused = false;
try {
  s.append('acc-42', second.version, e2);
} catch (e) {
  refused = e instanceof Conflict;
}
if (!refused) throw new Error('the second must be refused');
const retry = s.load('acc-42');
let rejected = false;
try {
  retry.withdraw(70_000);
} catch (e) {
  rejected = e instanceof InsufficientFunds;
}
if (!rejected || retry.balance !== 10_000) throw new Error('on retry the balance is ₹100');
console.log('ok');
```

`apply` must never fail and never call anything outside the aggregate. It replays facts that have already happened, possibly years later.

## Projections

Replaying events to answer "show me all accounts over ₹1 lakh" would be absurd, so reads go to **projections**: ordinary tables, caches or search indexes kept up to date by consuming events. You can have as many as you like, each shaped for one screen or report, and this is where [CQRS](/learn/distributed-systems/cqrs-pattern) comes from.

- Projections are **eventually consistent**. After a write, the read model catches up a moment later. Show users their own change from the command result, or wait until the projection reaches the version you wrote.
- Projection handlers must be **idempotent** and track the last event position they processed, because they'll see some events twice.
- A projection is disposable. To fix a bug or add a new view, rebuild it by replaying the events from the start. This is one of the pattern's strongest features: new questions can be answered about old data.

## Snapshots

An account with 50,000 events is slow to load. Every few hundred events, save the aggregate state with its version, then load from the latest snapshot and replay only what comes after. Snapshots are a cache: they can be deleted and rebuilt at any time, and they must be rebuilt whenever `apply` logic changes.

Long streams are often a modelling smell. An account that never closes can be "closed" for each period, by starting a new stream with an opening balance each year.

## Changing events

Events are stored forever, but your code changes. The rules:

- **Add fields with defaults**, so old events still load.
- **Don't change the meaning** of an existing event type. Introduce a new type (`MoneyWithdrawnV2`, or better, a better-named event) and handle both.
- **Upcast on read**: convert old event shapes to the current one when loading, instead of rewriting stored history.
- Use a schema format and registry if many services read the events (see [serialization](/learn/distributed-systems/serialization-data-exchange)).

## Deleting personal data

"Immutable forever" collides with the right to be forgotten. The common answer is **crypto-shredding**: encrypt personal fields in each event with a per-person key held outside the event store. To forget someone, delete their key, and the events remain but their personal data becomes unreadable. Alternatively, keep personal data out of events entirely and store a reference to a separate, deletable record.

## Event store choices

- **EventStoreDB** (now Kurrent): built for this, with streams, expected versions and subscriptions.
- **PostgreSQL**: an `events` table with `(stream_id, version)` as a unique key handles concurrency, and an outbox or logical replication feeds projections. This is enough for most teams.
- **Kafka** is good for distributing events, but weak as the source of truth for aggregates: it has no per-entity expected-version append and no efficient "load one stream". Many systems store events in a database and publish them to Kafka.

## When it's worth it

Event sourcing fits domains where history is the product, or where regulators demand it:

- ledgers, payments and wallets;
- orders, bookings and claims with long, audited lifecycles;
- systems that keep needing new reports over old data.

It's a poor fit for simple CRUD (user preferences, content management), for teams new to eventual consistency, and for data that's mostly overwritten with no business meaning in the history. You pay with more concepts, eventual consistency in reads, event versioning forever, and harder ad-hoc queries.

A middle ground many teams use: a normal current-state table plus an **audit log** or outbox events written in the same transaction. You get history and integration events without making events the source of truth.

## Key takeaways

- Store changes as immutable, past-tense events, and derive current state by replaying them.
- Append with an expected version (optimistic concurrency) so concurrent commands can't both succeed on stale state.
- Serve reads from projections. They're eventually consistent, idempotent and rebuildable.
- Use snapshots to load long streams quickly, and treat them as a disposable cache.
- Plan for event formats changing, and for deleting personal data.
- Use it where history matters, not everywhere.

## Questions interviewers ask

1. **Two withdrawals arrive at the same moment for an account with ₹300, each for ₹200. What stops both succeeding?** The expected-version check on append. The second append fails, reloads, and is rejected for insufficient funds.
2. **A bug in a projection showed wrong balances for a week. How do you fix it?** Fix the handler and rebuild the projection from the events. The events themselves were never wrong.
3. **An event type needs a new required field. What do you do?** Make it optional with a default, upcast old events when loading, or introduce a new event type.
4. **A user asks for their data to be deleted. How, if events are immutable?** Crypto-shredding with a per-user key, or keep personal data outside the events.
5. **Why not just use Kafka as the event store?** It can't append "only if the stream is at version 17", and it can't efficiently load one entity's events.
6. **When would an audit table be enough?** When you need a history to inspect, but your business rules and reads only ever use the current state.

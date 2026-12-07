---
title: Design a vending machine
summary: >-
  A coin-operated vending machine: requirements, states, giving change
  from a limited supply of coins, refusing sales it can't make change
  for, working code in four languages and the follow-ups interviewers
  ask.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A vending machine in an office takes coins, sells snacks, and gives change. The first version had one bug that cost real money: when it ran out of small coins, it still sold the snack and simply kept the change. Customers who paid ₹10 for a ₹7 snack got nothing back. Another bug let people press "select" before inserting anything and confused the display.

Both bugs come from the same place. The machine's behaviour depends on **what state it's in** (waiting for money, holding money) and on **what it has inside** (snacks and coins), and the code didn't model either clearly.

## Requirements

### What it must do

1. Accept ₹1, ₹2, ₹5 and ₹10 coins; reject anything else.
2. Sell an item by its slot code (such as `A1`) if it's in stock and enough money was inserted.
3. Give change using the coins it holds. If it **can't** make exact change, refuse the sale and keep the money inserted, so the customer can pick something else or cancel.
4. `cancel` returns exactly the coins the customer inserted.
5. Pressing select with no money inserted is an error, not a crash.

### What it must be good at

- **Never losing money:** every rupee is either in the machine's coin box or returned.
- **Easy to extend:** a card reader or a maintenance mode should be new states, not edits everywhere.

### Out of scope

Card payments, the display and keypad hardware, and restocking flows beyond a simple `load` call.

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `VendingMachine` | inventory, coin box, coins inserted for this sale, current state | forwards `insert`, `select`, `cancel` to the state |
| `State` (Idle, HasMoney) | which actions are allowed now | does the action, and says which state comes next |
| `Slot` | item name, price, count | is sold out when count is 0 |
| Coin box | how many of each coin the machine holds | supplies change |

All amounts are in **paise**, whole numbers, so there's no rounding.

## Class diagram

![Diagram: the VendingMachine has a current State, Idle or HasMoney, many Slots with name, price and count, a coin box with counts per coin, and the coins inserted for the current sale](/diagrams/lld/vending-machine.svg)

### States

```text
         insert coin                 insert coin
 Idle ─────────────────▶ HasMoney ◀──────────────┐
  ▲                        │  │                   │
  └─── sale or cancel ─────┘  └───────────────────┘
```

Idle refuses `select` and `cancel` does nothing; HasMoney allows all three. This is the [state pattern](/learn/lld/state-pattern), kept small: two states are enough to fix the "select before paying" bug, and new states (out of service, card payment) slot in later.

### Making change from a limited coin box

Change is made **greedily**: take the largest coin that fits and that the machine still has, repeat. The plan is worked out on a **copy** of the coin box; only if the remaining amount reaches exactly 0 is the sale completed and the copy kept. Otherwise nothing changes and the sale is refused. This is what fixes the "kept the change" bug.

Inserted coins go into the coin box *before* change is worked out, so a customer's own coins can be part of their change.

## Design patterns used, and why

- **State:** what `select` and `cancel` do depends on whether money has been inserted.
- **Try-then-commit:** change is planned on a copy and only applied when the whole sale can succeed, so a failed sale leaves stock, coins and the customer's balance exactly as they were.

## The code

The tests cover a sale with change, a coin that isn't accepted, select before paying, too little money, a sold-out slot, cancel, and the original bug: a sale that needs change the machine doesn't have.


```go
package main

import (
	"errors"
	"fmt"
	"slices"
)

var coins = []int{1000, 500, 200, 100} // paise, largest first

var (
	ErrBadCoin   = errors.New("coin not accepted")
	ErrNoMoney   = errors.New("insert money first")
	ErrUnknown   = errors.New("no such slot")
	ErrSoldOut   = errors.New("sold out")
	ErrNotEnough = errors.New("not enough money")
	ErrNoChange  = errors.New("cannot make change")
)

type Slot struct {
	Name         string
	Price, Count int
}

type State interface {
	Insert(m *Machine, coin int) error
	Select(m *Machine, code string) (string, []int, error)
	Cancel(m *Machine) []int
}

type Machine struct {
	slots    map[string]*Slot
	box      map[int]int // coin -> how many the machine holds
	inserted []int
	state    State
}

func NewMachine(slots map[string]*Slot, box map[int]int) *Machine {
	return &Machine{slots: slots, box: box, state: idle{}}
}

func (m *Machine) Insert(coin int) error { return m.state.Insert(m, coin) }
func (m *Machine) Select(code string) (string, []int, error) {
	return m.state.Select(m, code)
}
func (m *Machine) Cancel() []int { return m.state.Cancel(m) }

func (m *Machine) balance() (sum int) {
	for _, c := range m.inserted {
		sum += c
	}
	return sum
}

func accept(m *Machine, coin int) error {
	if !slices.Contains(coins, coin) {
		return ErrBadCoin
	}
	m.inserted = append(m.inserted, coin)
	m.state = hasMoney{}
	return nil
}

type idle struct{}

func (idle) Insert(m *Machine, coin int) error { return accept(m, coin) }
func (idle) Select(*Machine, string) (string, []int, error) {
	return "", nil, ErrNoMoney
}
func (idle) Cancel(*Machine) []int { return nil }

type hasMoney struct{}

func (hasMoney) Insert(m *Machine, coin int) error { return accept(m, coin) }

func (hasMoney) Select(m *Machine, code string) (string, []int, error) {
	slot, ok := m.slots[code]
	switch {
	case !ok:
		return "", nil, ErrUnknown
	case slot.Count == 0:
		return "", nil, ErrSoldOut
	case m.balance() < slot.Price:
		return "", nil, ErrNotEnough
	}
	// Plan on a copy of the box that includes the inserted coins.
	box := make(map[int]int, len(m.box))
	for c, n := range m.box {
		box[c] = n
	}
	for _, c := range m.inserted {
		box[c]++
	}
	owed, change := m.balance()-slot.Price, []int{}
	for _, c := range coins {
		for owed >= c && box[c] > 0 {
			owed -= c
			box[c]--
			change = append(change, c)
		}
	}
	if owed != 0 {
		return "", nil, ErrNoChange // nothing has changed; the customer can cancel
	}
	m.box, m.inserted, m.state = box, nil, idle{}
	slot.Count--
	return slot.Name, change, nil
}

func (hasMoney) Cancel(m *Machine) []int {
	back := m.inserted
	m.inserted, m.state = nil, idle{}
	return back
}

// --- tests ---
func main() {
	m := NewMachine(map[string]*Slot{
		"A1": {"Cola", 2000, 5},
		"B1": {"Chips", 700, 1},
	}, map[int]int{100: 0, 200: 2, 500: 1, 1000: 0})

	if _, _, err := m.Select("A1"); !errors.Is(err, ErrNoMoney) {
		panic("select before paying")
	}
	if !errors.Is(m.Insert(300), ErrBadCoin) {
		panic("₹3 is not a coin")
	}
	m.Insert(1000)
	m.Insert(1000)
	m.Insert(500)
	if name, change, err := m.Select("A1"); err != nil || name != "Cola" || !slices.Equal(change, []int{500}) {
		panic(fmt.Sprint(name, change, err))
	}

	m.Insert(500)
	if _, _, err := m.Select("B1"); !errors.Is(err, ErrNotEnough) {
		panic("₹5 is less than ₹7")
	}
	m.Insert(500) // ₹10 for ₹7 chips: change ₹3 = 200 + 100, but the box has no 100s
	if _, _, err := m.Select("B1"); !errors.Is(err, ErrNoChange) {
		panic("the original bug: sold without change")
	}
	if back := m.Cancel(); !slices.Equal(back, []int{500, 500}) {
		panic(fmt.Sprint("cancel returns inserted coins: ", back))
	}

	m.box[100] = 1
	m.Insert(1000)
	if name, change, err := m.Select("B1"); err != nil || name != "Chips" || !slices.Equal(change, []int{200, 100}) {
		panic(fmt.Sprint(name, change, err))
	}
	m.Insert(1000)
	if _, _, err := m.Select("B1"); !errors.Is(err, ErrSoldOut) {
		panic("sold out")
	}
	fmt.Println("ok")
}
```

```javascript
const COINS = [1000, 500, 200, 100]; // paise, largest first

class Idle {
  insert(m, coin) {
    m.accept(coin);
  }
  select() {
    throw new Error('insert money first');
  }
  cancel() {
    return [];
  }
}

class HasMoney {
  insert(m, coin) {
    m.accept(coin);
  }

  select(m, code) {
    const slot = m.slots.get(code);
    if (!slot) throw new Error('no such slot');
    if (slot.count === 0) throw new Error('sold out');
    const balance = m.inserted.reduce((a, b) => a + b, 0);
    if (balance < slot.price) throw new Error('not enough money');

    // Plan on a copy of the box that includes the inserted coins.
    const box = new Map(m.box);
    for (const c of m.inserted) box.set(c, (box.get(c) ?? 0) + 1);
    let owed = balance - slot.price;
    const change = [];
    for (const c of COINS) {
      while (owed >= c && box.get(c) > 0) {
        owed -= c;
        box.set(c, box.get(c) - 1);
        change.push(c);
      }
    }
    if (owed !== 0) throw new Error('cannot make change'); // nothing has changed

    m.box = box;
    m.inserted = [];
    m.state = new Idle();
    slot.count--;
    return { item: slot.name, change };
  }

  cancel(m) {
    const back = m.inserted;
    m.inserted = [];
    m.state = new Idle();
    return back;
  }
}

class VendingMachine {
  constructor(slots, box) {
    this.slots = new Map(Object.entries(slots));
    this.box = new Map(Object.entries(box).map(([c, n]) => [Number(c), n]));
    this.inserted = [];
    this.state = new Idle();
  }
  accept(coin) {
    if (!COINS.includes(coin)) throw new Error('coin not accepted');
    this.inserted.push(coin);
    this.state = new HasMoney();
  }
  insert(coin) {
    this.state.insert(this, coin);
  }
  select(code) {
    return this.state.select(this, code);
  }
  cancel() {
    return this.state.cancel(this);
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
const m = new VendingMachine(
  { A1: { name: 'Cola', price: 2000, count: 5 }, B1: { name: 'Chips', price: 700, count: 1 } },
  { 100: 0, 200: 2, 500: 1, 1000: 0 },
);
if (error(() => m.select('A1')) !== 'insert money first') throw new Error('select before paying');
if (error(() => m.insert(300)) !== 'coin not accepted') throw new Error('₹3 is not a coin');
[1000, 1000, 500].forEach((c) => m.insert(c));
let r = m.select('A1');
if (r.item !== 'Cola' || r.change.join() !== '500') throw new Error(JSON.stringify(r));

m.insert(500);
if (error(() => m.select('B1')) !== 'not enough money') throw new Error('₹5 < ₹7');
m.insert(500);
if (error(() => m.select('B1')) !== 'cannot make change') throw new Error('the original bug');
if (m.cancel().join() !== '500,500') throw new Error('cancel returns inserted coins');

m.box.set(100, 1);
m.insert(1000);
r = m.select('B1');
if (r.item !== 'Chips' || r.change.join() !== '200,100') throw new Error(JSON.stringify(r));
m.insert(1000);
if (error(() => m.select('B1')) !== 'sold out') throw new Error('sold out');
console.log('ok');
```

```python
from collections import Counter

COINS = (1000, 500, 200, 100)  # paise, largest first


class VendingError(Exception):
    pass


class Idle:
    def insert(self, m, coin):
        m.accept(coin)

    def select(self, m, code):
        raise VendingError("insert money first")

    def cancel(self, m):
        return []


class HasMoney:
    def insert(self, m, coin):
        m.accept(coin)

    def select(self, m, code):
        slot = m.slots.get(code)
        if slot is None:
            raise VendingError("no such slot")
        if slot["count"] == 0:
            raise VendingError("sold out")
        balance = sum(m.inserted)
        if balance < slot["price"]:
            raise VendingError("not enough money")

        box = m.box + Counter(m.inserted)  # a copy that includes the inserted coins
        owed, change = balance - slot["price"], []
        for c in COINS:
            while owed >= c and box[c] > 0:
                owed -= c
                box[c] -= 1
                change.append(c)
        if owed != 0:
            raise VendingError("cannot make change")  # nothing has changed

        m.box, m.inserted, m.state = box, [], Idle()
        slot["count"] -= 1
        return slot["name"], change

    def cancel(self, m):
        back, m.inserted, m.state = m.inserted, [], Idle()
        return back


class VendingMachine:
    def __init__(self, slots, box):
        self.slots = slots
        self.box = Counter(box)
        self.inserted = []
        self.state = Idle()

    def accept(self, coin):
        if coin not in COINS:
            raise VendingError("coin not accepted")
        self.inserted.append(coin)
        self.state = HasMoney()

    def insert(self, coin):
        self.state.insert(self, coin)

    def select(self, code):
        return self.state.select(self, code)

    def cancel(self):
        return self.state.cancel(self)

# --- tests ---
def error(fn):
    try:
        fn()
    except VendingError as e:
        return str(e)

m = VendingMachine(
    {"A1": {"name": "Cola", "price": 2000, "count": 5}, "B1": {"name": "Chips", "price": 700, "count": 1}},
    {100: 0, 200: 2, 500: 1, 1000: 0},
)
assert error(lambda: m.select("A1")) == "insert money first"
assert error(lambda: m.insert(300)) == "coin not accepted"
for c in (1000, 1000, 500):
    m.insert(c)
assert m.select("A1") == ("Cola", [500])

m.insert(500)
assert error(lambda: m.select("B1")) == "not enough money"
m.insert(500)  # ₹10 for ₹7 chips needs 200 + 100, and the box has no 100s
assert error(lambda: m.select("B1")) == "cannot make change"
assert m.cancel() == [500, 500]

m.box[100] = 1
m.insert(1000)
assert m.select("B1") == ("Chips", [200, 100])
m.insert(1000)
assert error(lambda: m.select("B1")) == "sold out"
print("ok")
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class VendingError extends RuntimeException {
    VendingError(String msg) { super(msg); }
}

class Slot {
    final String name;
    final int price;
    int count;
    Slot(String name, int price, int count) { this.name = name; this.price = price; this.count = count; }
}

record Sale(String item, List<Integer> change) {}

interface State {
    void insert(VendingMachine m, int coin);
    Sale select(VendingMachine m, String code);
    List<Integer> cancel(VendingMachine m);
}

class Idle implements State {
    public void insert(VendingMachine m, int coin) { m.accept(coin); }
    public Sale select(VendingMachine m, String code) { throw new VendingError("insert money first"); }
    public List<Integer> cancel(VendingMachine m) { return List.of(); }
}

class HasMoney implements State {
    public void insert(VendingMachine m, int coin) { m.accept(coin); }

    public Sale select(VendingMachine m, String code) {
        Slot slot = m.slots.get(code);
        if (slot == null) throw new VendingError("no such slot");
        if (slot.count == 0) throw new VendingError("sold out");
        int balance = m.inserted.stream().mapToInt(Integer::intValue).sum();
        if (balance < slot.price) throw new VendingError("not enough money");

        Map<Integer, Integer> box = new HashMap<>(m.box); // a copy that includes the inserted coins
        for (int c : m.inserted) box.merge(c, 1, Integer::sum);
        int owed = balance - slot.price;
        List<Integer> change = new ArrayList<>();
        for (int c : VendingMachine.COINS) {
            while (owed >= c && box.getOrDefault(c, 0) > 0) {
                owed -= c;
                box.merge(c, -1, Integer::sum);
                change.add(c);
            }
        }
        if (owed != 0) throw new VendingError("cannot make change"); // nothing has changed

        m.box = box;
        m.inserted = new ArrayList<>();
        m.state = new Idle();
        slot.count--;
        return new Sale(slot.name, change);
    }

    public List<Integer> cancel(VendingMachine m) {
        List<Integer> back = m.inserted;
        m.inserted = new ArrayList<>();
        m.state = new Idle();
        return back;
    }
}

class VendingMachine {
    static final int[] COINS = {1000, 500, 200, 100}; // paise, largest first
    final Map<String, Slot> slots;
    Map<Integer, Integer> box;
    List<Integer> inserted = new ArrayList<>();
    State state = new Idle();

    VendingMachine(Map<String, Slot> slots, Map<Integer, Integer> box) {
        this.slots = slots;
        this.box = new HashMap<>(box);
    }

    void accept(int coin) {
        boolean ok = false;
        for (int c : COINS) ok |= c == coin;
        if (!ok) throw new VendingError("coin not accepted");
        inserted.add(coin);
        state = new HasMoney();
    }

    void insert(int coin) { state.insert(this, coin); }
    Sale select(String code) { return state.select(this, code); }
    List<Integer> cancel() { return state.cancel(this); }
}

// --- tests ---
class Main {
    static String error(Runnable r) {
        try {
            r.run();
            return null;
        } catch (VendingError e) {
            return e.getMessage();
        }
    }

    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) {
        VendingMachine m = new VendingMachine(
            Map.of("A1", new Slot("Cola", 2000, 5), "B1", new Slot("Chips", 700, 1)),
            Map.of(100, 0, 200, 2, 500, 1, 1000, 0));
        check("insert money first".equals(error(() -> m.select("A1"))), "select before paying");
        check("coin not accepted".equals(error(() -> m.insert(300))), "₹3 is not a coin");
        m.insert(1000);
        m.insert(1000);
        m.insert(500);
        check(m.select("A1").equals(new Sale("Cola", List.of(500))), "sale with change");

        m.insert(500);
        check("not enough money".equals(error(() -> m.select("B1"))), "₹5 < ₹7");
        m.insert(500);
        check("cannot make change".equals(error(() -> m.select("B1"))), "the original bug");
        check(m.cancel().equals(List.of(500, 500)), "cancel returns inserted coins");

        m.box.put(100, 1);
        m.insert(1000);
        check(m.select("B1").equals(new Sale("Chips", List.of(200, 100))), "change 200 + 100");
        m.insert(1000);
        check("sold out".equals(error(() -> m.select("B1"))), "sold out");
        System.out.println("ok");
    }
}
```

## How the code works

**States decide what's allowed.** In `Idle`, `select` fails with "insert money first" and `cancel` returns nothing. The first accepted coin switches the machine to `HasMoney`. A completed sale or a cancel switches it back. Neither the machine nor the states check a status flag.

**Checks before changes.** `select` checks, in order: the slot exists, it isn't sold out, the balance covers the price, and change can be made. Every check happens before anything is changed, so any failure leaves stock, coin box and inserted coins exactly as they were, and the customer can try another item or cancel.

**Change is planned on a copy.** The copy of the coin box includes the coins just inserted. Greedy change-making takes the largest coin that fits and that's available. In the test, the machine holds two ₹2 coins and one ₹5 but no ₹1: ₹10 for ₹7 chips needs ₹3 = ₹2 + ₹1, so the sale is refused. After a ₹1 coin is loaded, the same sale succeeds with change `[200, 100]`.

## A walk through the tests

| Step | Inserted | Result | Coin box after (₹1, ₹2, ₹5, ₹10) |
|---|---|---|---|
| select A1 | — | "insert money first" | 0, 2, 1, 0 |
| insert ₹3 | — | "coin not accepted" | 0, 2, 1, 0 |
| insert 10, 10, 5; select A1 (₹20) | ₹25 | Cola, change ₹5 | 0, 2, 1, 2 |
| insert 5; select B1 (₹7) | ₹5 | "not enough money" | unchanged |
| insert 5; select B1 | ₹10 | "cannot make change" | unchanged |
| cancel | — | returns ₹5, ₹5 | 0, 2, 1, 2 |
| load one ₹1; insert 10; select B1 | ₹10 | Chips, change ₹2 + ₹1 | 0, 1, 1, 3 |

## Complexity

With a fixed set of four coin types, change-making does at most a few steps per coin type, so `select` is O(1) apart from copying the four-entry coin box. Stock lookup is a hash-map lookup.

## Extensions and follow-ups

### "Greedy change can fail when a solution exists"

With a limited coin box it can. Owing ₹6 with one ₹5 coin and three ₹2 coins, greedy takes the ₹5 and then can't make ₹1, but ₹2 + ₹2 + ₹2 works. The fix is a small dynamic-programming search over the coins available, like [coin change](/learn/dsa/coin-change) with limited counts. Amounts in a vending machine are tiny, so it's cheap.

### "Add a card reader"

Add a `CardAuthorised` state, entered when the card is approved for the price, with no change to give. `Idle` gains one transition; the coin states don't change.

### "Out of service while being restocked"

An `OutOfService` state refuses everything except `restock` and `reopen`. That's the main payoff of the state pattern: a new mode is a new class.

### "Two people press buttons at once"

A physical machine has one keypad, so it doesn't happen. A networked kiosk would put a lock around each action (`insert`, `select`, `cancel`), because each one reads and then changes the shared stock and coin box.

## Questions interviewers ask

- **Which states does a vending machine need?** At least idle and has-money; add out-of-service, dispensing or card states as requirements grow.
- **What happens if the machine can't give change?** It refuses the sale before changing anything, and the customer can choose again or cancel.
- **Why plan change on a copy of the coin box?** So a failed plan leaves the real box unchanged.
- **Why use paise instead of rupees with decimals?** Integer amounts avoid floating-point rounding errors.
- **Is greedy change-making always right?** Not with a limited coin box; a small DP search finds change whenever it exists.

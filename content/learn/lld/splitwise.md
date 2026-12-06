---
title: Design an expense-sharing app (Splitwise)
summary: >-
  Track shared expenses and who owes whom: equal, exact and percentage
  splits behind one interface, rounding that never loses a paisa, net
  balances, and settling up in few payments, with working code in four
  languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

Three flatmates split a ₹1,000 electricity bill in a spreadsheet: ₹333.33 each. That adds up to ₹999.99. After a year of bills split this way, the person who usually paid was out of pocket by a few rupees nobody could explain, and the spreadsheet showed nine separate "A owes B" lines when two payments would have settled everything.

An expense-sharing app has to get three things right: **splitting** (several ways to divide a bill), **exact money** (every paisa accounted for), and **settling up** (turning many debts into few payments).

## Requirements

### What it must do

1. Record an expense: who paid, how much, and how it's split among people.
2. Support three split types: **equal**, **exact amounts**, and **percentages**.
3. Splits must add up to the total exactly. Invalid splits (amounts that don't add up, percentages that don't make 100) are rejected.
4. Show each person's **net balance**: positive means others owe them.
5. Suggest a short list of payments that settles everyone.

### What it must be good at

- **Exact:** money in whole paise; leftover paise from rounding are given out deterministically.
- **Extensible:** a new split type (by shares, by income) is a new class.

### Out of scope

Groups and permissions, currencies, notifications, and recording payments as they happen (a payment is just an expense with one person owing the payer).

## Core entities

| Entity | Knows | Does |
|---|---|---|
| `Split` (Equal, Exact, Percent) | how to divide | `shares(total, people)` → paise owed by each |
| `Expense` | payer, total, people, split | — |
| `Ledger` | each person's net balance | `add(expense)`, `balances()`, `settle()` |

## Class diagram

```text
Ledger ──records──▶ Expense (payer, total, people) ──uses──▶ Split (interface: shares)
   │                                                         ▲      ▲       ▲
   └── balances: person → net paise                        Equal  Exact  Percent
```

### Why keep only net balances

The ledger doesn't store "A owes B ₹120" for every pair. It keeps **one number per person**: how much they've paid minus how much they owe. Everything else follows from those numbers, and they always add up to zero, because every paisa someone paid is a paisa someone else owes.

### Rounding without losing money

Splitting ₹1,000 (100,000 paise) three ways gives 33,333 each with 1 paisa left over. The leftover paise go one each to the first people in the list, so the shares are 33,334, 33,333 and 33,333, which add up exactly. Percentages use the same rule: compute each share rounded down, then hand out what's left.

### Settling up

Split people into **debtors** (negative balance) and **creditors** (positive). Repeatedly match the person who owes the most with the person owed the most, and have one pay the other the smaller of the two amounts. Each payment clears at least one person, so with n people there are at most n − 1 payments. Finding the true minimum is NP-hard in general; this greedy rule is the standard interview answer and is what such apps do in practice.

## Design patterns used, and why

- **Strategy** for split types, so the ledger handles every expense the same way and new split types don't touch it.
- **Validation at the edge:** each split checks its own inputs, so an invalid expense never reaches the balances.

## The code

The tests split ₹1,000 three ways, check exact and percentage splits, reject invalid ones, and settle a group of four in three payments.


```go
package main

import (
	"errors"
	"fmt"
	"slices"
	"sort"
)

var ErrInvalid = errors.New("invalid split")

// Split decides how many paise each person owes.
type Split interface {
	Shares(total int64, people []string) ([]int64, error)
}

// spread hands out leftover paise one each, starting from the first person.
func spread(shares []int64, total int64) []int64 {
	var sum int64
	for _, s := range shares {
		sum += s
	}
	for i := 0; sum < total; i++ {
		shares[i]++
		sum++
	}
	return shares
}

type Equal struct{}

func (Equal) Shares(total int64, people []string) ([]int64, error) {
	shares := make([]int64, len(people))
	for i := range shares {
		shares[i] = total / int64(len(people))
	}
	return spread(shares, total), nil
}

type Exact struct{ Amounts []int64 }

func (e Exact) Shares(total int64, people []string) ([]int64, error) {
	var sum int64
	for _, a := range e.Amounts {
		sum += a
	}
	if len(e.Amounts) != len(people) || sum != total {
		return nil, ErrInvalid
	}
	return slices.Clone(e.Amounts), nil
}

type Percent struct{ Percents []int64 }

func (p Percent) Shares(total int64, people []string) ([]int64, error) {
	var sum int64
	for _, pc := range p.Percents {
		sum += pc
	}
	if len(p.Percents) != len(people) || sum != 100 {
		return nil, ErrInvalid
	}
	shares := make([]int64, len(people))
	for i, pc := range p.Percents {
		shares[i] = total * pc / 100
	}
	return spread(shares, total), nil
}

type Payment struct {
	From, To string
	Amount   int64
}

type Ledger struct{ balance map[string]int64 }

func NewLedger() *Ledger { return &Ledger{map[string]int64{}} }

func (l *Ledger) Add(payer string, total int64, people []string, split Split) error {
	shares, err := split.Shares(total, people)
	if err != nil {
		return err
	}
	l.balance[payer] += total
	for i, p := range people {
		l.balance[p] -= shares[i]
	}
	return nil
}

func (l *Ledger) Balance(p string) int64 { return l.balance[p] }

// Settle pairs the biggest debtor with the biggest creditor until everyone is even.
func (l *Ledger) Settle() []Payment {
	type acct struct {
		name string
		amt  int64
	}
	var owe, owed []acct
	for n, b := range l.balance {
		if b < 0 {
			owe = append(owe, acct{n, -b})
		} else if b > 0 {
			owed = append(owed, acct{n, b})
		}
	}
	byAmount := func(a []acct) {
		sort.Slice(a, func(i, j int) bool {
			if a[i].amt != a[j].amt {
				return a[i].amt > a[j].amt
			}
			return a[i].name < a[j].name
		})
	}
	var pays []Payment
	for len(owe) > 0 && len(owed) > 0 {
		byAmount(owe)
		byAmount(owed)
		m := min(owe[0].amt, owed[0].amt)
		pays = append(pays, Payment{owe[0].name, owed[0].name, m})
		owe[0].amt -= m
		owed[0].amt -= m
		if owe[0].amt == 0 {
			owe = owe[1:]
		}
		if owed[0].amt == 0 {
			owed = owed[1:]
		}
	}
	return pays
}

// --- tests ---
func main() {
	l := NewLedger()
	flat := []string{"asha", "ravi", "meera"}
	l.Add("asha", 100_000, flat, Equal{})
	if l.Balance("asha") != 66_666 || l.Balance("ravi") != -33_333 || l.Balance("meera") != -33_333 {
		panic("asha owes 33,334 of her own bill; the others 33,333 each")
	}

	if _, err := (Exact{[]int64{500, 400}}).Shares(1000, []string{"a", "b"}); !errors.Is(err, ErrInvalid) {
		panic("exact amounts must add up")
	}
	if _, err := (Percent{[]int64{50, 40}}).Shares(1000, []string{"a", "b"}); !errors.Is(err, ErrInvalid) {
		panic("percentages must make 100")
	}
	if s, _ := (Percent{[]int64{50, 25, 25}}).Shares(1001, flat); !slices.Equal(s, []int64{501, 250, 250}) {
		panic(fmt.Sprint(s))
	}

	g := NewLedger()
	four := []string{"a", "b", "c", "d"}
	g.Add("a", 40_000, four, Equal{}) // each owes 10,000
	g.Add("b", 20_000, four, Exact{[]int64{0, 0, 15_000, 5_000}})
	g.Add("d", 10_000, []string{"c", "d"}, Percent{[]int64{60, 40}})
	if g.Balance("a") != 30_000 || g.Balance("b") != 10_000 || g.Balance("c") != -31_000 || g.Balance("d") != -9_000 {
		panic("balances")
	}
	want := []Payment{{"c", "a", 30_000}, {"d", "b", 9_000}, {"c", "b", 1_000}}
	if pays := g.Settle(); !slices.Equal(pays, want) {
		panic(fmt.Sprint(pays))
	}
	fmt.Println("ok")
}
```

```javascript
// Hands out leftover paise one each, starting from the first person.
const spread = (shares, total) => {
  let left = total - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i++, left--) shares[i]++;
  return shares;
};

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// Each split type has shares(total, people) -> paise owed by each person.
const equal = () => ({
  shares: (total, people) => spread(people.map(() => Math.floor(total / people.length)), total),
});
const exact = (amounts) => ({
  shares(total, people) {
    if (amounts.length !== people.length || sum(amounts) !== total) throw new RangeError('invalid split');
    return [...amounts];
  },
});
const percent = (percents) => ({
  shares(total, people) {
    if (percents.length !== people.length || sum(percents) !== 100) throw new RangeError('invalid split');
    return spread(percents.map((p) => Math.floor((total * p) / 100)), total);
  },
});

class Ledger {
  #balance = new Map();

  add(payer, total, people, split) {
    const shares = split.shares(total, people); // throws before anything changes
    this.#change(payer, total);
    people.forEach((p, i) => this.#change(p, -shares[i]));
  }

  balance(p) {
    return this.#balance.get(p) ?? 0;
  }

  #change(p, amount) {
    this.#balance.set(p, this.balance(p) + amount);
  }

  // Pairs the biggest debtor with the biggest creditor until everyone is even.
  settle() {
    const owe = [], owed = [];
    for (const [name, b] of this.#balance) {
      if (b < 0) owe.push({ name, amt: -b });
      else if (b > 0) owed.push({ name, amt: b });
    }
    const byAmount = (a, b) => b.amt - a.amt || a.name.localeCompare(b.name);
    const pays = [];
    while (owe.length && owed.length) {
      owe.sort(byAmount);
      owed.sort(byAmount);
      const m = Math.min(owe[0].amt, owed[0].amt);
      pays.push({ from: owe[0].name, to: owed[0].name, amount: m });
      owe[0].amt -= m;
      owed[0].amt -= m;
      if (owe[0].amt === 0) owe.shift();
      if (owed[0].amt === 0) owed.shift();
    }
    return pays;
  }
}

// --- tests ---
const l = new Ledger();
const flat = ['asha', 'ravi', 'meera'];
l.add('asha', 100_000, flat, equal());
if ([l.balance('asha'), l.balance('ravi'), l.balance('meera')].join() !== '66666,-33333,-33333') {
  throw new Error('asha owes 33,334 of her own bill; the others 33,333 each');
}
for (const bad of [exact([500, 400]), percent([50, 40])]) {
  let threw = false;
  try {
    l.add('a', 1000, ['a', 'b'], bad);
  } catch {
    threw = true;
  }
  if (!threw || l.balance('a') !== 0) throw new Error('invalid splits are rejected and change nothing');
}
if (percent([50, 25, 25]).shares(1001, flat).join() !== '501,250,250') throw new Error('percent rounding');

const g = new Ledger();
const four = ['a', 'b', 'c', 'd'];
g.add('a', 40_000, four, equal()); // each owes 10,000
g.add('b', 20_000, four, exact([0, 0, 15_000, 5_000]));
g.add('d', 10_000, ['c', 'd'], percent([60, 40]));
if (four.map((p) => g.balance(p)).join() !== '30000,10000,-31000,-9000') throw new Error('balances');
const pays = g.settle().map((p) => `${p.from}->${p.to}:${p.amount}`).join();
if (pays !== 'c->a:30000,d->b:9000,c->b:1000') throw new Error(pays);
console.log('ok');
```

```python
from abc import ABC, abstractmethod


class InvalidSplit(ValueError):
    pass


def spread(shares, total):
    """Hands out leftover paise one each, starting from the first person."""
    for i in range(total - sum(shares)):
        shares[i] += 1
    return shares


class Split(ABC):
    @abstractmethod
    def shares(self, total, people): ...


class Equal(Split):
    def shares(self, total, people):
        return spread([total // len(people)] * len(people), total)


class Exact(Split):
    def __init__(self, amounts):
        self.amounts = amounts

    def shares(self, total, people):
        if len(self.amounts) != len(people) or sum(self.amounts) != total:
            raise InvalidSplit("amounts must add up to the total")
        return list(self.amounts)


class Percent(Split):
    def __init__(self, percents):
        self.percents = percents

    def shares(self, total, people):
        if len(self.percents) != len(people) or sum(self.percents) != 100:
            raise InvalidSplit("percentages must add up to 100")
        return spread([total * p // 100 for p in self.percents], total)


class Ledger:
    def __init__(self):
        self._balance = {}

    def add(self, payer, total, people, split):
        shares = split.shares(total, people)  # raises before anything changes
        self._change(payer, total)
        for person, share in zip(people, shares):
            self._change(person, -share)

    def balance(self, person):
        return self._balance.get(person, 0)

    def _change(self, person, amount):
        self._balance[person] = self.balance(person) + amount

    def settle(self):
        """Pairs the biggest debtor with the biggest creditor until everyone is even."""
        owe = [[-b, n] for n, b in self._balance.items() if b < 0]
        owed = [[b, n] for n, b in self._balance.items() if b > 0]
        key = lambda x: (-x[0], x[1])
        pays = []
        while owe and owed:
            owe.sort(key=key)
            owed.sort(key=key)
            m = min(owe[0][0], owed[0][0])
            pays.append((owe[0][1], owed[0][1], m))
            owe[0][0] -= m
            owed[0][0] -= m
            if owe[0][0] == 0:
                owe.pop(0)
            if owed[0][0] == 0:
                owed.pop(0)
        return pays

# --- tests ---
l = Ledger()
flat = ["asha", "ravi", "meera"]
l.add("asha", 100_000, flat, Equal())
assert [l.balance(p) for p in flat] == [66_666, -33_333, -33_333]
for bad in (Exact([500, 400]), Percent([50, 40])):
    try:
        l.add("a", 1000, ["a", "b"], bad)
        raise AssertionError("invalid split accepted")
    except InvalidSplit:
        assert l.balance("a") == 0
assert Percent([50, 25, 25]).shares(1001, flat) == [501, 250, 250]

g = Ledger()
four = ["a", "b", "c", "d"]
g.add("a", 40_000, four, Equal())  # each owes 10,000
g.add("b", 20_000, four, Exact([0, 0, 15_000, 5_000]))
g.add("d", 10_000, ["c", "d"], Percent([60, 40]))
assert [g.balance(p) for p in four] == [30_000, 10_000, -31_000, -9_000]
assert g.settle() == [("c", "a", 30_000), ("d", "b", 9_000), ("c", "b", 1_000)]
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class InvalidSplit extends IllegalArgumentException {
    InvalidSplit(String msg) { super(msg); }
}

interface Split {
    long[] shares(long total, List<String> people);

    /** Hands out leftover paise one each, starting from the first person. */
    static long[] spread(long[] shares, long total) {
        long left = total - Arrays.stream(shares).sum();
        for (int i = 0; left > 0; i++, left--) shares[i]++;
        return shares;
    }
}

class Equal implements Split {
    public long[] shares(long total, List<String> people) {
        long[] s = new long[people.size()];
        Arrays.fill(s, total / people.size());
        return Split.spread(s, total);
    }
}

class Exact implements Split {
    private final long[] amounts;
    Exact(long... amounts) { this.amounts = amounts; }
    public long[] shares(long total, List<String> people) {
        if (amounts.length != people.size() || Arrays.stream(amounts).sum() != total) {
            throw new InvalidSplit("amounts must add up to the total");
        }
        return amounts.clone();
    }
}

class Percent implements Split {
    private final long[] percents;
    Percent(long... percents) { this.percents = percents; }
    public long[] shares(long total, List<String> people) {
        if (percents.length != people.size() || Arrays.stream(percents).sum() != 100) {
            throw new InvalidSplit("percentages must add up to 100");
        }
        long[] s = new long[percents.length];
        for (int i = 0; i < s.length; i++) s[i] = total * percents[i] / 100;
        return Split.spread(s, total);
    }
}

record Payment(String from, String to, long amount) {}

class Ledger {
    private final Map<String, Long> balance = new HashMap<>();

    void add(String payer, long total, List<String> people, Split split) {
        long[] shares = split.shares(total, people); // throws before anything changes
        balance.merge(payer, total, Long::sum);
        for (int i = 0; i < shares.length; i++) balance.merge(people.get(i), -shares[i], Long::sum);
    }

    long balance(String p) { return balance.getOrDefault(p, 0L); }

    /** Pairs the biggest debtor with the biggest creditor until everyone is even. */
    List<Payment> settle() {
        List<long[]> owe = new ArrayList<>(), owed = new ArrayList<>();
        List<String> names = new ArrayList<>(balance.keySet());
        for (int i = 0; i < names.size(); i++) {
            long b = balance.get(names.get(i));
            if (b < 0) owe.add(new long[] {-b, i});
            else if (b > 0) owed.add(new long[] {b, i});
        }
        Comparator<long[]> byAmount = Comparator.<long[]>comparingLong(x -> -x[0])
            .thenComparing(x -> names.get((int) x[1]));
        List<Payment> pays = new ArrayList<>();
        while (!owe.isEmpty() && !owed.isEmpty()) {
            owe.sort(byAmount);
            owed.sort(byAmount);
            long m = Math.min(owe.get(0)[0], owed.get(0)[0]);
            pays.add(new Payment(names.get((int) owe.get(0)[1]), names.get((int) owed.get(0)[1]), m));
            owe.get(0)[0] -= m;
            owed.get(0)[0] -= m;
            if (owe.get(0)[0] == 0) owe.remove(0);
            if (owed.get(0)[0] == 0) owed.remove(0);
        }
        return pays;
    }
}

// --- tests ---
class Main {
    static void check(boolean ok, String what) { if (!ok) throw new RuntimeException(what); }

    public static void main(String[] args) {
        Ledger l = new Ledger();
        List<String> flat = List.of("asha", "ravi", "meera");
        l.add("asha", 100_000, flat, new Equal());
        check(l.balance("asha") == 66_666 && l.balance("ravi") == -33_333 && l.balance("meera") == -33_333, "equal");
        for (Split bad : List.of(new Exact(500, 400), new Percent(50, 40))) {
            try {
                l.add("a", 1000, List.of("a", "b"), bad);
                check(false, "invalid split accepted");
            } catch (InvalidSplit expected) {
                check(l.balance("a") == 0, "nothing changed");
            }
        }
        check(Arrays.equals(new Percent(50, 25, 25).shares(1001, flat), new long[] {501, 250, 250}), "percent");

        Ledger g = new Ledger();
        List<String> four = List.of("a", "b", "c", "d");
        g.add("a", 40_000, four, new Equal()); // each owes 10,000
        g.add("b", 20_000, four, new Exact(0, 0, 15_000, 5_000));
        g.add("d", 10_000, List.of("c", "d"), new Percent(60, 40));
        check(g.balance("a") == 30_000 && g.balance("b") == 10_000
            && g.balance("c") == -31_000 && g.balance("d") == -9_000, "balances");
        check(g.settle().equals(List.of(
            new Payment("c", "a", 30_000), new Payment("d", "b", 9_000), new Payment("c", "b", 1_000))), "settle");
        System.out.println("ok");
    }
}
```

## How the code works

**Splits return whole paise that add up.** `Equal` gives everyone `total / n` rounded down, then `spread` hands the leftover paise out one at a time from the first person. `Percent` does the same with `total × percent / 100`. `Exact` doesn't round at all; it rejects amounts that don't add up. Every split's shares sum to the total, so the ledger's balances always sum to zero.

**Rejected before anything changes.** `add` asks the split for shares first. An invalid split throws there, before any balance is touched, so a bad expense can't leave the ledger half-updated. The tests check that a rejected split leaves balances unchanged.

**Balances, not pairwise debts.** The payer's balance goes up by the total; each person's goes down by their share. The payer is usually also one of the people, so in the ₹1,000 bill Asha ends at +666.66: she paid 1,000 and owes 333.34 of it herself.

**Settling greedily.** `settle` sorts debtors and creditors by amount (ties by name, so the result is repeatable) and pairs the largest of each.

## A walk through settling up

Three expenses among a, b, c, d (amounts in rupees):

| Expense | Effect on balances |
|---|---|
| a pays 400, split equally | a +300, b −100, c −100, d −100 |
| b pays 200: c owes 150, d owes 50 | b +200, c −150, d −50 |
| d pays 100: c 60%, d 40% | d +60, c −60 |
| **Net** | **a +300, b +100, c −310, d −90** |

| Step | Biggest debtor | Biggest creditor | Payment |
|---|---|---|---|
| 1 | c owes 310 | a is owed 300 | c pays a 300 |
| 2 | d owes 90 | b is owed 100 | d pays b 90 |
| 3 | c owes 10 | b is owed 10 | c pays b 10 |

Three payments settle four people, instead of one for every pair that ever shared a bill.

## Complexity

Adding an expense is O(k) for k people in it. Settling with n people sorts each round, so it's O(n² log n) as written; using two max-heaps makes it O(n log n). Groups are small, so either is instant.

## Extensions and follow-ups

### "Split by shares: 2 for adults, 1 for children"

A `Shares` split computes `total × weight / total_weight` per person and uses `spread` for the leftover. The ledger doesn't change.

### "Show who owes whom, not just net totals"

Keep the per-expense records alongside the balances and compute pairwise totals for display. Balances remain the source of truth for settling.

### "Edit or delete an expense"

Store expenses and apply the reverse of an expense's effect when it's deleted, then the new one. Or recompute balances from the stored list, which is simpler and cheap for a group's history.

### "Many people adding expenses at once"

Put a lock around `add` (each one changes several balances, which must change together), or store expenses in a database and update balances in one transaction.

## Questions interviewers ask

- **How do you split ₹100 three ways?** In paise: 3,334, 3,333, 3,333; leftover paise go to people in a fixed order.
- **Why store net balances?** One number per person is enough to settle, and they always sum to zero.
- **How do you minimise payments?** Repeatedly pair the largest debtor with the largest creditor; at most n − 1 payments. The exact minimum is NP-hard.
- **Where does the strategy pattern fit?** Each split type implements `shares`; the ledger treats them all the same.
- **How do you stop a bad expense corrupting balances?** Validate and compute all shares before changing any balance.

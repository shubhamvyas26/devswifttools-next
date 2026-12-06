---
title: Strategy pattern
summary: >-
  Swap one way of doing a job for another without touching the code that
  uses it: a shipping-cost function that grew an if-statement per
  carrier, rebuilt around an interface with one class per rule.
status: published
updated: '2026-12-07'
level: beginner
---
## The change request

An online shop works out shipping costs in one function. It started with one carrier. Then a second carrier arrived, then free shipping over a threshold, then a weekend surcharge for express. Each change added a branch:

```python
def shipping_cost(order, method):
    if method == "standard":
        cost = 4.99
    elif method == "express":
        cost = 9.99 + (3.00 if order["weekend"] else 0)
    elif method == "free_over_50":
        cost = 0 if order["total"] >= 50 else 4.99
    else:
        raise ValueError(method)
    return round(cost, 2)

# --- tests ---
assert shipping_cost({"total": 20, "weekend": False}, "standard") == 4.99
assert shipping_cost({"total": 20, "weekend": True}, "express") == 12.99
assert shipping_cost({"total": 60, "weekend": False}, "free_over_50") == 0
print("ok")
```

Now marketing wants a "same-day" rule that only applies in some cities, and a test fails in "standard" every time someone edits "express", because they share one function. Every new rule means opening the same function, re-testing every branch, and hoping nothing else changed.

## The pattern

The **strategy pattern** puts each way of doing a job behind a common interface, one class (or function) per way. The code that needs the job done, the **context**, holds a strategy and calls it, without knowing which one it has. Adding a rule means adding a class; the context and the other rules don't change.

```text
Checkout ──uses──▶ ShippingRule (interface: cost(order))
                        ▲          ▲            ▲
                   Standard     Express     FreeOver(threshold)
```

This is the "open for extension, closed for modification" idea from [SOLID](/learn/lld/solid-principles) in its most common form.

## The code

Each rule is a small class with a `cost(order)` method. `Checkout` receives a rule and uses it. The tests also add a brand-new rule, `SameDay`, **without changing** `Checkout` or any existing rule.


```go
package main

import (
	"fmt"
	"math"
)

type Order struct {
	Total   float64
	Weekend bool
	City    string
}

// ShippingRule is the strategy interface.
type ShippingRule interface {
	Cost(o Order) float64
}

type Standard struct{}

func (Standard) Cost(Order) float64 { return 4.99 }

type Express struct{}

func (Express) Cost(o Order) float64 {
	if o.Weekend {
		return 12.99
	}
	return 9.99
}

type FreeOver struct{ Threshold float64 }

func (f FreeOver) Cost(o Order) float64 {
	if o.Total >= f.Threshold {
		return 0
	}
	return 4.99
}

// Checkout is the context: it uses a rule without knowing which one.
type Checkout struct{ Rule ShippingRule }

func (c Checkout) Total(o Order) float64 {
	return math.Round((o.Total+c.Rule.Cost(o))*100) / 100
}

// --- tests ---
// A new rule, added without editing anything above.
type SameDay struct{ Cities map[string]bool }

func (s SameDay) Cost(o Order) float64 {
	if s.Cities[o.City] {
		return 14.99
	}
	return 19.99
}

func main() {
	o := Order{Total: 20, City: "Pune"}
	weekend := Order{Total: 20, Weekend: true}
	checks := []struct {
		rule ShippingRule
		o    Order
		want float64
	}{
		{Standard{}, o, 24.99},
		{Express{}, weekend, 32.99},
		{FreeOver{50}, Order{Total: 60}, 60},
		{FreeOver{50}, o, 24.99},
		{SameDay{map[string]bool{"Pune": true}}, o, 34.99},
		{SameDay{map[string]bool{}}, o, 39.99},
	}
	for i, c := range checks {
		if got := (Checkout{c.rule}).Total(c.o); got != c.want {
			panic(fmt.Sprintf("check %d: got %v", i, got))
		}
	}
	fmt.Println("ok")
}
```

```javascript
// Each rule is an object with cost(order); that shape is the strategy "interface".
const standard = { cost: () => 4.99 };
const express = { cost: (o) => (o.weekend ? 12.99 : 9.99) };
const freeOver = (threshold) => ({ cost: (o) => (o.total >= threshold ? 0 : 4.99) });

// The context: uses whatever rule it is given.
class Checkout {
  constructor(rule) {
    this.rule = rule;
  }
  total(order) {
    return Math.round((order.total + this.rule.cost(order)) * 100) / 100;
  }
}

// --- tests ---
// A new rule, added without editing anything above.
const sameDay = (cities) => ({ cost: (o) => (cities.has(o.city) ? 14.99 : 19.99) });

const o = { total: 20, weekend: false, city: 'Pune' };
const checks = [
  [standard, o, 24.99],
  [express, { ...o, weekend: true }, 32.99],
  [freeOver(50), { ...o, total: 60 }, 60],
  [freeOver(50), o, 24.99],
  [sameDay(new Set(['Pune'])), o, 34.99],
  [sameDay(new Set()), o, 39.99],
];
for (const [rule, order, want] of checks) {
  const got = new Checkout(rule).total(order);
  if (got !== want) throw new Error(`got ${got}, want ${want}`);
}
console.log('ok');
```

```python
from dataclasses import dataclass
from typing import Protocol


@dataclass
class Order:
    total: float
    weekend: bool = False
    city: str = ""


class ShippingRule(Protocol):
    def cost(self, order: Order) -> float: ...


class Standard:
    def cost(self, order):
        return 4.99


class Express:
    def cost(self, order):
        return 12.99 if order.weekend else 9.99


class FreeOver:
    def __init__(self, threshold):
        self.threshold = threshold

    def cost(self, order):
        return 0 if order.total >= self.threshold else 4.99


class Checkout:
    def __init__(self, rule: ShippingRule):
        self.rule = rule

    def total(self, order):
        return round(order.total + self.rule.cost(order), 2)

# --- tests ---
class SameDay:  # a new rule, added without editing anything above
    def __init__(self, cities):
        self.cities = cities

    def cost(self, order):
        return 14.99 if order.city in self.cities else 19.99

o = Order(total=20, city="Pune")
CHECKS = [
    (Standard(), o, 24.99),
    (Express(), Order(total=20, weekend=True), 32.99),
    (FreeOver(50), Order(total=60), 60),
    (FreeOver(50), o, 24.99),
    (SameDay({"Pune"}), o, 34.99),
    (SameDay(set()), o, 39.99),
]
for rule, order, want in CHECKS:
    assert Checkout(rule).total(order) == want, (rule, want)
print("ok")
```

```java
import java.util.Set;

record Order(double total, boolean weekend, String city) {}

// The strategy interface.
interface ShippingRule {
    double cost(Order o);
}

class Standard implements ShippingRule {
    public double cost(Order o) { return 4.99; }
}

class Express implements ShippingRule {
    public double cost(Order o) { return o.weekend() ? 12.99 : 9.99; }
}

class FreeOver implements ShippingRule {
    private final double threshold;
    FreeOver(double threshold) { this.threshold = threshold; }
    public double cost(Order o) { return o.total() >= threshold ? 0 : 4.99; }
}

// The context.
class Checkout {
    private final ShippingRule rule;
    Checkout(ShippingRule rule) { this.rule = rule; }
    double total(Order o) { return Math.round((o.total() + rule.cost(o)) * 100) / 100.0; }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        // A new rule, added without editing anything above; a lambda works because
        // ShippingRule has exactly one method.
        Set<String> cities = Set.of("Pune");
        ShippingRule sameDay = o -> cities.contains(o.city()) ? 14.99 : 19.99;

        Order o = new Order(20, false, "Pune");
        Object[][] checks = {
            {new Standard(), o, 24.99},
            {new Express(), new Order(20, true, ""), 32.99},
            {new FreeOver(50), new Order(60, false, ""), 60.0},
            {new FreeOver(50), o, 24.99},
            {sameDay, o, 34.99},
            {sameDay, new Order(20, false, "Delhi"), 39.99},
        };
        for (Object[] c : checks) {
            double got = new Checkout((ShippingRule) c[0]).total((Order) c[1]);
            if (got != (double) c[2]) throw new RuntimeException("got " + got);
        }
        System.out.println("ok");
    }
}
```

## How the code works

Every rule answers the same question, `cost(order)`, so `Checkout` can hold any of them. It never checks which rule it has; there is no `if method == ...` left anywhere. The rule is **passed in** when the checkout is created, so the caller (or a configuration file, or an A/B test) decides which rule applies.

In languages with first-class functions, a strategy doesn't have to be a class. The JavaScript tab uses plain objects, and the Java tab writes `SameDay` as a lambda, because an interface with one method can be implemented by one. A Python function would work just as well as an object with a `cost` method. Use a class when the strategy needs its own settings (like `FreeOver`'s threshold) or several methods.

`FreeOver(50)` shows a strategy carrying configuration: the same class makes "free over 50" and "free over 100" rules, so they're values, not code.

## When not to use it

- **Two cases that will never grow.** An `if` with two branches is clearer than an interface and two classes.
- **Rules that need most of the context's internals.** If every strategy reaches into the context's private data, the boundary is in the wrong place.
- **When a lookup table is enough.** If the rules differ only in numbers (a price per carrier), a dictionary of numbers beats a class per carrier.

## Related patterns

- **State** looks the same in code, but the object **swaps its own** strategy as its situation changes, instead of the caller choosing one.
- **Template method** fixes the steps of an algorithm in a base class and lets subclasses fill some in; strategy replaces the whole algorithm by composition rather than inheritance.
- **Decorator** wraps a strategy to add behaviour, such as the parking lot's "first 30 minutes free" rule wrapping a fee policy.

## Questions interviewers ask

- **What problem does the strategy pattern solve?** Choosing between interchangeable algorithms without `if`/`else` chains in the code that uses them.
- **How is it different from the state pattern?** The caller picks a strategy; a state object changes itself as the situation changes.
- **Can a strategy be just a function?** Yes, in languages with first-class functions; use a class when it needs settings or several methods.
- **How does it relate to SOLID?** It's open/closed in practice: new behaviour is a new class, not an edit.
- **Where have you seen it?** Payment methods, pricing rules, sorting comparators, compression formats, retry policies.

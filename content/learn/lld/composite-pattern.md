---
title: Composite pattern
summary: >-
  Treat a single item and a group of items the same way: a shop's
  pricing code that broke when bundles started containing other bundles,
  rebuilt as a tree where products and bundles share one interface.
status: published
updated: '2026-12-07'
level: intermediate
---
## The bug

A shop sells products and **bundles**: a "starter kit" is a keyboard and a mouse at 10% off. The cart's pricing code handled both:

```python
def price(item):
    if item["type"] == "product":
        return item["price"]
    # a bundle: add up its products, then apply the discount
    total = sum(p["price"] for p in item["items"])
    return round(total * (1 - item["discount"]), 2)

# --- tests ---
kit = {"type": "bundle", "discount": 0.10,
       "items": [{"type": "product", "price": 50}, {"type": "product", "price": 30}]}
assert price(kit) == 72.0
print("ok")
```

Then marketing made a "home office" bundle that contains the starter kit and a monitor. `p["price"]` failed on the kit, because bundles don't have a `price` key. The quick fix, another `if` inside the loop, handles one level of nesting; a bundle inside a bundle inside a bundle breaks it again. The code was written for a flat list, but the data is a **tree**.

## The pattern

The **composite pattern** gives single items (**leaves**) and groups (**composites**) the same interface. A composite holds children of that interface and answers each question by asking its children and combining their answers. Callers never check which kind they have, and nesting works to any depth because a composite's child can itself be a composite.

![Tree: the home office bundle, 5 percent off, contains a starter kit bundle, 10 percent off, holding a keyboard at 50 and a mouse at 30, plus a monitor at 200; price() on any node asks its children and applies its own discount](/diagrams/lld/composite-pattern.svg)

Every node answers `price()` and `count()`. A product returns its own values; a bundle sums its children and applies its discount.

## The code

The tests price a product, a flat bundle, and the nested bundle, and count the products inside.


```go
package main

import (
	"fmt"
	"math"
)

// Item is the shared interface for products and bundles.
type Item interface {
	Price() float64
	Count() int
}

type Product struct {
	Name string
	Cost float64
}

func (p Product) Price() float64 { return p.Cost }
func (p Product) Count() int     { return 1 }

type Bundle struct {
	Name     string
	Discount float64
	Items    []Item // products or other bundles
}

func (b Bundle) Price() float64 {
	total := 0.0
	for _, it := range b.Items {
		total += it.Price()
	}
	return math.Round(total*(1-b.Discount)*100) / 100
}

func (b Bundle) Count() int {
	n := 0
	for _, it := range b.Items {
		n += it.Count()
	}
	return n
}

// --- tests ---
func main() {
	kit := Bundle{"starter kit", 0.10, []Item{Product{"keyboard", 50}, Product{"mouse", 30}}}
	office := Bundle{"home office", 0.05, []Item{kit, Product{"monitor", 200}}}

	checks := []struct {
		item  Item
		price float64
		count int
	}{
		{Product{"monitor", 200}, 200, 1},
		{kit, 72, 2},
		{office, 258.4, 3}, // (72 + 200) * 0.95
		{Bundle{"empty", 0.5, nil}, 0, 0},
	}
	for _, c := range checks {
		if c.item.Price() != c.price || c.item.Count() != c.count {
			panic(fmt.Sprint(c.item, c.item.Price(), c.item.Count()))
		}
	}
	fmt.Println("ok")
}
```

```javascript
class Product {
  constructor(name, cost) {
    this.name = name;
    this.cost = cost;
  }
  price() {
    return this.cost;
  }
  count() {
    return 1;
  }
}

class Bundle {
  constructor(name, discount, items) {
    this.name = name;
    this.discount = discount;
    this.items = items; // products or other bundles
  }
  price() {
    const total = this.items.reduce((sum, it) => sum + it.price(), 0);
    return Math.round(total * (1 - this.discount) * 100) / 100;
  }
  count() {
    return this.items.reduce((n, it) => n + it.count(), 0);
  }
}

// --- tests ---
const kit = new Bundle('starter kit', 0.1, [new Product('keyboard', 50), new Product('mouse', 30)]);
const office = new Bundle('home office', 0.05, [kit, new Product('monitor', 200)]);
const checks = [
  [new Product('monitor', 200), 200, 1],
  [kit, 72, 2],
  [office, 258.4, 3], // (72 + 200) * 0.95
  [new Bundle('empty', 0.5, []), 0, 0],
];
for (const [item, price, count] of checks) {
  if (item.price() !== price || item.count() !== count) throw new Error(`${item.name}: ${item.price()} ${item.count()}`);
}
console.log('ok');
```

```python
class Product:
    def __init__(self, name, cost):
        self.name, self.cost = name, cost

    def price(self):
        return self.cost

    def count(self):
        return 1


class Bundle:
    def __init__(self, name, discount, items):
        self.name, self.discount = name, discount
        self.items = items  # products or other bundles

    def price(self):
        return round(sum(it.price() for it in self.items) * (1 - self.discount), 2)

    def count(self):
        return sum(it.count() for it in self.items)

# --- tests ---
kit = Bundle("starter kit", 0.10, [Product("keyboard", 50), Product("mouse", 30)])
office = Bundle("home office", 0.05, [kit, Product("monitor", 200)])
for item, price, count in [
    (Product("monitor", 200), 200, 1),
    (kit, 72, 2),
    (office, 258.4, 3),  # (72 + 200) * 0.95
    (Bundle("empty", 0.5, []), 0, 0),
]:
    assert (item.price(), item.count()) == (price, count), (item.name, item.price(), item.count())
print("ok")
```

```java
import java.util.List;

// The shared interface for products and bundles.
interface Item {
    double price();
    int count();
}

record Product(String name, double cost) implements Item {
    public double price() { return cost; }
    public int count() { return 1; }
}

record Bundle(String name, double discount, List<Item> items) implements Item {
    public double price() {
        double total = items.stream().mapToDouble(Item::price).sum();
        return Math.round(total * (1 - discount) * 100) / 100.0;
    }
    public int count() { return items.stream().mapToInt(Item::count).sum(); }
}

// --- tests ---
class Main {
    static void check(Item item, double price, int count) {
        if (item.price() != price || item.count() != count) {
            throw new RuntimeException(item + ": " + item.price() + " " + item.count());
        }
    }

    public static void main(String[] args) {
        Bundle kit = new Bundle("starter kit", 0.10, List.of(new Product("keyboard", 50), new Product("mouse", 30)));
        Bundle office = new Bundle("home office", 0.05, List.of(kit, new Product("monitor", 200)));
        check(new Product("monitor", 200), 200, 1);
        check(kit, 72, 2);
        check(office, 258.4, 3); // (72 + 200) * 0.95
        check(new Bundle("empty", 0.5, List.of()), 0, 0);
        System.out.println("ok");
    }
}
```

## How the code works

`Bundle.price` doesn't know whether its children are products or bundles; it calls `price()` on each. When a child is a bundle, that call does the same thing one level down, so the work is a **recursion over the tree** that the objects do among themselves. Pricing the home office:

1. The starter kit asks the keyboard (50) and mouse (30), totals 80, and takes 10% off: **72**.
2. The home office adds the kit (72) and the monitor (200) to get 272, and takes 5% off: **258.40**.

Each node is visited once, so pricing is O(n) for n items in the tree. An empty bundle prices at 0 and counts 0 items, with no special case needed.

Rounding happens at each bundle, the way a shop would show each bundle's price; a real system would also keep money in whole paise or cents, as the [adapter lesson](/learn/lld/adapter-pattern) explains.

## Where you've seen it

- **File systems:** a folder's size is the sum of its files and sub-folders.
- **UI trees:** a panel lays out and draws its children, which may be panels.
- **Org charts and menus:** a team's headcount, a menu with sub-menus.
- **Expression trees:** `(2 + 3) * 4`, where each operator node evaluates its children.

## When not to use it

- **Flat data.** If groups never contain groups, a list and a loop are enough.
- **Leaves and groups need very different operations.** A shared interface forces awkward methods, such as `add_child` on a product. Keep child management on the composite only, as here, and keep the shared interface to what both genuinely do.
- **Very deep trees.** Recursion can overflow the stack on extremely deep nesting; walk such trees with an explicit stack instead.

## Related patterns

- **Decorator** also wraps objects of the same interface, but one inside another, to add behaviour; composite holds many children to combine their results.
- **Iterator** and **visitor** are common companions: one walks the tree, the other adds new operations to every node type.
- **Command:** a macro command holding a list of commands is a composite.

## Questions interviewers ask

- **What problem does composite solve?** Treating single items and groups the same, so code works on trees of any depth.
- **How does a composite answer a question?** It asks each child and combines the answers; children may be composites themselves.
- **Where should `add_child` live?** On the composite only, unless callers truly need to treat leaves and groups the same when building the tree.
- **What's the cost of computing a total?** O(n): every node is visited once.
- **Give a real example.** Folder sizes, UI layout trees, nested menus, expression evaluation.

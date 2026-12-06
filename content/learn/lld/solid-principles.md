---
title: SOLID principles
summary: >-
  Five rules for arranging classes so that changing one thing doesn't break five
  others, each with an everyday picture and a before-and-after example in four
  languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## Why code needs rules about its shape

Think of a bicycle. When the chain snaps, you buy a new chain and fit it. You don't throw the bike away, because the chain is a separate part that joins the rest in a standard way. Now imagine a bike welded into one solid lump of metal. Replacing the chain would mean cutting into the frame, and you might damage the brakes on the way.

Programs can be built either way. A program written as one big lump works fine on day one. Then someone asks for a change, and fixing one thing breaks two others, because everything is tangled together. SOLID is a set of five rules for building programs out of separate parts that join in standard ways, so a change stays in one place. Robert C. Martin collected the rules around the year 2000, and a few years later Michael Feathers arranged their first letters into the word SOLID.

The rules talk about classes, objects and interfaces, so here is what those words mean. A **class** is a plan for a kind of thing, such as "invoice", listing the data each one holds and what it can do. An **object** is one actual thing made from that plan, such as the invoice for order 1042. The things an object can do are its **methods**. An **interface** is a promise about methods with no code behind it: "anything that calls itself a Printer has a `print_page` method". A class that keeps that promise is said to implement the interface.

Each language spells interfaces a little differently. Java and Go have a keyword, `interface`. In Go a type implements an interface just by having the right methods, with no need to say so. C++ uses a class whose methods are all marked `= 0`, meaning "no code here, a subclass must supply it". Python uses a class built on `ABC` with methods marked `@abstractmethod`. JavaScript has no interfaces at all: any object that has the right methods is accepted, which people call duck typing ("if it quacks like a duck…"). The examples below show each style.

One more word: **inheritance**, where one class is declared a kind of another and gets its data and methods for free. A `Square` class that inherits from `Rectangle` is a subclass of it. Go has no inheritance, which matters for one of the rules.

Every example below comes in two parts in the same tab: the "before" code that breaks the rule, and the "after" code that keeps it. Read the before first and ask yourself what would go wrong when the program changes. Names in the text are the Python ones; the other tabs use each language's usual spelling, such as `printPage` for `print_page`.

## S: Single responsibility

Picture a small restaurant. The cook cooks, the waiter serves and the cashier takes the money. When the restaurant gets a new card machine, only the cashier needs to learn it. The cook carries on cooking. If one person did all three jobs, every change to any job would land on them, and a mistake learning the card machine could burn the dinner.

The rule says **a class should have one reason to change**. "One reason" means one kind of request, usually from one group of people. It doesn't mean one method.

Look at `InvoiceBefore` in the code below. It adds up the prices, turns the invoice into text and saves that text to a file. Three different people could ask for changes to it. The accountant wants a discount line in the total. The designer wants the layout to change. The operations team wants invoices saved in a database instead of a file. All three edits land in the same class, so a slip while changing the layout can break the totals. Testing the total also drags the file code along with it.

The "after" code splits it into three classes. `Invoice` holds the items and adds them up. `InvoicePrinter` turns an invoice into text. `InvoiceStore` saves text to a file. Each has one reason to change. The designer edits `InvoicePrinter` and can't touch the maths. The database switch replaces `InvoiceStore` and leaves the other two alone.

```go
package main

import (
	"fmt"
	"os"
	"strings"
)

type Item struct {
	Name  string
	Price int
}

// Before: one type adds up, formats and saves.
type InvoiceBefore struct {
	Items []Item
}

func (inv InvoiceBefore) Total() int {
	sum := 0
	for _, it := range inv.Items {
		sum += it.Price
	}
	return sum
}

func (inv InvoiceBefore) Text() string {
	var b strings.Builder
	for _, it := range inv.Items {
		fmt.Fprintf(&b, "%s: %d\n", it.Name, it.Price)
	}
	fmt.Fprintf(&b, "Total: %d", inv.Total())
	return b.String()
}

func (inv InvoiceBefore) Save(path string) error {
	return os.WriteFile(path, []byte(inv.Text()), 0o644)
}

// After: three types, each with one reason to change.
type Invoice struct {
	Items []Item
}

func (inv Invoice) Total() int {
	sum := 0
	for _, it := range inv.Items {
		sum += it.Price
	}
	return sum
}

type InvoicePrinter struct{}

func (InvoicePrinter) Text(inv Invoice) string {
	var b strings.Builder
	for _, it := range inv.Items {
		fmt.Fprintf(&b, "%s: %d\n", it.Name, it.Price)
	}
	fmt.Fprintf(&b, "Total: %d", inv.Total())
	return b.String()
}

type InvoiceStore struct{}

func (InvoiceStore) Save(text, path string) error {
	return os.WriteFile(path, []byte(text), 0o644)
}

// --- tests ---
func main() {
	dir, err := os.MkdirTemp("", "srp")
	if err != nil {
		panic(err)
	}
	defer os.RemoveAll(dir)
	items := []Item{{"pen", 3}, {"book", 12}}
	want := "pen: 3\nbook: 12\nTotal: 15"
	old := InvoiceBefore{items}
	if err := old.Save(dir + "/a.txt"); err != nil {
		panic(err)
	}
	inv := Invoice{items}
	if err := (InvoiceStore{}).Save(InvoicePrinter{}.Text(inv), dir+"/b.txt"); err != nil {
		panic(err)
	}
	for _, f := range []string{"a.txt", "b.txt"} {
		got, err := os.ReadFile(dir + "/" + f)
		if err != nil || string(got) != want {
			panic("text " + f)
		}
	}
	if old.Total() != 15 || inv.Total() != 15 || (InvoicePrinter{}).Text(Invoice{}) != "Total: 0" {
		panic("total")
	}
	fmt.Println("ok")
}
```

```javascript
const fs = require('node:fs');

// Before: one class adds up, formats and saves.
class InvoiceBefore {
  constructor(items) {
    this.items = items; // [name, price] pairs
  }

  total() {
    return this.items.reduce((sum, [, price]) => sum + price, 0);
  }

  toText() {
    const lines = this.items.map(([name, price]) => `${name}: ${price}`);
    return [...lines, `Total: ${this.total()}`].join('\n');
  }

  save(path) {
    fs.writeFileSync(path, this.toText());
  }
}

// After: three classes, each with one reason to change.
class Invoice {
  constructor(items) {
    this.items = items;
  }

  total() {
    return this.items.reduce((sum, [, price]) => sum + price, 0);
  }
}

class InvoicePrinter {
  toText(invoice) {
    const lines = invoice.items.map(([name, price]) => `${name}: ${price}`);
    return [...lines, `Total: ${invoice.total()}`].join('\n');
  }
}

class InvoiceStore {
  save(text, path) {
    fs.writeFileSync(path, text);
  }
}

// --- tests ---
const os = require('node:os');
const path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'srp-'));
const items = [['pen', 3], ['book', 12]];
const want = 'pen: 3\nbook: 12\nTotal: 15';
const old = new InvoiceBefore(items);
old.save(path.join(dir, 'a.txt'));
const inv = new Invoice(items);
new InvoiceStore().save(new InvoicePrinter().toText(inv), path.join(dir, 'b.txt'));
const ok = ['a.txt', 'b.txt'].every((f) => fs.readFileSync(path.join(dir, f), 'utf8') === want)
  && old.total() === 15 && inv.total() === 15 && new InvoicePrinter().toText(new Invoice([])) === 'Total: 0';
fs.rmSync(dir, { recursive: true });
if (!ok) throw new Error('failed');
console.log('ok');
```

```python
# Before: one class adds up, formats and saves.
class InvoiceBefore:
    def __init__(self, items):
        self.items = items  # (name, price) pairs

    def total(self):
        return sum(price for _, price in self.items)

    def to_text(self):
        lines = [f"{name}: {price}" for name, price in self.items]
        return "\n".join(lines + [f"Total: {self.total()}"])

    def save(self, path):
        with open(path, "w") as f:
            f.write(self.to_text())


# After: three classes, each with one reason to change.
class Invoice:
    def __init__(self, items):
        self.items = items

    def total(self):
        return sum(price for _, price in self.items)


class InvoicePrinter:
    def to_text(self, invoice):
        lines = [f"{name}: {price}" for name, price in invoice.items]
        return "\n".join(lines + [f"Total: {invoice.total()}"])


class InvoiceStore:
    def save(self, text, path):
        with open(path, "w") as f:
            f.write(text)

# --- tests ---
import os
import tempfile

items = [("pen", 3), ("book", 12)]
want = "pen: 3\nbook: 12\nTotal: 15"
with tempfile.TemporaryDirectory() as d:
    old = InvoiceBefore(items)
    old.save(os.path.join(d, "a.txt"))
    inv = Invoice(items)
    text = InvoicePrinter().to_text(inv)
    InvoiceStore().save(text, os.path.join(d, "b.txt"))
    for name in ("a.txt", "b.txt"):
        with open(os.path.join(d, name)) as f:
            assert f.read() == want, name
assert old.total() == inv.total() == 15
assert Invoice([]).total() == 0 and InvoicePrinter().to_text(Invoice([])) == "Total: 0"
print("ok")
```

```java
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

record Item(String name, int price) {}

// Before: one class adds up, formats and saves.
class InvoiceBefore {
    private final List<Item> items;

    InvoiceBefore(List<Item> items) {
        this.items = items;
    }

    int total() {
        int sum = 0;
        for (Item it : items) sum += it.price();
        return sum;
    }

    String toText() {
        List<String> lines = new ArrayList<>();
        for (Item it : items) lines.add(it.name() + ": " + it.price());
        lines.add("Total: " + total());
        return String.join("\n", lines);
    }

    void save(Path path) throws IOException {
        Files.writeString(path, toText());
    }
}

// After: three classes, each with one reason to change.
class Invoice {
    final List<Item> items;

    Invoice(List<Item> items) {
        this.items = items;
    }

    int total() {
        int sum = 0;
        for (Item it : items) sum += it.price();
        return sum;
    }
}

class InvoicePrinter {
    String toText(Invoice invoice) {
        List<String> lines = new ArrayList<>();
        for (Item it : invoice.items) lines.add(it.name() + ": " + it.price());
        lines.add("Total: " + invoice.total());
        return String.join("\n", lines);
    }
}

class InvoiceStore {
    void save(String text, Path path) throws IOException {
        Files.writeString(path, text);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws IOException {
        List<Item> items = List.of(new Item("pen", 3), new Item("book", 12));
        String want = "pen: 3\nbook: 12\nTotal: 15";
        Path dir = Files.createTempDirectory("srp");
        Path a = dir.resolve("a.txt"), b = dir.resolve("b.txt");
        InvoiceBefore old = new InvoiceBefore(items);
        old.save(a);
        Invoice inv = new Invoice(items);
        new InvoiceStore().save(new InvoicePrinter().toText(inv), b);
        if (!Files.readString(a).equals(want) || !Files.readString(b).equals(want)) throw new RuntimeException("text");
        if (old.total() != 15 || inv.total() != 15) throw new RuntimeException("total");
        if (!new InvoicePrinter().toText(new Invoice(List.of())).equals("Total: 0")) throw new RuntimeException("empty");
        Files.delete(a);
        Files.delete(b);
        Files.delete(dir);
        System.out.println("ok");
    }
}
```

Notice that `total` stayed inside `Invoice`. Adding up an invoice's own items is part of being an invoice, and it changes only when the accountant's rules change. Splitting it out as well would give us more classes without separating any more reasons to change.

The usual mistake with this rule is taking it too far and writing one class per method. Ask "who would ask me to change this?" If the answer is one group of people, it belongs together.

## O: Open for extension, closed for modification

Think of a games console that takes cartridges. When a new game comes out, you push its cartridge into the slot and play. Nobody opens the console and changes its circuits to make room for the new game. The console is closed: its insides stay exactly as they were. But it is open: any cartridge made to fit the slot adds something new.

The rule says **code should be open for extension but closed for modification**. You add new behaviour by adding new code, not by editing code that already works. Bertrand Meyer first wrote this rule down in 1988.

`final_price_before` in the code below works out a price with a chain of `if`s: students get 10% off, seniors 20%. When the shop adds a staff discount, someone must edit this function, and a slip there could break the student price that worked yesterday. Every new kind of discount means editing it again, retesting all the old ones, and the function grows longer each time.

In the "after" code, a discount is anything with an `apply` method that takes a price and returns the new one. `NoDiscount`, `PercentOff` and `AmountOff` each implement it, and `final_price` just calls `apply`. `AmountOff` stands for the discount that arrives later: it was added as a new class, and `final_price` was not edited at all.

```go
package main

import "fmt"

// Before: every new kind of discount means editing this function.
func FinalPriceBefore(cents int, customer string) int {
	switch customer {
	case "student":
		return cents * 90 / 100
	case "senior":
		return cents * 80 / 100
	}
	return cents
}

// After: each discount is its own type, and FinalPrice never changes.
type Discount interface {
	Apply(cents int) int
}

type NoDiscount struct{}

func (NoDiscount) Apply(cents int) int { return cents }

type PercentOff struct{ Percent int }

func (p PercentOff) Apply(cents int) int { return cents * (100 - p.Percent) / 100 }

// AmountOff was added later, without touching FinalPrice.
type AmountOff struct{ Off int }

func (a AmountOff) Apply(cents int) int { return max(0, cents-a.Off) }

func FinalPrice(cents int, d Discount) int {
	return d.Apply(cents)
}

// --- tests ---
func main() {
	cases := [][2]int{
		{FinalPriceBefore(2000, "student"), 1800},
		{FinalPriceBefore(2000, "senior"), 1600},
		{FinalPriceBefore(2000, "anyone"), 2000},
		{FinalPrice(2000, NoDiscount{}), 2000},
		{FinalPrice(2000, PercentOff{10}), 1800},
		{FinalPrice(2000, PercentOff{20}), 1600},
		{FinalPrice(2000, AmountOff{500}), 1500},
		{FinalPrice(300, AmountOff{500}), 0},
	}
	for k, c := range cases {
		if c[0] != c[1] {
			panic(fmt.Sprintf("case %d: got %d", k, c[0]))
		}
	}
	fmt.Println("ok")
}
```

```javascript
// Before: every new kind of discount means editing this function.
function finalPriceBefore(cents, customer) {
  if (customer === 'student') return Math.floor((cents * 90) / 100);
  if (customer === 'senior') return Math.floor((cents * 80) / 100);
  return cents;
}

// After: each discount is its own class, and finalPrice never changes.
// JavaScript has no interfaces: any object with an apply(cents) method is a discount.
class NoDiscount {
  apply(cents) {
    return cents;
  }
}

class PercentOff {
  constructor(percent) {
    this.percent = percent;
  }

  apply(cents) {
    return Math.floor((cents * (100 - this.percent)) / 100);
  }
}

class AmountOff { // added later, without touching finalPrice
  constructor(off) {
    this.off = off;
  }

  apply(cents) {
    return Math.max(0, cents - this.off);
  }
}

function finalPrice(cents, discount) {
  return discount.apply(cents);
}

// --- tests ---
const cases = [
  [finalPriceBefore(2000, 'student'), 1800],
  [finalPriceBefore(2000, 'senior'), 1600],
  [finalPriceBefore(2000, 'anyone'), 2000],
  [finalPrice(2000, new NoDiscount()), 2000],
  [finalPrice(2000, new PercentOff(10)), 1800],
  [finalPrice(2000, new PercentOff(20)), 1600],
  [finalPrice(2005, new PercentOff(10)), 1804],
  [finalPrice(2000, new AmountOff(500)), 1500],
  [finalPrice(300, new AmountOff(500)), 0],
];
cases.forEach(([got, want], k) => { if (got !== want) throw new Error(`case ${k}: got ${got}`); });
console.log('ok');
```

```python
from abc import ABC, abstractmethod


# Before: every new kind of discount means editing this function.
def final_price_before(cents, customer):
    if customer == "student":
        return cents * 90 // 100
    if customer == "senior":
        return cents * 80 // 100
    return cents


# After: each discount is its own class, and final_price never changes.
class Discount(ABC):
    @abstractmethod
    def apply(self, cents): ...


class NoDiscount(Discount):
    def apply(self, cents):
        return cents


class PercentOff(Discount):
    def __init__(self, percent):
        self.percent = percent

    def apply(self, cents):
        return cents * (100 - self.percent) // 100


class AmountOff(Discount):  # added later, without touching final_price
    def __init__(self, off):
        self.off = off

    def apply(self, cents):
        return max(0, cents - self.off)


def final_price(cents, discount):
    return discount.apply(cents)

# --- tests ---
assert final_price_before(2000, "student") == 1800
assert final_price_before(2000, "senior") == 1600
assert final_price_before(2000, "anyone") == 2000
assert final_price(2000, NoDiscount()) == 2000
assert final_price(2000, PercentOff(10)) == 1800
assert final_price(2000, PercentOff(20)) == 1600
assert final_price(2000, AmountOff(500)) == 1500
assert final_price(300, AmountOff(500)) == 0
print("ok")
```

```java
// Before: every new kind of discount means editing this method.
class PricingBefore {
    static int finalPrice(int cents, String customer) {
        if (customer.equals("student")) return cents * 90 / 100;
        if (customer.equals("senior")) return cents * 80 / 100;
        return cents;
    }
}

// After: each discount is its own class, and finalPrice never changes.
interface Discount {
    int apply(int cents);
}

class NoDiscount implements Discount {
    public int apply(int cents) {
        return cents;
    }
}

class PercentOff implements Discount {
    private final int percent;

    PercentOff(int percent) {
        this.percent = percent;
    }

    public int apply(int cents) {
        return cents * (100 - percent) / 100;
    }
}

class AmountOff implements Discount { // added later, without touching finalPrice
    private final int off;

    AmountOff(int off) {
        this.off = off;
    }

    public int apply(int cents) {
        return Math.max(0, cents - off);
    }
}

class Pricing {
    static int finalPrice(int cents, Discount discount) {
        return discount.apply(cents);
    }
}

// --- tests ---
class Main {
    static void check(boolean ok, String what) {
        if (!ok) throw new RuntimeException("failed: " + what);
    }

    public static void main(String[] args) {
        check(PricingBefore.finalPrice(2000, "student") == 1800, "student");
        check(PricingBefore.finalPrice(2000, "senior") == 1600, "senior");
        check(PricingBefore.finalPrice(2000, "anyone") == 2000, "anyone");
        check(Pricing.finalPrice(2000, new NoDiscount()) == 2000, "none");
        check(Pricing.finalPrice(2000, new PercentOff(10)) == 1800, "10%");
        check(Pricing.finalPrice(2000, new PercentOff(20)) == 1600, "20%");
        check(Pricing.finalPrice(2000, new AmountOff(500)) == 1500, "500 off");
        check(Pricing.finalPrice(300, new AmountOff(500)) == 0, "not below 0");
        System.out.println("ok");
    }
}
```

Prices here are whole numbers of cents, so 20.00 is 2000. That isn't part of the rule, but it is a good habit. Decimal numbers in computers, called floating-point numbers, can't hold values like 0.1 exactly, so adding prices picks up tiny errors, such as 0.1 + 0.2 coming out as 0.30000000000000004. Whole cents never have that problem. Dividing whole numbers drops the remainder in Python (`//`), Java, C++ and Go (`/`), so 10% off 20.05 gives 18.04, not 18.045. JavaScript's `/` keeps the fraction, so its version rounds down with `Math.floor` to match.

The trap here is building extension points for changes that never come. A single `if` for a single discount is fine. When the second and third kinds arrive and the chain keeps growing, that is the moment to switch to the "after" shape.

## L: Liskov substitution

When you rent a car, you expect the brake on the left and the accelerator on the right, whatever car you are given. A car with the two pedals swapped would still be a car, but your habits would crash it. Any car the company hands you has to work the way a car is expected to work.

The rule says **anywhere code uses a type, any subtype must work in its place without the code noticing**. Barbara Liskov described it in 1987, and it carries her name. "Without noticing" means more than "has the same methods". The subtype must also keep the same promises about what those methods do.

The classic example is the square and the rectangle. In maths, a square is a rectangle whose sides are equal, so making `SquareBefore` a subclass of `RectangleBefore` feels right. But `RectangleBefore` makes a promise: `set_width` changes the width and leaves the height alone. A square can't keep that promise, so `SquareBefore.set_width` changes both sides to stay square.

Now look at `stretch`. It was written for rectangles: set the width to 5, the height to 4, and the area must be 20. Hand it a `RectangleBefore` and it gets 20. Hand it a `SquareBefore`, which the language happily accepts because a square is a kind of rectangle, and setting the height to 4 also sets the width to 4. The area comes out as 16. Nothing crashed. The program just gave a wrong answer, which is worse, because nobody notices.

The "after" code removes the broken promise. `Shape` promises only `area`, which every shape can keep. `Rectangle` and `Square` are separate shapes with no parent-child link, and neither offers a way to set one side alone. Code that needs areas takes any `Shape`, and every shape gives the right answer.

```go
package main

import "fmt"

// Before: Go has no inheritance, but the same mistake happens through an
// interface: Square promises to be Resizable and can't keep the promise.
type Resizable interface {
	SetWidth(w int)
	SetHeight(h int)
	Area() int
}

type RectangleBefore struct{ W, H int }

func (r *RectangleBefore) SetWidth(w int)  { r.W = w }
func (r *RectangleBefore) SetHeight(h int) { r.H = h }
func (r *RectangleBefore) Area() int       { return r.W * r.H }

type SquareBefore struct{ Side int }

func (s *SquareBefore) SetWidth(w int)  { s.Side = w }
func (s *SquareBefore) SetHeight(h int) { s.Side = h }
func (s *SquareBefore) Area() int       { return s.Side * s.Side }

func Stretch(r Resizable) int {
	r.SetWidth(5)
	r.SetHeight(4)
	return r.Area() // 20 for a rectangle, 16 for a square
}

// After: shapes promise only what every shape can keep.
type Shape interface {
	Area() int
}

type Rectangle struct{ W, H int }

func (r Rectangle) Area() int { return r.W * r.H }

type Square struct{ Side int }

func (s Square) Area() int { return s.Side * s.Side }

func TotalArea(shapes []Shape) int {
	sum := 0
	for _, s := range shapes {
		sum += s.Area()
	}
	return sum
}

// --- tests ---
func main() {
	if Stretch(&RectangleBefore{1, 1}) != 20 || Stretch(&SquareBefore{1}) != 16 {
		panic("stretch")
	}
	if TotalArea([]Shape{Rectangle{5, 4}, Square{4}}) != 36 || TotalArea(nil) != 0 {
		panic("total")
	}
	fmt.Println("ok")
}
```

```javascript
// Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  setWidth(width) {
    this.width = width;
  }

  setHeight(height) {
    this.height = height;
  }

  area() {
    return this.width * this.height;
  }
}

class SquareBefore extends RectangleBefore {
  constructor(side) {
    super(side, side);
  }

  setWidth(width) {
    this.width = this.height = width;
  }

  setHeight(height) {
    this.width = this.height = height;
  }
}

function stretch(rect) {
  rect.setWidth(5);
  rect.setHeight(4);
  return rect.area(); // 20 for a rectangle, 16 for a square
}

// After: shapes promise only what every shape can keep.
class Rectangle {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  area() {
    return this.width * this.height;
  }
}

class Square {
  constructor(side) {
    this.side = side;
  }

  area() {
    return this.side * this.side;
  }
}

function totalArea(shapes) {
  return shapes.reduce((sum, s) => sum + s.area(), 0);
}

// --- tests ---
const ok = stretch(new RectangleBefore(1, 1)) === 20 && stretch(new SquareBefore(1)) === 16
  && totalArea([new Rectangle(5, 4), new Square(4)]) === 36 && totalArea([]) === 0;
if (!ok) throw new Error('failed');
console.log('ok');
```

```python
from abc import ABC, abstractmethod


# Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def set_width(self, width):
        self.width = width

    def set_height(self, height):
        self.height = height

    def area(self):
        return self.width * self.height


class SquareBefore(RectangleBefore):
    def __init__(self, side):
        super().__init__(side, side)

    def set_width(self, width):
        self.width = self.height = width

    def set_height(self, height):
        self.width = self.height = height


def stretch(rect):
    rect.set_width(5)
    rect.set_height(4)
    return rect.area()  # 20 for a rectangle, 16 for a square


# After: shapes promise only what every shape can keep.
class Shape(ABC):
    @abstractmethod
    def area(self): ...


class Rectangle(Shape):
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side * self.side


def total_area(shapes):
    return sum(s.area() for s in shapes)

# --- tests ---
assert stretch(RectangleBefore(1, 1)) == 20
assert stretch(SquareBefore(1)) == 16  # the broken promise
assert total_area([Rectangle(5, 4), Square(4)]) == 36
assert total_area([]) == 0
print("ok")
```

```java
import java.util.List;

// Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore {
    protected int width, height;

    RectangleBefore(int width, int height) {
        this.width = width;
        this.height = height;
    }

    void setWidth(int width) {
        this.width = width;
    }

    void setHeight(int height) {
        this.height = height;
    }

    int area() {
        return width * height;
    }
}

class SquareBefore extends RectangleBefore {
    SquareBefore(int side) {
        super(side, side);
    }

    @Override
    void setWidth(int width) {
        this.width = this.height = width;
    }

    @Override
    void setHeight(int height) {
        this.width = this.height = height;
    }
}

class Stretch {
    static int stretch(RectangleBefore rect) {
        rect.setWidth(5);
        rect.setHeight(4);
        return rect.area(); // 20 for a rectangle, 16 for a square
    }
}

// After: shapes promise only what every shape can keep.
interface Shape {
    int area();
}

record Rectangle(int width, int height) implements Shape {
    public int area() {
        return width * height;
    }
}

record Square(int side) implements Shape {
    public int area() {
        return side * side;
    }
}

class Shapes {
    static int totalArea(List<Shape> shapes) {
        int sum = 0;
        for (Shape s : shapes) sum += s.area();
        return sum;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        if (Stretch.stretch(new RectangleBefore(1, 1)) != 20) throw new RuntimeException("rect");
        if (Stretch.stretch(new SquareBefore(1)) != 16) throw new RuntimeException("square");
        if (Shapes.totalArea(List.of(new Rectangle(5, 4), new Square(4))) != 36) throw new RuntimeException("total");
        if (Shapes.totalArea(List.of()) != 0) throw new RuntimeException("empty");
        System.out.println("ok");
    }
}
```

Go has no inheritance, so its "before" code makes the same mistake a different way. It declares an interface, `Resizable`, with `SetWidth`, `SetHeight` and `Area`, and `SquareBefore` implements it. In Go, any type that implements an interface can stand in for it, so the rule applies in exactly the same way.

Three signs that a subtype breaks this rule: a method in the subtype throws "not supported", a method quietly does nothing, or calling code starts checking which exact type it was given before using it. Each one means the subtype can't keep a promise its parent makes. The next rule is often the cure.

## I: Interface segregation

Picture a job advert for a swimming-pool lifeguard that also says "must fly a plane and perform surgery". A strong swimmer who would be a perfect lifeguard can't honestly apply. To get the job they would have to tick boxes they can't do, and then everyone finds out on the first day a plane needs flying. Three short adverts, one per job, would let each person apply for exactly what they can do.

The rule says **no class should be forced to depend on methods it doesn't use**. In practice: prefer several small interfaces to one big one.

`MachineBefore` in the code below is that job advert. It demands `print_page`, `scan_page` and `fax`. A basic printer can only print, but to call itself a machine it must still supply the other two, so it fills them with code that throws an error. Now a caller holding a `MachineBefore` can't tell from its type whether `scan_page` will work. It finds out by crashing. That is also a broken promise of the kind the Liskov rule warns about.

The "after" code splits the big interface into `Printer` and `Scanner`. `BasicPrinter` implements only `Printer`. `OfficeMachine` implements both. `print_all` asks for a `Printer`, because printing is all it does, so it accepts either machine. A function that needs scanning asks for a `Scanner`, and a basic printer can't be passed to it by mistake. In Java, C++ and Go that mistake is caught before the program even runs. A fax interface would be one more small interface, and we left it out because neither machine here can fax.

```go
package main

import (
	"errors"
	"fmt"
	"slices"
)

// Before: one big interface makes a simple printer pretend it can scan and fax.
type MachineBefore interface {
	PrintPage(doc string) string
	ScanPage() (string, error)
	Fax(number, doc string) (string, error)
}

type BasicPrinterBefore struct{}

func (BasicPrinterBefore) PrintPage(doc string) string { return "printed " + doc }
func (BasicPrinterBefore) ScanPage() (string, error) {
	return "", errors.New("this printer can't scan")
}
func (BasicPrinterBefore) Fax(number, doc string) (string, error) {
	return "", errors.New("this printer can't fax")
}

// After: small interfaces, and each machine has only what it can do.
type Printer interface {
	PrintPage(doc string) string
}

type Scanner interface {
	ScanPage() string
}

type BasicPrinter struct{}

func (BasicPrinter) PrintPage(doc string) string { return "printed " + doc }

type OfficeMachine struct{}

func (OfficeMachine) PrintPage(doc string) string { return "printed " + doc }
func (OfficeMachine) ScanPage() string            { return "scanned page" }

func PrintAll(p Printer, docs []string) []string {
	out := make([]string, 0, len(docs))
	for _, d := range docs {
		out = append(out, p.PrintPage(d))
	}
	return out
}

// --- tests ---
func main() {
	var m MachineBefore = BasicPrinterBefore{}
	if _, err := m.ScanPage(); err == nil {
		panic("before should fail to scan")
	}
	if !slices.Equal(PrintAll(BasicPrinter{}, []string{"a", "b"}), []string{"printed a", "printed b"}) {
		panic("print")
	}
	if len(PrintAll(OfficeMachine{}, nil)) != 0 || (OfficeMachine{}).ScanPage() != "scanned page" {
		panic("office")
	}
	var p Printer = BasicPrinter{}
	if _, ok := p.(Scanner); ok {
		panic("basic printer is not a scanner")
	}
	fmt.Println("ok")
}
```

```javascript
// Before: one big "interface" makes a simple printer pretend it can scan and fax.
class BasicPrinterBefore {
  printPage(doc) {
    return `printed ${doc}`;
  }

  scanPage() {
    throw new Error("this printer can't scan");
  }

  fax(number, doc) {
    throw new Error("this printer can't fax");
  }
}

// After: each machine has only the methods it can keep.
// JavaScript has no interfaces, so a "Printer" is any object with printPage.
class BasicPrinter {
  printPage(doc) {
    return `printed ${doc}`;
  }
}

class OfficeMachine {
  printPage(doc) {
    return `printed ${doc}`;
  }

  scanPage() {
    return 'scanned page';
  }
}

function printAll(printer, docs) {
  return docs.map((d) => printer.printPage(d));
}

// --- tests ---
let threw = false;
try { new BasicPrinterBefore().scanPage(); } catch { threw = true; }
const ok = threw
  && JSON.stringify(printAll(new BasicPrinter(), ['a', 'b'])) === '["printed a","printed b"]'
  && printAll(new OfficeMachine(), []).length === 0
  && new OfficeMachine().scanPage() === 'scanned page'
  && !('scanPage' in new BasicPrinter());
if (!ok) throw new Error('failed');
console.log('ok');
```

```python
from abc import ABC, abstractmethod


# Before: one big interface makes a simple printer pretend it can scan and fax.
class MachineBefore(ABC):
    @abstractmethod
    def print_page(self, doc): ...

    @abstractmethod
    def scan_page(self): ...

    @abstractmethod
    def fax(self, number, doc): ...


class BasicPrinterBefore(MachineBefore):
    def print_page(self, doc):
        return f"printed {doc}"

    def scan_page(self):
        raise NotImplementedError("this printer can't scan")

    def fax(self, number, doc):
        raise NotImplementedError("this printer can't fax")


# After: small interfaces, and each machine picks the ones it can keep.
class Printer(ABC):
    @abstractmethod
    def print_page(self, doc): ...


class Scanner(ABC):
    @abstractmethod
    def scan_page(self): ...


class BasicPrinter(Printer):
    def print_page(self, doc):
        return f"printed {doc}"


class OfficeMachine(Printer, Scanner):
    def print_page(self, doc):
        return f"printed {doc}"

    def scan_page(self):
        return "scanned page"


def print_all(printer, docs):
    return [printer.print_page(d) for d in docs]

# --- tests ---
try:
    BasicPrinterBefore().scan_page()
    raise AssertionError("expected NotImplementedError")
except NotImplementedError:
    pass
assert print_all(BasicPrinter(), ["a", "b"]) == ["printed a", "printed b"]
assert print_all(OfficeMachine(), []) == []
assert OfficeMachine().scan_page() == "scanned page"
assert not isinstance(BasicPrinter(), Scanner)
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

// Before: one big interface makes a simple printer pretend it can scan and fax.
interface MachineBefore {
    String printPage(String doc);
    String scanPage();
    String fax(String number, String doc);
}

class BasicPrinterBefore implements MachineBefore {
    public String printPage(String doc) {
        return "printed " + doc;
    }

    public String scanPage() {
        throw new UnsupportedOperationException("this printer can't scan");
    }

    public String fax(String number, String doc) {
        throw new UnsupportedOperationException("this printer can't fax");
    }
}

// After: small interfaces, and each machine picks the ones it can keep.
interface Printer {
    String printPage(String doc);
}

interface Scanner {
    String scanPage();
}

class BasicPrinter implements Printer {
    public String printPage(String doc) {
        return "printed " + doc;
    }
}

class OfficeMachine implements Printer, Scanner {
    public String printPage(String doc) {
        return "printed " + doc;
    }

    public String scanPage() {
        return "scanned page";
    }
}

class Printing {
    static List<String> printAll(Printer printer, List<String> docs) {
        List<String> out = new ArrayList<>();
        for (String d : docs) out.add(printer.printPage(d));
        return out;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        boolean threw = false;
        try {
            new BasicPrinterBefore().scanPage();
        } catch (UnsupportedOperationException e) {
            threw = true;
        }
        if (!threw) throw new RuntimeException("before should throw");
        if (!Printing.printAll(new BasicPrinter(), List.of("a", "b")).equals(List.of("printed a", "printed b"))) throw new RuntimeException("print");
        if (!Printing.printAll(new OfficeMachine(), List.of()).isEmpty()) throw new RuntimeException("empty");
        if (!new OfficeMachine().scanPage().equals("scanned page")) throw new RuntimeException("scan");
        Object p = new BasicPrinter();
        if (p instanceof Scanner) throw new RuntimeException("basic printer is not a scanner");
        System.out.println("ok");
    }
}
```

Go programmers follow this rule almost by habit. Go's standard library is full of one-method interfaces, such as `io.Reader`, whose only method is `Read`. Small interfaces are easy to implement and easy to fake in tests. In JavaScript, with no interfaces, the rule shows up as "don't give an object methods that only throw": either an object has `scanPage` or it doesn't, and callers can check.

## D: Dependency inversion

Picture two bakeries. The first built its own flour mill in the back room. It can only ever bake with that mill's flour, and the day the mill breaks, there is no bread. The second bakery writes down what it needs, "25 kg of fine white flour", and buys from any supplier who can deliver that. It can change supplier tomorrow without changing a single recipe. Notice who decides: the bakery writes the description, and the suppliers meet it.

The rule says **high-level code should not depend on low-level details; both should depend on an abstraction**. High-level code is the part that says what the business does: "place an order, tell the customer". Low-level details are how: "connect to a mail server and send an email". An abstraction is the bakery's written description, an interface that says what is needed without saying how.

`OrderServiceBefore` in the code below creates its own `EmailSender` inside its constructor. It has built its own mill. When the shop wants text messages instead of email, someone must edit the order code. And a test of placing an order can't avoid sending a real email, because the order code builds the real sender itself.

In the "after" code, `OrderService` asks for a `Notifier`, an interface with one method, `send`, and is handed one when it is created. `EmailNotifier` and `SmsNotifier` both implement it. Switching to text messages means handing in a different object, and `OrderService` doesn't change. Handing an object the things it depends on, instead of letting it build them, is called **dependency injection**.

```go
package main

import (
	"fmt"
	"slices"
)

// Before: OrderService builds its own EmailSender, so it can only ever send email.
type EmailSender struct {
	Outbox []string // a real one would talk to a mail server
}

func (e *EmailSender) Send(to, text string) {
	e.Outbox = append(e.Outbox, "email to "+to+": "+text)
}

type OrderServiceBefore struct {
	sender *EmailSender
}

func NewOrderServiceBefore() *OrderServiceBefore {
	return &OrderServiceBefore{sender: &EmailSender{}}
}

func (s *OrderServiceBefore) Place(customer, item string) {
	s.sender.Send(customer, "your "+item+" is on its way")
}

// After: OrderService depends on the idea of a Notifier and is handed one.
type Notifier interface {
	Send(to, text string)
}

type EmailNotifier struct{ Outbox []string }

func (e *EmailNotifier) Send(to, text string) {
	e.Outbox = append(e.Outbox, "email to "+to+": "+text)
}

type SmsNotifier struct{ Outbox []string }

func (s *SmsNotifier) Send(to, text string) {
	s.Outbox = append(s.Outbox, "sms to "+to+": "+text)
}

type OrderService struct {
	notifier Notifier
}

func NewOrderService(n Notifier) *OrderService {
	return &OrderService{notifier: n}
}

func (s *OrderService) Place(customer, item string) {
	s.notifier.Send(customer, "your "+item+" is on its way")
}

// --- tests ---
type FakeNotifier struct{ Sent []string }

func (f *FakeNotifier) Send(to, text string) { f.Sent = append(f.Sent, to+"|"+text) }

func main() {
	old := NewOrderServiceBefore()
	old.Place("ana", "lamp")
	email, sms, fake := &EmailNotifier{}, &SmsNotifier{}, &FakeNotifier{}
	NewOrderService(email).Place("ana", "lamp")
	NewOrderService(sms).Place("ana", "lamp")
	NewOrderService(fake).Place("bo", "pen")
	ok := slices.Equal(old.sender.Outbox, []string{"email to ana: your lamp is on its way"}) &&
		slices.Equal(email.Outbox, []string{"email to ana: your lamp is on its way"}) &&
		slices.Equal(sms.Outbox, []string{"sms to ana: your lamp is on its way"}) &&
		slices.Equal(fake.Sent, []string{"bo|your pen is on its way"})
	if !ok {
		panic("failed")
	}
	fmt.Println("ok")
}
```

```javascript
// Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender {
  outbox = []; // a real one would talk to a mail server

  send(to, text) {
    this.outbox.push(`email to ${to}: ${text}`);
  }
}

class OrderServiceBefore {
  sender = new EmailSender();

  place(customer, item) {
    this.sender.send(customer, `your ${item} is on its way`);
  }
}

// After: OrderService is handed any object with a send(to, text) method.
class EmailNotifier {
  outbox = [];

  send(to, text) {
    this.outbox.push(`email to ${to}: ${text}`);
  }
}

class SmsNotifier {
  outbox = [];

  send(to, text) {
    this.outbox.push(`sms to ${to}: ${text}`);
  }
}

class OrderService {
  constructor(notifier) {
    this.notifier = notifier;
  }

  place(customer, item) {
    this.notifier.send(customer, `your ${item} is on its way`);
  }
}

// --- tests ---
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const old = new OrderServiceBefore();
old.place('ana', 'lamp');
const email = new EmailNotifier();
new OrderService(email).place('ana', 'lamp');
const sms = new SmsNotifier();
new OrderService(sms).place('ana', 'lamp');
const sent = [];
new OrderService({ send: (to, text) => sent.push([to, text]) }).place('bo', 'pen');
const ok = same(old.sender.outbox, ['email to ana: your lamp is on its way'])
  && same(email.outbox, ['email to ana: your lamp is on its way'])
  && same(sms.outbox, ['sms to ana: your lamp is on its way'])
  && same(sent, [['bo', 'your pen is on its way']]);
if (!ok) throw new Error('failed');
console.log('ok');
```

```python
from abc import ABC, abstractmethod


# Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender:
    def __init__(self):
        self.outbox = []  # a real one would talk to a mail server

    def send(self, to, text):
        self.outbox.append(f"email to {to}: {text}")


class OrderServiceBefore:
    def __init__(self):
        self.sender = EmailSender()

    def place(self, customer, item):
        self.sender.send(customer, f"your {item} is on its way")


# After: OrderService depends on the idea of a Notifier and is handed one.
class Notifier(ABC):
    @abstractmethod
    def send(self, to, text): ...


class EmailNotifier(Notifier):
    def __init__(self):
        self.outbox = []

    def send(self, to, text):
        self.outbox.append(f"email to {to}: {text}")


class SmsNotifier(Notifier):
    def __init__(self):
        self.outbox = []

    def send(self, to, text):
        self.outbox.append(f"sms to {to}: {text}")


class OrderService:
    def __init__(self, notifier):
        self.notifier = notifier

    def place(self, customer, item):
        self.notifier.send(customer, f"your {item} is on its way")

# --- tests ---
class FakeNotifier(Notifier):
    def __init__(self):
        self.sent = []

    def send(self, to, text):
        self.sent.append((to, text))


old = OrderServiceBefore()
old.place("ana", "lamp")
assert old.sender.outbox == ["email to ana: your lamp is on its way"]
for notifier, want in [(EmailNotifier(), "email to ana: your lamp is on its way"), (SmsNotifier(), "sms to ana: your lamp is on its way")]:
    OrderService(notifier).place("ana", "lamp")
    assert notifier.outbox == [want]
fake = FakeNotifier()
OrderService(fake).place("bo", "pen")
assert fake.sent == [("bo", "your pen is on its way")]
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;

// Before: OrderService builds its own EmailSender, so it can only ever send email.
class EmailSender {
    final List<String> outbox = new ArrayList<>(); // a real one would talk to a mail server

    void send(String to, String text) {
        outbox.add("email to " + to + ": " + text);
    }
}

class OrderServiceBefore {
    final EmailSender sender = new EmailSender();

    void place(String customer, String item) {
        sender.send(customer, "your " + item + " is on its way");
    }
}

// After: OrderService depends on the idea of a Notifier and is handed one.
interface Notifier {
    void send(String to, String text);
}

class EmailNotifier implements Notifier {
    final List<String> outbox = new ArrayList<>();

    public void send(String to, String text) {
        outbox.add("email to " + to + ": " + text);
    }
}

class SmsNotifier implements Notifier {
    final List<String> outbox = new ArrayList<>();

    public void send(String to, String text) {
        outbox.add("sms to " + to + ": " + text);
    }
}

class OrderService {
    private final Notifier notifier;

    OrderService(Notifier notifier) {
        this.notifier = notifier;
    }

    void place(String customer, String item) {
        notifier.send(customer, "your " + item + " is on its way");
    }
}

// --- tests ---
class FakeNotifier implements Notifier {
    final List<String> sent = new ArrayList<>();

    public void send(String to, String text) {
        sent.add(to + "|" + text);
    }
}

class Main {
    public static void main(String[] args) {
        OrderServiceBefore old = new OrderServiceBefore();
        old.place("ana", "lamp");
        if (!old.sender.outbox.equals(List.of("email to ana: your lamp is on its way"))) throw new RuntimeException("before");
        EmailNotifier email = new EmailNotifier();
        new OrderService(email).place("ana", "lamp");
        if (!email.outbox.equals(List.of("email to ana: your lamp is on its way"))) throw new RuntimeException("email");
        SmsNotifier sms = new SmsNotifier();
        new OrderService(sms).place("ana", "lamp");
        if (!sms.outbox.equals(List.of("sms to ana: your lamp is on its way"))) throw new RuntimeException("sms");
        FakeNotifier fake = new FakeNotifier();
        new OrderService(fake).place("bo", "pen");
        if (!fake.sent.equals(List.of("bo|your pen is on its way"))) throw new RuntimeException("fake");
        System.out.println("ok");
    }
}
```

The hidden tests for this example do exactly what a real test would do. They hand `OrderService` a fake notifier that only writes each message into a list, then check the list. No email is sent, and the test takes a fraction of a millisecond.

The word "inversion" is about which way the arrows point. Before, the order code pointed at the email code: it knew the email code existed and depended on it. After, both point at `Notifier`, and `Notifier` is shaped by what the order code needs. The detail now depends on the high-level code's idea, instead of the other way round.

![dip](/diagrams/prep/solid-principles/dip.svg)

One detail differs in C++. `OrderService` keeps a reference to the notifier it is handed, not a copy, so the notifier must live at least as long as the service does. In Python, Java, JavaScript and Go, the service keeps the notifier alive simply by holding on to it.

## How the five work together

The rules lean on each other. Splitting a class by responsibility gives you small pieces. Small interfaces between them make substitution safe. Depending on those interfaces, and having the pieces handed in, lets you add new behaviour by writing a new class, which is the open/closed rule.

You can see this in [Design a parking lot](/learn/lld/parking-lot). The price rule there is an interface, `FeePolicy`, handed to the parking lot when it is created. A new price rule is a new class (open/closed), the lot never builds its own rule (dependency inversion), and the lot only ever calls `fee`, which every rule can keep (Liskov).

## When the rules hurt

Each rule adds classes and interfaces, and every one of them is something a reader must find and understand. An interface with one implementation that will never get a second one is a cost with no payback. A 50-line script doesn't need any of this.

The good moment to apply a rule is when the change it protects against actually shows up, or when you can name it with confidence. "Prices will change every season" is a real reason to make pricing pluggable. "Maybe one day we'll support a different database" usually isn't.

In an interview, name the rule as you use it and give the reason in one sentence: "I'll make the fee rule an interface, because pricing changes often and I don't want to edit the parking code each time". That shows you know the rule and also know why it is there.

## Questions interviewers ask

- **What does single responsibility really mean?** A class should have one reason to change: one group of people or one kind of requirement driving its edits.
- **How do you add a feature without editing working code?** Depend on an interface, and add a new implementation of it (open for extension, closed for modification).
- **What's a Liskov violation you've seen?** A subclass that throws on a method its parent supports, or a `Square` that breaks `Rectangle`'s width and height rules.
- **Why split a big interface?** So that classes don't have to implement, and callers don't depend on, methods they never use.
- **What does dependency inversion change in practice?** High-level code receives its dependencies (a store, a clock, a sender) as interfaces, so they can be swapped in tests and production.
- **When is applying SOLID a mistake?** When it adds interfaces and layers for changes that never come; start simple and extract when a second case appears.

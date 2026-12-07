---
title: KISS, DRY and YAGNI
summary: >-
  Three short rules that keep designs small: keep it simple, don't repeat
  knowledge, and don't build for futures nobody asked for. What each one
  actually means, where each one goes wrong, and how to use them in an
  interview.
status: published
updated: '2026-12-07'
level: beginner
---
## The bug

A shop offered free delivery on orders of ₹499 or more. The cart page showed "Free delivery!" using one check, and the checkout charged delivery using another:

```python
def cart_banner(total):
    return "Free delivery!" if total >= 499 else ""

def delivery_fee(total):
    return 0 if total > 499 else 40   # written later, by someone else

# --- tests ---
assert cart_banner(499) == "Free delivery!"
assert delivery_fee(499) == 40      # the bug: promised free, charged ₹40
print("ok")
```

A customer with exactly ₹499 in the cart was promised free delivery and then charged ₹40. The rule lived in two places, written two slightly different ways. When marketing raised the threshold to ₹599, someone updated one of them.

That's a **DRY** failure. It has two siblings, **KISS** and **YAGNI**, and all three are about the same thing: keeping a design no bigger than the problem.

## DRY: Don't Repeat Yourself

DRY means **every piece of knowledge has one home**. The free-delivery threshold is knowledge, so it belongs in one function that both the banner and the fee call:

```go
package main

import "fmt"

const freeDeliveryFrom = 49900 // paise

func freeDelivery(totalPaise int) bool { return totalPaise >= freeDeliveryFrom }

func cartBanner(total int) string {
	if freeDelivery(total) {
		return "Free delivery!"
	}
	return ""
}

func deliveryFee(total int) int {
	if freeDelivery(total) {
		return 0
	}
	return 4000
}

// --- tests ---
func main() {
	for _, total := range []int{49899, 49900, 60000} {
		if (cartBanner(total) != "") != (deliveryFee(total) == 0) {
			panic(fmt.Sprint("banner and fee disagree at ", total))
		}
	}
	fmt.Println("ok")
}
```

```javascript
const FREE_DELIVERY_FROM = 49900; // paise
const freeDelivery = (totalPaise) => totalPaise >= FREE_DELIVERY_FROM;

const cartBanner = (total) => (freeDelivery(total) ? 'Free delivery!' : '');
const deliveryFee = (total) => (freeDelivery(total) ? 0 : 4000);

// --- tests ---
for (const total of [49899, 49900, 60000]) {
  if ((cartBanner(total) !== '') !== (deliveryFee(total) === 0)) {
    throw new Error(`banner and fee disagree at ${total}`);
  }
}
console.log('ok');
```

```python
FREE_DELIVERY_FROM = 49900  # paise


def free_delivery(total_paise):
    return total_paise >= FREE_DELIVERY_FROM


def cart_banner(total):
    return "Free delivery!" if free_delivery(total) else ""


def delivery_fee(total):
    return 0 if free_delivery(total) else 4000

# --- tests ---
for total in (49899, 49900, 60000):
    assert (cart_banner(total) != "") == (delivery_fee(total) == 0), total
print("ok")
```

```java
class Delivery {
    static final long FREE_FROM = 49900; // paise

    static boolean free(long totalPaise) { return totalPaise >= FREE_FROM; }
    static String cartBanner(long total) { return free(total) ? "Free delivery!" : ""; }
    static long fee(long total) { return free(total) ? 0 : 4000; }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        for (long total : new long[] {49899, 49900, 60000}) {
            if (!Delivery.cartBanner(total).isEmpty() != (Delivery.fee(total) == 0)) {
                throw new RuntimeException("banner and fee disagree at " + total);
            }
        }
        System.out.println("ok");
    }
}
```

The test checks the property that matters, that the banner and the fee **agree** at every amount, including the edge of exactly ₹499.

### Where DRY goes wrong

DRY is about **knowledge**, not about text that looks alike. Two functions that happen to contain the same three lines, but for different reasons, are not duplication: merging them couples two things that will change separately. A shipping weight limit and a cabin baggage limit might both be 7 kg today; they're different rules, and one shared constant would make changing one change the other.

A useful test is: *if this changes, must the other one change too?* If yes, give it one home. If not, leave the copies alone. Many teams wait for the third copy before extracting anything (the "rule of three"), because by then the real shared shape is clear.

![Flowchart: when two pieces of code look the same, ask whether they encode the same rule that must change together; if yes, extract one function; if they only look alike today, leave them separate](/diagrams/lld/kiss-dry-yagni.svg)

## KISS: Keep It Simple

KISS means **choose the simplest design that meets the requirements you have**. Simple doesn't mean short or clever; it means a reader can see what the code does and why.

Signs a design isn't simple:

- An interface with one implementation and no second one in sight.
- A factory that builds one class, or a configuration option nobody sets.
- Several layers that each just pass the call to the next.
- Generic names (`Manager`, `Processor`, `Handler`) because the class doesn't have one clear job.

In an interview, KISS sounds like: "I'll start with a single `ParkingLot` class holding the spots. If we need several floors, `Floor` becomes its own class then." That shows you know where the design can grow, without building the growth now.

## YAGNI: You Aren't Gonna Need It

YAGNI means **don't build features or flexibility for requirements you don't have yet**. Code written "for later" has to be read, tested and maintained now, and the later requirement usually arrives in a different shape from the one guessed.

YAGNI is not an excuse for a design that can't change. The balance is:

| Do now | Wait until it's needed |
|---|---|
| Clear names and small classes, so change is easy | A plugin system for one plugin |
| Pass dependencies in, so tests can swap them | Support for five databases when you use one |
| Handle the errors and edge cases of today's requirements | Settings for behaviour nobody has asked to change |
| Note likely extensions in the interview, out loud | Building those extensions before they're asked for |

## How the three fit together

DRY keeps each fact in one place. KISS keeps each place easy to understand. YAGNI stops you adding places nobody needs. They also check each other: over-applied DRY creates the tangled abstractions that KISS warns about, and YAGNI is the reason not to build the "flexible" version.

The [SOLID principles](/learn/lld/solid-principles) and the design patterns in this course are tools for code that **does** need to change in known ways. These three rules are how you decide whether it does.

## Questions interviewers ask

- **What does DRY mean?** Each piece of knowledge has one authoritative place; it's about rules, not similar-looking text.
- **When is duplication fine?** When the copies represent different rules that will change for different reasons.
- **What's the rule of three?** Wait for a third copy before extracting a shared abstraction.
- **How do you apply YAGNI in a design interview?** Build for the stated requirements and name the likely extensions without building them.
- **Can KISS and SOLID conflict?** Yes: interfaces and layers add cost, so use them where change is expected and keep the rest simple.

---
title: Observer pattern
summary: >-
  Let one object announce that something happened and any number of
  others react, without it knowing who they are: an order service that
  called email, stock and analytics code directly, rebuilt around
  subscribers.
status: published
updated: '2026-12-07'
level: beginner
---
## The change request

When an order is placed, the order service must email the customer, reduce stock, and record the sale for analytics. The first version calls all three directly:

```python
class OrderService:
    def __init__(self, mailer, stock, analytics):
        self.mailer, self.stock, self.analytics = mailer, stock, analytics

    def place(self, order):
        # ... save the order ...
        self.mailer.send_receipt(order)
        self.stock.reserve(order)
        self.analytics.record(order)

# --- tests ---
calls = []
class Fake:
    def __getattr__(self, name):
        return lambda order: calls.append(name)

OrderService(Fake(), Fake(), Fake()).place({"id": 1})
assert calls == ["send_receipt", "reserve", "record"]
print("ok")
```

Then the loyalty team wants to award points on every order, and fraud checks want to see them too. Each new team edits `OrderService`, adds a constructor argument, and its tests now need fakes for five unrelated systems. The order service has become the place where everyone else's features live.

## The pattern

In the **observer pattern**, an object (the **subject**, or publisher) keeps a list of **observers** (subscribers) and notifies each one when something happens. Observers register themselves; the subject only knows that they have a method to call. Adding a reaction means adding a subscriber, not editing the subject.

![Flowchart: OrderService, the subject, notifies each registered observer, ReceiptMailer, StockReserver, Analytics and Loyalty, by calling on_order_placed(order)](/diagrams/lld/observer-pattern.svg)

You already use this pattern: browser `addEventListener`, Node's `EventEmitter`, UI frameworks' change listeners and webhooks are all observers.

## The code

`OrderEvents` holds the subscriber list. `subscribe` returns a function that **unsubscribes**, so a subscriber can stop listening without the subject exposing its list. The tests add a loyalty subscriber without touching `OrderService`, unsubscribe one, and check that subscribers run in the order they subscribed.


```go
package main

import (
	"fmt"
	"slices"
)

type Order struct {
	ID    int
	Total int
}

// OrderEvents is the subject: it keeps subscribers and notifies them.
type OrderEvents struct {
	nextID int
	subs   map[int]func(Order)
	order  []int
}

func NewOrderEvents() *OrderEvents { return &OrderEvents{subs: map[int]func(Order){}} }

// Subscribe registers fn and returns a function that unsubscribes it.
func (e *OrderEvents) Subscribe(fn func(Order)) func() {
	id := e.nextID
	e.nextID++
	e.subs[id] = fn
	e.order = append(e.order, id)
	return func() {
		delete(e.subs, id)
		e.order = slices.DeleteFunc(e.order, func(x int) bool { return x == id })
	}
}

func (e *OrderEvents) Publish(o Order) {
	for _, id := range slices.Clone(e.order) {
		if fn, ok := e.subs[id]; ok {
			fn(o)
		}
	}
}

type OrderService struct{ events *OrderEvents }

func (s OrderService) Place(o Order) {
	// ... save the order ...
	s.events.Publish(o)
}

// --- tests ---
func main() {
	events := NewOrderEvents()
	log := []string{}
	events.Subscribe(func(o Order) { log = append(log, fmt.Sprint("email ", o.ID)) })
	stopStock := events.Subscribe(func(o Order) { log = append(log, fmt.Sprint("stock ", o.ID)) })
	// A new team subscribes without editing OrderService.
	points := 0
	events.Subscribe(func(o Order) { points += o.Total / 10 })

	svc := OrderService{events}
	svc.Place(Order{ID: 1, Total: 250})
	stopStock()
	svc.Place(Order{ID: 2, Total: 90})

	want := []string{"email 1", "stock 1", "email 2"}
	if !slices.Equal(log, want) || points != 34 {
		panic(fmt.Sprint(log, points))
	}
	fmt.Println("ok")
}
```

```javascript
// The subject: keeps subscribers and notifies them.
class OrderEvents {
  #subs = new Set(); // a Set keeps insertion order

  subscribe(fn) {
    this.#subs.add(fn);
    return () => this.#subs.delete(fn);
  }

  publish(order) {
    for (const fn of [...this.#subs]) fn(order);
  }
}

class OrderService {
  constructor(events) {
    this.events = events;
  }
  place(order) {
    // ... save the order ...
    this.events.publish(order);
  }
}

// --- tests ---
const events = new OrderEvents();
const log = [];
events.subscribe((o) => log.push(`email ${o.id}`));
const stopStock = events.subscribe((o) => log.push(`stock ${o.id}`));
let points = 0;
events.subscribe((o) => { points += Math.floor(o.total / 10); }); // new team, no edits above

const svc = new OrderService(events);
svc.place({ id: 1, total: 250 });
stopStock();
svc.place({ id: 2, total: 90 });

if (JSON.stringify(log) !== JSON.stringify(['email 1', 'stock 1', 'email 2']) || points !== 34) {
  throw new Error(`${log} ${points}`);
}
console.log('ok');
```

```python
class OrderEvents:
    """The subject: keeps subscribers and notifies them."""

    def __init__(self):
        self._subs = []

    def subscribe(self, fn):
        self._subs.append(fn)

        def unsubscribe():
            if fn in self._subs:
                self._subs.remove(fn)

        return unsubscribe

    def publish(self, order):
        for fn in list(self._subs):
            fn(order)


class OrderService:
    def __init__(self, events):
        self.events = events

    def place(self, order):
        # ... save the order ...
        self.events.publish(order)

# --- tests ---
events = OrderEvents()
log = []
events.subscribe(lambda o: log.append(f"email {o['id']}"))
stop_stock = events.subscribe(lambda o: log.append(f"stock {o['id']}"))
points = []
events.subscribe(lambda o: points.append(o["total"] // 10))  # new team, no edits above

svc = OrderService(events)
svc.place({"id": 1, "total": 250})
stop_stock()
svc.place({"id": 2, "total": 90})

assert log == ["email 1", "stock 1", "email 2"], log
assert sum(points) == 34
print("ok")
```

```java
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

record Order(int id, int total) {}

// The subject: keeps subscribers and notifies them.
class OrderEvents {
    private final List<Consumer<Order>> subs = new ArrayList<>();

    Runnable subscribe(Consumer<Order> fn) {
        subs.add(fn);
        return () -> subs.remove(fn);
    }

    void publish(Order o) {
        for (Consumer<Order> fn : List.copyOf(subs)) fn.accept(o);
    }
}

class OrderService {
    private final OrderEvents events;
    OrderService(OrderEvents events) { this.events = events; }
    void place(Order o) {
        // ... save the order ...
        events.publish(o);
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        OrderEvents events = new OrderEvents();
        List<String> log = new ArrayList<>();
        int[] points = {0};
        events.subscribe(o -> log.add("email " + o.id()));
        Runnable stopStock = events.subscribe(o -> log.add("stock " + o.id()));
        events.subscribe(o -> points[0] += o.total() / 10); // new team, no edits above

        OrderService svc = new OrderService(events);
        svc.place(new Order(1, 250));
        stopStock.run();
        svc.place(new Order(2, 90));

        if (!log.equals(List.of("email 1", "stock 1", "email 2")) || points[0] != 34) {
            throw new RuntimeException(log + " " + points[0]);
        }
        System.out.println("ok");
    }
}
```

## How the code works

`OrderService` now depends on one thing, the event channel, and knows nothing about email, stock or loyalty. Each subscriber is a function that takes the order. `subscribe` returns an **unsubscribe** function, so whoever subscribed can stop listening later; the Go version gives each subscription an id because Go functions can't be compared for equality.

`publish` loops over a **copy** of the subscriber list. Without the copy, a subscriber that unsubscribes itself (or adds another) during the loop would change the list being looped over, which skips subscribers or, in Java, throws `ConcurrentModificationException`.

## The problems it brings

Decoupling has costs, and interviewers like to hear them:

- **Hidden flow.** Reading `place` no longer tells you what happens after an order. Name events well and keep a list of subscribers somewhere visible.
- **Errors.** Here a subscriber that throws stops the ones after it. Real systems catch and log each subscriber's error, so one broken feature can't block the others.
- **Ordering and slowness.** Subscribers run one after another, inside `place`. A slow email server slows down checkout. Real systems often hand events to a queue and let subscribers run later; at that point this becomes publish-subscribe messaging between services, covered in [Distributed Systems](/learn/distributed-systems/message-queues).
- **Leaks.** A subscriber that's never unsubscribed is kept alive by the subject's list. Return an unsubscribe handle, and use it.

## When not to use it

- **One fixed reaction.** If an order must always reserve stock before it counts as placed, call the stock service directly: that's a requirement of placing an order, not an optional reaction to it.
- **When the caller needs an answer.** Observers are "fire and forget". If the subject needs a result back, a direct call or a strategy is clearer.

## Related patterns

- **Publish-subscribe** with a broker or queue in the middle is the observer pattern across processes.
- **Mediator** also decouples objects, but routes messages through a central coordinator that knows the participants.
- **Event sourcing** stores the events themselves as the system's record of truth.

## Questions interviewers ask

- **What problem does the observer pattern solve?** Letting many parts react to an event without the source depending on them.
- **Why loop over a copy of the subscriber list?** A subscriber may unsubscribe or subscribe others during notification.
- **What happens if one observer throws?** Here it stops the rest; production code isolates each one and logs failures.
- **How do you avoid memory leaks?** Always provide and call an unsubscribe handle; some languages offer weak references.
- **Observer versus pub-sub?** Observer is in one process with direct calls; pub-sub puts a broker between publishers and subscribers.

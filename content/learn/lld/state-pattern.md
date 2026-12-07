---
title: State pattern
summary: >-
  Let an object change its behaviour when its situation changes, without
  status checks scattered through every method: an order that could be
  cancelled after it shipped, rebuilt with one class per state that
  decides which actions are allowed.
status: published
updated: '2026-12-07'
level: intermediate
---
## The bug

An order moves through statuses: placed, paid, shipped, delivered, or cancelled. Each method checks the status before acting:

```python
class Order:
    def __init__(self):
        self.status = "placed"

    def pay(self):
        if self.status != "placed":
            raise ValueError(f"cannot pay a {self.status} order")
        self.status = "paid"

    def ship(self):
        if self.status != "paid":
            raise ValueError(f"cannot ship a {self.status} order")
        self.status = "shipped"

    def cancel(self):
        # Forgot: shipped orders can't be cancelled.
        self.status = "cancelled"

# --- tests ---
o = Order(); o.pay(); o.ship(); o.cancel()
assert o.status == "cancelled"   # the bug: a shipped parcel was "cancelled" and refunded
print("ok")
```

Every method has to know every status, and the rules for one status are spread across all of them. Someone added `cancel` and forgot one case: shipped orders were cancelled and refunded while the parcel was on its way. Adding a "returned" status means reading and editing every method again.

## The pattern

In the **state pattern**, each status becomes a **state object** that implements the same set of actions. The order (the **context**) holds its current state and forwards every action to it. A state does what's allowed in that state, refuses what isn't, and tells the context which state comes next. All the rules for "shipped" live in one class, and an action not listed for a state is refused by default.

![State diagram: an order goes from Placed to Paid on pay, to Shipped on ship and to Delivered on deliver; cancel is allowed only from Placed or Paid and leads to Cancelled](/diagrams/lld/state-pattern.svg)

The diagram is a **state machine**: states, and the events that move between them. The state pattern is one way to code a state machine so that it reads like the diagram.

## The code

`State` has a default that refuses every action. Each concrete state overrides only the actions it allows, returning the next state. The tests walk the happy path, check that cancelling is allowed before shipping, and check that the original bug (cancelling a shipped order) is refused.


```go
package main

import (
	"errors"
	"fmt"
)

var ErrNotAllowed = errors.New("not allowed")

// State is what every order state can be asked to do.
type State interface {
	Name() string
	Pay() (State, error)
	Ship() (State, error)
	Deliver() (State, error)
	Cancel() (State, error)
}

// refuseAll gives every state a default "not allowed" answer.
type refuseAll struct{ name string }

func (r refuseAll) Name() string { return r.name }
func (r refuseAll) refuse(action string) (State, error) {
	return nil, fmt.Errorf("%w: %s a %s order", ErrNotAllowed, action, r.name)
}
func (r refuseAll) Pay() (State, error)     { return r.refuse("pay") }
func (r refuseAll) Ship() (State, error)    { return r.refuse("ship") }
func (r refuseAll) Deliver() (State, error) { return r.refuse("deliver") }
func (r refuseAll) Cancel() (State, error)  { return r.refuse("cancel") }

type Placed struct{ refuseAll }
type Paid struct{ refuseAll }
type Shipped struct{ refuseAll }
type Delivered struct{ refuseAll }
type Cancelled struct{ refuseAll }

func placed() State    { return Placed{refuseAll{"placed"}} }
func paid() State      { return Paid{refuseAll{"paid"}} }
func shipped() State   { return Shipped{refuseAll{"shipped"}} }
func delivered() State { return Delivered{refuseAll{"delivered"}} }
func cancelled() State { return Cancelled{refuseAll{"cancelled"}} }

func (Placed) Pay() (State, error)      { return paid(), nil }
func (Placed) Cancel() (State, error)   { return cancelled(), nil }
func (Paid) Ship() (State, error)       { return shipped(), nil }
func (Paid) Cancel() (State, error)     { return cancelled(), nil } // and refund, in real code
func (Shipped) Deliver() (State, error) { return delivered(), nil }

// Order is the context: it forwards actions to its current state.
type Order struct{ state State }

func NewOrder() *Order { return &Order{placed()} }

func (o *Order) do(action func(State) (State, error)) error {
	next, err := action(o.state)
	if err != nil {
		return err
	}
	o.state = next
	return nil
}

func (o *Order) Pay() error     { return o.do(State.Pay) }
func (o *Order) Ship() error    { return o.do(State.Ship) }
func (o *Order) Deliver() error { return o.do(State.Deliver) }
func (o *Order) Cancel() error  { return o.do(State.Cancel) }
func (o *Order) Status() string { return o.state.Name() }

// --- tests ---
func main() {
	o := NewOrder()
	for _, step := range []func() error{o.Pay, o.Ship, o.Deliver} {
		if err := step(); err != nil {
			panic(err)
		}
	}
	if o.Status() != "delivered" {
		panic(o.Status())
	}

	early := NewOrder()
	if early.Pay() != nil || early.Cancel() != nil || early.Status() != "cancelled" {
		panic("cancel before shipping")
	}

	late := NewOrder()
	late.Pay()
	late.Ship()
	if err := late.Cancel(); !errors.Is(err, ErrNotAllowed) || late.Status() != "shipped" {
		panic(fmt.Sprint("the original bug: ", err, late.Status()))
	}
	if err := NewOrder().Ship(); !errors.Is(err, ErrNotAllowed) {
		panic("shipping before payment")
	}
	fmt.Println("ok")
}
```

```javascript
class NotAllowed extends Error {}

// Every state refuses every action unless it overrides it.
class State {
  constructor(name) {
    this.name = name;
  }
  refuse(action) {
    throw new NotAllowed(`cannot ${action} a ${this.name} order`);
  }
  pay() { return this.refuse('pay'); }
  ship() { return this.refuse('ship'); }
  deliver() { return this.refuse('deliver'); }
  cancel() { return this.refuse('cancel'); }
}

class Placed extends State {
  constructor() { super('placed'); }
  pay() { return new Paid(); }
  cancel() { return new Cancelled(); }
}
class Paid extends State {
  constructor() { super('paid'); }
  ship() { return new Shipped(); }
  cancel() { return new Cancelled(); } // and refund, in real code
}
class Shipped extends State {
  constructor() { super('shipped'); }
  deliver() { return new Delivered(); }
}
class Delivered extends State {
  constructor() { super('delivered'); }
}
class Cancelled extends State {
  constructor() { super('cancelled'); }
}

// The context: forwards each action to its current state.
class Order {
  #state = new Placed();
  get status() { return this.#state.name; }
  pay() { this.#state = this.#state.pay(); }
  ship() { this.#state = this.#state.ship(); }
  deliver() { this.#state = this.#state.deliver(); }
  cancel() { this.#state = this.#state.cancel(); }
}

// --- tests ---
const o = new Order();
o.pay(); o.ship(); o.deliver();
if (o.status !== 'delivered') throw new Error(o.status);

const early = new Order();
early.pay(); early.cancel();
if (early.status !== 'cancelled') throw new Error('cancel before shipping');

const late = new Order();
late.pay(); late.ship();
let refused = false;
try {
  late.cancel();
} catch (e) {
  refused = e instanceof NotAllowed;
}
if (!refused || late.status !== 'shipped') throw new Error('the original bug');
console.log('ok');
```

```python
class NotAllowed(Exception):
    pass


class State:
    """Every state refuses every action unless it overrides it."""
    name = "?"

    def _refuse(self, action):
        raise NotAllowed(f"cannot {action} a {self.name} order")

    def pay(self):
        self._refuse("pay")

    def ship(self):
        self._refuse("ship")

    def deliver(self):
        self._refuse("deliver")

    def cancel(self):
        self._refuse("cancel")


class Placed(State):
    name = "placed"
    def pay(self): return Paid()
    def cancel(self): return Cancelled()


class Paid(State):
    name = "paid"
    def ship(self): return Shipped()
    def cancel(self): return Cancelled()  # and refund, in real code


class Shipped(State):
    name = "shipped"
    def deliver(self): return Delivered()


class Delivered(State):
    name = "delivered"


class Cancelled(State):
    name = "cancelled"


class Order:
    """The context: forwards each action to its current state."""

    def __init__(self):
        self._state = Placed()

    @property
    def status(self):
        return self._state.name

    def pay(self): self._state = self._state.pay()
    def ship(self): self._state = self._state.ship()
    def deliver(self): self._state = self._state.deliver()
    def cancel(self): self._state = self._state.cancel()

# --- tests ---
o = Order(); o.pay(); o.ship(); o.deliver()
assert o.status == "delivered"

early = Order(); early.pay(); early.cancel()
assert early.status == "cancelled"

late = Order(); late.pay(); late.ship()
try:
    late.cancel()
    raise AssertionError("the original bug: shipped orders must not cancel")
except NotAllowed:
    pass
assert late.status == "shipped"
print("ok")
```

```java
class NotAllowed extends RuntimeException {
    NotAllowed(String msg) { super(msg); }
}

// Every state refuses every action unless it overrides it.
abstract class State {
    abstract String name();
    private State refuse(String action) { throw new NotAllowed("cannot " + action + " a " + name() + " order"); }
    State pay() { return refuse("pay"); }
    State ship() { return refuse("ship"); }
    State deliver() { return refuse("deliver"); }
    State cancel() { return refuse("cancel"); }
}

class Placed extends State {
    String name() { return "placed"; }
    State pay() { return new Paid(); }
    State cancel() { return new Cancelled(); }
}

class Paid extends State {
    String name() { return "paid"; }
    State ship() { return new Shipped(); }
    State cancel() { return new Cancelled(); } // and refund, in real code
}

class Shipped extends State {
    String name() { return "shipped"; }
    State deliver() { return new Delivered(); }
}

class Delivered extends State {
    String name() { return "delivered"; }
}

class Cancelled extends State {
    String name() { return "cancelled"; }
}

// The context: forwards each action to its current state.
class Order {
    private State state = new Placed();
    String status() { return state.name(); }
    void pay() { state = state.pay(); }
    void ship() { state = state.ship(); }
    void deliver() { state = state.deliver(); }
    void cancel() { state = state.cancel(); }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Order o = new Order();
        o.pay(); o.ship(); o.deliver();
        if (!o.status().equals("delivered")) throw new RuntimeException(o.status());

        Order early = new Order();
        early.pay(); early.cancel();
        if (!early.status().equals("cancelled")) throw new RuntimeException("cancel before shipping");

        Order late = new Order();
        late.pay(); late.ship();
        try {
            late.cancel();
            throw new RuntimeException("the original bug: shipped orders must not cancel");
        } catch (NotAllowed expected) {
            // refused, and the order is unchanged
        }
        if (!late.status().equals("shipped")) throw new RuntimeException(late.status());
        System.out.println("ok");
    }
}
```

## How the code works

The base `State` refuses everything. `Shipped` overrides only `deliver`, so `cancel` on a shipped order falls through to the refusal: the bug can't come back by someone forgetting a check, because "allowed" now has to be written explicitly. Each allowed action **returns the next state**, and `Order` stores it. If an action is refused, the exception is raised before the assignment, so the order keeps its old state.

Reading the code for one state tells you everything about it, which mirrors the diagram. Adding a "returned" status means one new class and one new method on `Delivered`; no other state changes.

Go has no inheritance, so the Go tab **embeds** a `refuseAll` struct in each state to inherit the default refusals, and each state defines only its allowed actions.

## A table is sometimes enough

When states differ only in **which transitions are allowed**, not in behaviour, a transition table is simpler than a class per state:

```text
allowed = {("placed", "pay"): "paid", ("placed", "cancel"): "cancelled",
           ("paid", "ship"): "shipped", ("paid", "cancel"): "cancelled",
           ("shipped", "deliver"): "delivered"}
```

Look up `(status, action)`; if it's missing, refuse. Use state classes when each state also **does different work** (a paid order refunds on cancel, a placed one doesn't), or has its own data.

## Related patterns

- **Strategy** has the same shape, but the caller chooses the strategy; in state, the object switches its own state as events happen.
- **Command** objects are often what a state machine receives as its events.
- Workflow engines and protocol implementations (TCP's states, a vending machine, a traffic light) are state machines at heart.

## Questions interviewers ask

- **What problem does the state pattern solve?** Behaviour that depends on status, without `if status == ...` checks in every method.
- **How is it different from strategy?** The object changes its own state as events happen; with strategy, the caller picks one.
- **Where do transitions live?** In each state, which returns the next state; alternatively in a transition table.
- **How do you handle an action that isn't allowed?** Refuse by default in a base state, so only allowed actions need code.
- **When is a transition table better?** When states differ only in allowed moves, not in what they do.

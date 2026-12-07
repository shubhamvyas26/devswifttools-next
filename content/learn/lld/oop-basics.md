---
title: Object-oriented basics for design interviews
summary: >-
  Encapsulation, abstraction, composition and polymorphism, the four
  ideas every design answer leans on, shown on a wallet whose balance
  went negative because any code could change it.
status: published
updated: '2026-12-07'
level: beginner
---
## The bug

A payments app stored each wallet as a plain record, and any code could change the balance:

```python
wallet = {"owner": "asha", "balance": 100}

# refund code
wallet["balance"] += 40
# a promo script, written by someone else, months later
wallet["balance"] -= 500   # nothing stops this

# --- tests ---
assert wallet["balance"] == -360   # the bug: a balance below zero
print("ok")
```

The rule "a balance never goes below zero" existed only in the heads of the people who wrote the first features. Twenty places changed the balance, and each one had to remember the rule. One didn't.

Object-oriented design fixes this by putting **data and the rules about that data in the same place**, and letting other code use the object only through methods that keep the rules. Interviewers expect you to use four ideas fluently. They're shown below on the same wallet.

## 1. Encapsulation: keep the rules with the data

The balance becomes private, and the only ways to change it are `deposit` and `withdraw`, which check the rules. There's no longer any way to make the balance negative, so no caller needs to remember not to.

## 2. Abstraction: show what, hide how

Callers see `withdraw(amount)`. They don't see that the wallet also writes a ledger entry, or how amounts are stored. Later the storage can change (say, to whole paise, or a database row) without any caller changing. A good abstraction is a small set of methods named for what callers want, not for how it's done.

## 3. Composition over inheritance

Some wallets have a daily spending limit. The tempting design is a subclass, `LimitedWallet extends Wallet`. Then come wallets with cashback, wallets with limits **and** cashback, and the class tree grows a branch per combination.

Instead, give the wallet a **policy object** it consults before a withdrawal: no limit, a daily limit, or anything else. The wallet *has a* policy rather than *being a* special kind of wallet. Policies can be swapped or combined, and the wallet class doesn't change.

## 4. Polymorphism: one call, many behaviours

`wallet.withdraw` calls `policy.allows(amount, spent_today)` without knowing which policy it has. Each policy answers differently. That one call working across many types is polymorphism, and it's what makes composition useful.

![Diagram of the four ideas: encapsulation keeps the rules with the data, abstraction shows what and hides how, composition builds objects from parts instead of deep inheritance, and polymorphism lets one call run different behaviour](/diagrams/lld/oop-basics.svg)

## The code

The tests check that a balance can't go negative, that the daily limit applies and resets on a new day, and that a new policy needs no change to `Wallet`.


```go
package main

import (
	"errors"
	"fmt"
)

var (
	ErrInsufficient = errors.New("insufficient balance")
	ErrLimit        = errors.New("over daily limit")
	ErrAmount       = errors.New("amount must be positive")
)

// SpendPolicy decides whether a withdrawal is allowed.
type SpendPolicy interface {
	Allows(amount, spentToday int) bool
}

type NoLimit struct{}

func (NoLimit) Allows(int, int) bool { return true }

type DailyLimit struct{ Max int }

func (d DailyLimit) Allows(amount, spent int) bool { return spent+amount <= d.Max }

// Wallet keeps its balance private; only its methods can change it.
type Wallet struct {
	balance    int // in paise
	policy     SpendPolicy
	day        int
	spentToday int
}

func NewWallet(policy SpendPolicy) *Wallet { return &Wallet{policy: policy} }

func (w *Wallet) Balance() int { return w.balance }

func (w *Wallet) Deposit(amount int) error {
	if amount <= 0 {
		return ErrAmount
	}
	w.balance += amount
	return nil
}

func (w *Wallet) Withdraw(amount, day int) error {
	if amount <= 0 {
		return ErrAmount
	}
	if day != w.day {
		w.day, w.spentToday = day, 0
	}
	if amount > w.balance {
		return ErrInsufficient
	}
	if !w.policy.Allows(amount, w.spentToday) {
		return ErrLimit
	}
	w.balance -= amount
	w.spentToday += amount
	return nil
}

// --- tests ---
type Frozen struct{} // a new policy; Wallet doesn't change

func (Frozen) Allows(int, int) bool { return false }

func main() {
	w := NewWallet(NoLimit{})
	w.Deposit(100)
	if err := w.Withdraw(500, 1); !errors.Is(err, ErrInsufficient) || w.Balance() != 100 {
		panic("balance must never go negative")
	}
	if w.Deposit(-5) == nil || w.Withdraw(0, 1) == nil {
		panic("non-positive amounts must fail")
	}

	l := NewWallet(DailyLimit{Max: 300})
	l.Deposit(1000)
	if l.Withdraw(200, 1) != nil || !errors.Is(l.Withdraw(200, 1), ErrLimit) {
		panic("daily limit")
	}
	if l.Withdraw(200, 2) != nil || l.Balance() != 600 {
		panic("limit resets on a new day")
	}

	f := NewWallet(Frozen{})
	f.Deposit(50)
	if !errors.Is(f.Withdraw(10, 1), ErrLimit) {
		panic("frozen")
	}
	fmt.Println("ok")
}
```

```javascript
class Wallet {
  #balance = 0; // in paise; private fields can't be touched from outside
  #day = 0;
  #spentToday = 0;

  constructor(policy = { allows: () => true }) {
    this.policy = policy;
  }

  get balance() {
    return this.#balance;
  }

  deposit(amount) {
    if (!(amount > 0)) throw new RangeError('amount must be positive');
    this.#balance += amount;
  }

  withdraw(amount, day) {
    if (!(amount > 0)) throw new RangeError('amount must be positive');
    if (day !== this.#day) [this.#day, this.#spentToday] = [day, 0];
    if (amount > this.#balance) throw new Error('insufficient balance');
    if (!this.policy.allows(amount, this.#spentToday)) throw new Error('over daily limit');
    this.#balance -= amount;
    this.#spentToday += amount;
  }
}

const dailyLimit = (max) => ({ allows: (amount, spent) => spent + amount <= max });

// --- tests ---
const fails = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};
const w = new Wallet();
w.deposit(100);
if (!fails(() => w.withdraw(500, 1)) || w.balance !== 100) throw new Error('never negative');
if (!fails(() => w.deposit(-5)) || !fails(() => w.withdraw(0, 1))) throw new Error('non-positive amounts');

const l = new Wallet(dailyLimit(300));
l.deposit(1000);
l.withdraw(200, 1);
if (!fails(() => l.withdraw(200, 1))) throw new Error('daily limit');
l.withdraw(200, 2);
if (l.balance !== 600) throw new Error('limit resets on a new day');

const frozen = new Wallet({ allows: () => false }); // a new policy; Wallet doesn't change
frozen.deposit(50);
if (!fails(() => frozen.withdraw(10, 1))) throw new Error('frozen');
console.log('ok');
```

```python
class InsufficientBalance(Exception):
    pass


class OverLimit(Exception):
    pass


class NoLimit:
    def allows(self, amount, spent_today):
        return True


class DailyLimit:
    def __init__(self, max_per_day):
        self.max = max_per_day

    def allows(self, amount, spent_today):
        return spent_today + amount <= self.max


class Wallet:
    def __init__(self, policy=None):
        self._balance = 0          # in paise; the underscore means "not for outside use"
        self._policy = policy or NoLimit()
        self._day, self._spent_today = 0, 0

    @property
    def balance(self):             # read-only from outside: there is no setter
        return self._balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("amount must be positive")
        self._balance += amount

    def withdraw(self, amount, day):
        if amount <= 0:
            raise ValueError("amount must be positive")
        if day != self._day:
            self._day, self._spent_today = day, 0
        if amount > self._balance:
            raise InsufficientBalance
        if not self._policy.allows(amount, self._spent_today):
            raise OverLimit
        self._balance -= amount
        self._spent_today += amount

# --- tests ---
def fails(fn, err):
    try:
        fn()
        return False
    except err:
        return True

w = Wallet(); w.deposit(100)
assert fails(lambda: w.withdraw(500, 1), InsufficientBalance) and w.balance == 100
assert fails(lambda: w.deposit(-5), ValueError) and fails(lambda: w.withdraw(0, 1), ValueError)
assert fails(lambda: setattr(w, "balance", -360), AttributeError)

l = Wallet(DailyLimit(300)); l.deposit(1000)
l.withdraw(200, 1)
assert fails(lambda: l.withdraw(200, 1), OverLimit)
l.withdraw(200, 2)
assert l.balance == 600

class Frozen:  # a new policy; Wallet doesn't change
    def allows(self, amount, spent_today):
        return False

f = Wallet(Frozen()); f.deposit(50)
assert fails(lambda: f.withdraw(10, 1), OverLimit)
print("ok")
```

```java
interface SpendPolicy {
    boolean allows(long amount, long spentToday);
}

class DailyLimit implements SpendPolicy {
    private final long max;
    DailyLimit(long max) { this.max = max; }
    public boolean allows(long amount, long spent) { return spent + amount <= max; }
}

class InsufficientBalance extends RuntimeException {}

class OverLimit extends RuntimeException {}

class Wallet {
    private long balance; // in paise; private, so only these methods can change it
    private final SpendPolicy policy;
    private int day;
    private long spentToday;

    Wallet(SpendPolicy policy) { this.policy = policy; }

    long balance() { return balance; }

    void deposit(long amount) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        balance += amount;
    }

    void withdraw(long amount, int today) {
        if (amount <= 0) throw new IllegalArgumentException("amount must be positive");
        if (today != day) {
            day = today;
            spentToday = 0;
        }
        if (amount > balance) throw new InsufficientBalance();
        if (!policy.allows(amount, spentToday)) throw new OverLimit();
        balance -= amount;
        spentToday += amount;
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

    public static void main(String[] args) {
        Wallet w = new Wallet((a, s) -> true);
        w.deposit(100);
        if (!fails(() -> w.withdraw(500, 1), InsufficientBalance.class) || w.balance() != 100) {
            throw new RuntimeException("never negative");
        }
        if (!fails(() -> w.deposit(-5), IllegalArgumentException.class)) throw new RuntimeException("amounts");

        Wallet l = new Wallet(new DailyLimit(300));
        l.deposit(1000);
        l.withdraw(200, 1);
        if (!fails(() -> l.withdraw(200, 1), OverLimit.class)) throw new RuntimeException("daily limit");
        l.withdraw(200, 2);
        if (l.balance() != 600) throw new RuntimeException("limit resets on a new day");

        Wallet frozen = new Wallet((a, s) -> false); // a new policy; Wallet doesn't change
        frozen.deposit(50);
        if (!fails(() -> frozen.withdraw(10, 1), OverLimit.class)) throw new RuntimeException("frozen");
        System.out.println("ok");
    }
}
```

## How the code works

- **Encapsulation:** the balance is a private field (`balance` in Go, unexported; `#balance` in JavaScript; `private` in Java). Python has no truly private fields, so it uses the `_balance` naming convention plus a read-only `balance` property; the test shows that assigning `w.balance = -360` raises `AttributeError`.
- **Validation in one place:** `withdraw` checks, in order, that the amount is positive, that the balance covers it, and that the policy allows it. The balance changes only after every check passes, so a failed withdrawal leaves the wallet exactly as it was.
- **Composition and polymorphism:** the wallet holds a `SpendPolicy` and calls `allows`. The tests add a `Frozen` policy without changing `Wallet`; Java and JavaScript write policies as lambdas or plain objects, because the interface has a single method.
- **The day is passed in** rather than read from the clock, so tests can say "day 1" and "day 2" without waiting.

## Inheritance: when it is right

Inheritance is right when the subclass truly **is a** kind of the parent and can be used anywhere the parent can, without surprises (the [Liskov rule](/learn/lld/solid-principles)). Framework base classes and small, stable hierarchies (`Shape` → `Circle`, `Square`) are fine. Reach for composition when you want to **vary or combine** behaviour, which is most of the time in design interviews.

## Questions interviewers ask

- **What is encapsulation, really?** Keeping data private and changing it only through methods that enforce its rules.
- **Abstraction versus encapsulation?** Abstraction decides what callers see; encapsulation stops them reaching past it.
- **Why prefer composition over inheritance?** Behaviours can be swapped and combined at runtime without a subclass per combination.
- **What is polymorphism?** One call that works on many types, each answering in its own way.
- **When is inheritance the right choice?** When the child is genuinely a kind of the parent and can replace it anywhere.

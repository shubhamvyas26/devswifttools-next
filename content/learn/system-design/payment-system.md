---
title: Design a payment system
summary: >-
  Take payments and move money correctly: the payment flow through a
  gateway and bank, idempotency so retries never charge twice, a
  double-entry ledger that always balances, reconciliation with the
  bank's records, Indian payment rails, and payouts, with ledger code in
  four languages.
status: published
updated: '2026-12-07'
level: advanced
---
## The problem

A marketplace's checkout called the payment gateway, waited for the answer, and then marked the order paid. One evening the gateway took 40 seconds to respond. The checkout timed out at 30, showed "Payment failed", and the customer paid again. The gateway had in fact charged them both times. Separately, finance found that the app's "seller balance" numbers didn't match what had actually been settled into the bank account, and nobody could say which side was wrong: balances were single numbers updated in place, with no record of why they changed.

A payment system has unusual priorities. Speed matters less than **never charging twice, never losing a payment, and being able to prove where every rupee went**.

## Requirements

### Functional

1. Customers pay for orders by card, UPI or net banking through a payment service provider (PSP, such as Razorpay or Stripe).
2. Track each payment's status: created, pending, succeeded, failed, refunded.
3. Credit sellers' balances and pay them out to their bank accounts daily, minus the platform fee.
4. Refunds, full or partial.

### Non-functional

- 10 million payments a day; peaks of 10× during sales.
- **Exactly-once effect:** a payment is never charged twice and never lost, despite retries, timeouts and crashes.
- Every balance change is recorded, auditable and reconcilable with the PSP's and the bank's records.
- Never store raw card numbers (the PSP does; we keep tokens), keeping PCI DSS scope small.

### Out of scope

Building a card network or bank, fraud models (mention them), and currency conversion.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Payments per second | 10⁷ / 10⁵ | **~100/s**, peak ~1,000/s |
| Ledger entries | ~4 per payment (charge, fee, seller credit, …) | **~400/s** writes, peak ~4,000/s |
| Ledger growth | 4 × 10⁷/day × 200 B | **~8 GB/day**, kept for years |

These rates are modest for a relational database. The design is driven by **correctness**, so a relational database with transactions is the right core.

## Payment flow

![State diagram: a payment starts Created, then becomes Rejected by fraud checks, Declined, or Authorized; an authorization is Captured or Voided; a captured payment is Settled or Refunded, and a settled one can still be Refunded](/diagrams/case-studies/payment-states.svg)

```text
customer ──▶ checkout ──▶ payment service ──create payment (idempotency key)──▶ PSP
                               │                                                 │
                               │◀───────────── redirect / UPI collect / 3-D Secure ┘
                               │◀── webhook: payment.succeeded / failed (signed) ──── PSP
                               └──▶ ledger (double entry) ──▶ order service: mark paid
```

1. Checkout creates a **payment** record (`status = created`) with an **idempotency key** tied to the order, and calls the PSP's "create payment" with that same key.
2. The customer completes the payment with the PSP: a card's 3-D Secure page, a UPI approval in their banking app, or a net-banking login. Our servers never see card numbers.
3. The PSP tells us the outcome by a **webhook** (verified by signature), and we also **poll** the PSP for any payment still pending after a few minutes, because webhooks can be late or lost.
4. On success, in one database transaction: mark the payment succeeded, write the ledger entries, and write an outbox event "payment succeeded" for the order service ([outbox pattern](/learn/system-design/async-processing)).

### What fixes the double charge

- The checkout never treats a **timeout** as a failure. A timed-out payment stays `pending` and is resolved by the webhook or by polling; the UI says "confirming your payment".
- Every call to the PSP carries the **idempotency key**, so a retry of the same payment can't create a second charge; see [API design](/learn/system-design/api-design).
- One order can have at most one successful payment: a unique constraint on `(order_id)` where status is succeeded, and a [state machine](/learn/lld/state-pattern) whose transitions are conditional updates (`UPDATE payments SET status='succeeded' WHERE id=? AND status='pending'`). A duplicate webhook finds the payment already succeeded and does nothing.

## The ledger: double-entry bookkeeping

Instead of a balance column updated in place, money movements are recorded in an **append-only ledger** using double-entry bookkeeping:

- Every **transaction** (a journal entry) has two or more **entries**, each a debit or a credit to an **account**.
- The debits and credits of every transaction **sum to the same amount**, so money is never created or destroyed: it only moves between accounts.
- An account's balance is the sum of its entries, and can always be recomputed and explained line by line.

A ₹1,000 order with a 10% platform fee:

| Account | Debit | Credit |
|---|---|---|
| PSP receivable (money the PSP owes us) | 1,000 | |
| Seller payable (money we owe the seller) | | 900 |
| Platform revenue | | 100 |

When the PSP settles to our bank: debit **bank**, credit **PSP receivable**. When we pay the seller: debit **seller payable**, credit **bank**. Every step balances, and the seller's balance is the sum of their payable entries.

The code below posts transactions to a ledger, rejects unbalanced ones, ignores a transaction posted twice with the same idempotency key, and computes balances.


```go
package main

import (
	"errors"
	"fmt"
	"sync"
)

var ErrUnbalanced = errors.New("debits and credits differ")

// Entry: positive Amount is a debit, negative is a credit (in paise).
type Entry struct {
	Account string
	Amount  int64
}

type Ledger struct {
	mu       sync.Mutex
	balances map[string]int64
	journal  map[string][]Entry // idempotency key -> posted entries
}

func NewLedger() *Ledger {
	return &Ledger{balances: map[string]int64{}, journal: map[string][]Entry{}}
}

// Post records a transaction once; a repeated key is ignored.
func (l *Ledger) Post(key string, entries ...Entry) (posted bool, err error) {
	var sum int64
	for _, e := range entries {
		sum += e.Amount
	}
	if sum != 0 || len(entries) < 2 {
		return false, ErrUnbalanced
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if _, done := l.journal[key]; done {
		return false, nil // already posted: a retry or duplicate webhook
	}
	l.journal[key] = entries
	for _, e := range entries {
		l.balances[e.Account] += e.Amount
	}
	return true, nil
}

func (l *Ledger) Balance(account string) int64 { return l.balances[account] }

// --- tests ---
func main() {
	l := NewLedger()
	pay := []Entry{{"psp_receivable", 100_000}, {"seller:42", -90_000}, {"revenue", -10_000}}
	if ok, err := l.Post("pay_1", pay...); !ok || err != nil {
		panic(err)
	}
	if ok, _ := l.Post("pay_1", pay...); ok {
		panic("a duplicate webhook must not post twice")
	}
	if _, err := l.Post("bad", Entry{"bank", 100}, Entry{"seller:42", -90}); !errors.Is(err, ErrUnbalanced) {
		panic("unbalanced")
	}
	l.Post("settle_1", Entry{"bank", 100_000}, Entry{"psp_receivable", -100_000})
	l.Post("payout_1", Entry{"seller:42", 90_000}, Entry{"bank", -90_000})

	if l.Balance("seller:42") != 0 || l.Balance("bank") != 10_000 || l.Balance("revenue") != -10_000 || l.Balance("psp_receivable") != 0 {
		panic(fmt.Sprint(l.balances))
	}
	var total int64
	for _, b := range l.balances {
		total += b
	}
	if total != 0 {
		panic("the books must balance")
	}
	fmt.Println("ok")
}
```

```javascript
class Unbalanced extends Error {}

// Entries are [account, amount]: positive is a debit, negative a credit (in paise).
class Ledger {
  #balances = new Map();
  #journal = new Map(); // idempotency key -> posted entries

  // Records a transaction once; a repeated key is ignored. Returns whether it posted.
  post(key, ...entries) {
    const sum = entries.reduce((s, [, amount]) => s + amount, 0);
    if (sum !== 0 || entries.length < 2) throw new Unbalanced('debits and credits differ');
    if (this.#journal.has(key)) return false; // a retry or duplicate webhook
    this.#journal.set(key, entries);
    for (const [account, amount] of entries) this.#balances.set(account, this.balance(account) + amount);
    return true;
  }

  balance(account) {
    return this.#balances.get(account) ?? 0;
  }

  total() {
    return [...this.#balances.values()].reduce((a, b) => a + b, 0);
  }
}

// --- tests ---
const l = new Ledger();
const pay = [['psp_receivable', 100_000], ['seller:42', -90_000], ['revenue', -10_000]];
if (!l.post('pay_1', ...pay)) throw new Error('post');
if (l.post('pay_1', ...pay)) throw new Error('a duplicate webhook must not post twice');
let threw = false;
try {
  l.post('bad', ['bank', 100], ['seller:42', -90]);
} catch (e) {
  threw = e instanceof Unbalanced;
}
if (!threw) throw new Error('unbalanced');
l.post('settle_1', ['bank', 100_000], ['psp_receivable', -100_000]);
l.post('payout_1', ['seller:42', 90_000], ['bank', -90_000]);
if (l.balance('seller:42') !== 0 || l.balance('bank') !== 10_000 || l.balance('revenue') !== -10_000) throw new Error('balances');
if (l.total() !== 0) throw new Error('the books must balance');
console.log('ok');
```

```python
import threading


class Unbalanced(ValueError):
    pass


class Ledger:
    """Entries are (account, amount): positive is a debit, negative a credit (in paise)."""

    def __init__(self):
        self._balances = {}
        self._journal = {}  # idempotency key -> posted entries
        self._lock = threading.Lock()

    def post(self, key, *entries):
        """Records a transaction once; a repeated key is ignored. Returns whether it posted."""
        if len(entries) < 2 or sum(amount for _, amount in entries) != 0:
            raise Unbalanced("debits and credits differ")
        with self._lock:
            if key in self._journal:
                return False  # a retry or duplicate webhook
            self._journal[key] = entries
            for account, amount in entries:
                self._balances[account] = self._balances.get(account, 0) + amount
            return True

    def balance(self, account):
        return self._balances.get(account, 0)

    def total(self):
        return sum(self._balances.values())

# --- tests ---
l = Ledger()
pay = [("psp_receivable", 100_000), ("seller:42", -90_000), ("revenue", -10_000)]
assert l.post("pay_1", *pay)
assert not l.post("pay_1", *pay), "a duplicate webhook must not post twice"
try:
    l.post("bad", ("bank", 100), ("seller:42", -90))
    raise AssertionError("unbalanced")
except Unbalanced:
    pass
l.post("settle_1", ("bank", 100_000), ("psp_receivable", -100_000))
l.post("payout_1", ("seller:42", 90_000), ("bank", -90_000))
assert (l.balance("seller:42"), l.balance("bank"), l.balance("revenue")) == (0, 10_000, -10_000)
assert l.total() == 0, "the books must balance"
print("ok")
```

```java
import java.util.HashMap;
import java.util.List;
import java.util.Map;

class Unbalanced extends IllegalArgumentException {
    Unbalanced() { super("debits and credits differ"); }
}

/** Positive amount is a debit, negative a credit (in paise). */
record Entry(String account, long amount) {}

class Ledger {
    private final Map<String, Long> balances = new HashMap<>();
    private final Map<String, List<Entry>> journal = new HashMap<>(); // idempotency key -> posted entries

    /** Records a transaction once; a repeated key is ignored. Returns whether it posted. */
    synchronized boolean post(String key, Entry... entries) {
        long sum = 0;
        for (Entry e : entries) sum += e.amount();
        if (sum != 0 || entries.length < 2) throw new Unbalanced();
        if (journal.containsKey(key)) return false; // a retry or duplicate webhook
        journal.put(key, List.of(entries));
        for (Entry e : entries) balances.merge(e.account(), e.amount(), Long::sum);
        return true;
    }

    synchronized long balance(String account) { return balances.getOrDefault(account, 0L); }

    synchronized long total() { return balances.values().stream().mapToLong(Long::longValue).sum(); }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Ledger l = new Ledger();
        Entry[] pay = {new Entry("psp_receivable", 100_000), new Entry("seller:42", -90_000), new Entry("revenue", -10_000)};
        if (!l.post("pay_1", pay)) throw new RuntimeException("post");
        if (l.post("pay_1", pay)) throw new RuntimeException("a duplicate webhook must not post twice");
        try {
            l.post("bad", new Entry("bank", 100), new Entry("seller:42", -90));
            throw new RuntimeException("unbalanced");
        } catch (Unbalanced expected) {
            // rejected before anything changed
        }
        l.post("settle_1", new Entry("bank", 100_000), new Entry("psp_receivable", -100_000));
        l.post("payout_1", new Entry("seller:42", 90_000), new Entry("bank", -90_000));
        if (l.balance("seller:42") != 0 || l.balance("bank") != 10_000 || l.balance("revenue") != -10_000) {
            throw new RuntimeException("balances");
        }
        if (l.total() != 0) throw new RuntimeException("the books must balance");
        System.out.println("ok");
    }
}
```

### How the ledger code works

`post` checks first that the entries sum to zero (debits equal credits) and that there are at least two; an unbalanced transaction is rejected before anything changes. Then, under a lock, it checks the **idempotency key**: a payment webhook delivered twice carries the same key and is ignored. Only then are the entries applied. In a real system, the journal is a database table with a unique constraint on the key, and the entries and balance updates are written in one transaction.

The tests post the ₹1,000 sale, settlement from the PSP to the bank, and the payout to the seller. Afterwards the seller is owed nothing, the bank holds the ₹100 fee, revenue shows ₹100 earned (credits are negative here), and the sum of every balance is zero: the books balance.

## Reconciliation

Three parties keep records of the same money: our ledger, the PSP's reports, and the bank statement. They will disagree sometimes: a webhook lost, a payment the PSP captured after our timeout, a fee we computed differently, a refund issued from the PSP dashboard by hand.

A daily **reconciliation** job loads the PSP's settlement file and the bank statement and matches them line by line against the ledger by payment id and amount. Matches are marked reconciled. Mismatches go to a queue for investigation and are fixed by posting **correcting entries**, never by editing old ones, so the history stays complete. Reconciliation is how a payment system proves it's correct, and interviewers expect it to be mentioned.

## Indian payment rails

In India, the PSP routes payments over these rails, which affect design:

| Rail | Use | Timing | Notes |
|---|---|---|---|
| UPI | most consumer payments | seconds, 24×7 | customer approves in their bank app; outcome can stay pending for a while, so poll |
| IMPS | instant bank transfers | seconds, 24×7 | common for payouts |
| NEFT | bank transfers | settled in half-hourly batches, 24×7 | cheaper for bulk payouts |
| RTGS | large-value transfers | real time, minimum ₹2 lakh | high-value settlements |
| Cards | debit/credit cards | authorise now, settle in days | 3-D Secure/OTP; card details stay with the PSP (tokenisation) |

Payouts to sellers usually batch through the PSP's payout API over IMPS or NEFT, each payout with its own idempotency key and status tracking, because bank transfers can also time out and complete later.

## High-level design

![Flowchart: merchant checkout posts payments with an idempotency key through the API gateway to the payment orchestrator, which checks idempotency records, scores fraud, calls the processor adapter, writes the double-entry ledger and publishes events via an outbox to Kafka for nightly reconciliation, with mismatches sent to a review queue](/diagrams/case-studies/payment-architecture.svg)

```text
checkout ──▶ payment service ──▶ PSP (cards, UPI, net banking)
                  │  ▲ webhooks + polling
                  ▼  │
         payments DB + ledger (PostgreSQL, one transaction per state change)
                  │ outbox
                  ▼
           events ──▶ order service, notifications, analytics
daily:  PSP settlement file + bank statement ──▶ reconciliation ──▶ mismatches queue
daily:  payout job ──▶ PSP payouts API ──▶ sellers' banks (IMPS/NEFT)
```

## Deep dives

### Scaling the ledger

At ~4,000 entries a second at peak, one well-tuned PostgreSQL primary copes. Hot accounts (the platform's revenue account, touched by every payment) can become a lock bottleneck: split them into several sub-accounts (`revenue#0` … `revenue#15`) chosen at random and summed for reporting. Beyond one machine, shard by account owner (seller id); transactions that cross shards use a [saga](/learn/distributed-systems/saga-pattern) with a holding account, so each shard's write is local and balanced.

### Refunds and chargebacks

A refund is a new payment-like object with its own idempotency key and state machine, calling the PSP's refund API, and its own ledger entries reversing the sale (debit seller payable and revenue, credit PSP receivable). A chargeback (the customer disputes with their bank) arrives as a webhook and is recorded the same way, possibly leaving the seller with a negative balance to recover from future sales.

### Security and compliance

Card data never touches our servers: the PSP's hosted fields or SDK collect it and return a token, which keeps our PCI DSS scope minimal. Webhooks are verified by signature and replay-protected by timestamp. Payment and payout actions are logged for audit, and payout bank details changes require extra verification, because changing a seller's bank account is how fraudsters steal payouts.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Treat timeouts as pending, not failed | no double charges | users sometimes wait for confirmation |
| Idempotency keys end to end | retries are always safe | keys must be stored and checked |
| Append-only double-entry ledger | auditable, always balanced | balances are derived; corrections are new entries |
| Relational database with transactions | correctness by construction | sharding later needs sagas for cross-shard moves |
| Daily reconciliation | catches every discrepancy | discrepancies are found hours later, not instantly |

## Questions interviewers ask

- **How do you make sure a customer is never charged twice?** Idempotency keys on every PSP call, treating timeouts as pending, and conditional state transitions so duplicates do nothing.
- **What is double-entry bookkeeping and why use it?** Every transaction has debits and credits that sum to zero, so money only moves between accounts and every balance can be explained.
- **Why is the ledger append-only?** History must be auditable; mistakes are fixed with correcting entries, never edits.
- **What is reconciliation?** Matching our ledger against PSP and bank records daily, and investigating every mismatch.
- **Why both webhooks and polling?** Webhooks can be delayed or lost; polling resolves anything left pending.
- **How do you scale a ledger with a hot revenue account?** Split it into sub-accounts and sum them for reporting.

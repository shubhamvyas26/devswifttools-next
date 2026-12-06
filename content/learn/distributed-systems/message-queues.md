---
title: Message Queues and Asynchronous Communication
summary: >-
  Why and when to move work onto a queue, queues versus topics, delivery
  guarantees, visibility timeouts and dead-letter queues, idempotent consumers,
  ordering, backpressure, and how RabbitMQ, SQS, Redis Streams and Kafka
  compare.
status: published
updated: '2026-12-07'
level: intermediate
---
## The email service broke checkout

Checkout called payment, inventory, shipping and email one after another, and waited for each. A normal checkout took 2.3 seconds. When the email service slowed to 3 seconds, checkout took over 5. When the email service restarted, checkout failed for two minutes, so customers couldn't buy anything because a confirmation email couldn't be sent.

Most of that work didn't need to happen while the customer waited. They needed a charged card and an order number. The email, the shipping estimate and the analytics could all happen a few seconds later.

A **message queue** makes that split possible. The service records "this needs doing" in a durable buffer and moves on, and other services do the work at their own pace:

![Sequence diagram: checkout charges the card synchronously, then puts an OrderPlaced message on a queue and confirms to the customer in about 600 ms; email and shipping workers pick up the message later, and if they are slow or down the message waits](/diagrams/message-queues/checkout-async.svg)

Three things improve at once:

- **Isolation.** A slow or broken consumer no longer slows down or breaks the producer.
- **Load levelling.** A spike of 10,000 orders a minute becomes a backlog that workers clear at a steady rate, instead of 10,000 simultaneous calls.
- **Retries for free.** If a worker crashes mid-task, the message is still there for another attempt.

The cost: the work is now **eventually** done, failures show up somewhere other than where the request came in, and you have one more system to run.

## Queues and topics

| Pattern | Each message goes to | Use for |
|---|---|---|
| Queue (point-to-point, competing consumers) | Exactly one of the consumers | Sharing out work: resizing images, sending emails |
| Topic (publish-subscribe) | Every subscriber, each with its own copy | Announcing events that several services care about |
| Request-reply | A reply message back on a reply queue | Long-running jobs whose caller wants the result later |

![Flowchart: on a queue, one producer's messages are shared out so each goes to one of three workers; on a topic, an order event is copied to email, analytics and fraud-check subscribers](/diagrams/message-queues/queue-vs-topic.svg)

Most real systems combine them: an `order-placed` topic, with each subscribing service reading from its own queue and running several workers.

## Delivery guarantees

| Guarantee | Meaning | How | Use for |
|---|---|---|---|
| At most once | Never duplicated, sometimes lost | Acknowledge before processing, or don't acknowledge at all | Metrics, logs you can afford to lose |
| At least once | Never lost, sometimes duplicated | Acknowledge after processing; redeliver on failure | Almost everything |
| Exactly once | Neither | At-least-once delivery plus idempotent processing, or transactions inside one system | Money, stock |

True exactly-once *delivery* over a network isn't possible. If an acknowledgement is lost, the broker can't tell "processed" from "never got it". What you can get is exactly-once *effect*: deliver at least once, and make processing a duplicate do nothing. Kafka's "exactly-once semantics" is this idea applied within Kafka, covering consume, process and produce back to Kafka.

## What happens to a message

![Flowchart: a received message is hidden for the visibility timeout; if processed it is acknowledged and deleted; on error, crash or timeout it reappears with a higher receive count, and after five attempts it moves to the dead-letter queue for alerting, inspection and replay](/diagrams/message-queues/delivery.svg)

- **Visibility timeout (SQS) or unacknowledged state (RabbitMQ).** A received message is hidden from other consumers, not deleted. Set the timeout longer than processing normally takes, and extend it for long tasks, or the message reappears while you're still working on it and gets processed twice.
- **Retries with backoff.** Immediate redelivery of a message that failed because a dependency is down just fails again. Delay retries, increasing each time.
- **Dead-letter queue.** After a set number of attempts, park the message somewhere separate rather than retrying forever. A **poison message** (one that can never succeed, such as malformed data) would otherwise block or burn workers indefinitely. Alert on the dead-letter queue's depth, find the cause, fix it, then replay.

## Idempotent consumers

At-least-once delivery means duplicates will arrive: after timeouts, consumer crashes, broker failovers, producer retries. The consumer must make the second delivery harmless. The standard way is to record the message ID **in the same transaction as the work**, using a table with the ID as its primary key:

```text
BEGIN;
INSERT INTO processed_messages (id) VALUES (:msg_id) ON CONFLICT DO NOTHING;
-- 0 rows inserted?  already handled: COMMIT and acknowledge.
-- 1 row inserted?   do the work (create the order) in this same transaction, then COMMIT.
```

If the work fails, the transaction rolls back, the ID isn't recorded, and the redelivered message is processed properly. If the work succeeds, the ID and the work are committed together, so a redelivery finds the ID and does nothing.

The code below shows the same logic against a small in-memory store, where one lock stands in for the database transaction: the ID check, the work and recording the ID happen together or not at all. The tests deliver the same message twice, then fail one delivery partway and redeliver it.


```go
package main

import (
	"errors"
	"fmt"
	"sync"
)

type Message struct {
	ID      string
	OrderID string
	Amount  int
}

// Store stands in for a database: the mutex plays the part of a transaction.
type Store struct {
	mu        sync.Mutex
	processed map[string]bool
	orders    map[string]int
}

// Handle applies msg once, however many times it's delivered.
func (s *Store) Handle(msg Message, apply func(Message) error) (duplicate bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.processed[msg.ID] {
		return true, nil // already handled: acknowledge and move on
	}
	if err := apply(msg); err != nil {
		return false, err // nothing recorded; the broker will redeliver
	}
	s.orders[msg.OrderID] += msg.Amount
	s.processed[msg.ID] = true // recorded together with the work
	return false, nil
}

// --- tests ---
func main() {
	s := &Store{processed: map[string]bool{}, orders: map[string]int{}}
	ok := func(Message) error { return nil }
	m := Message{"m-1", "o-1", 500}

	if dup, _ := s.Handle(m, ok); dup {
		panic("first delivery")
	}
	if dup, _ := s.Handle(m, ok); !dup || s.orders["o-1"] != 500 {
		panic("the duplicate must change nothing")
	}

	flaky := Message{"m-2", "o-2", 300}
	if _, err := s.Handle(flaky, func(Message) error { return errors.New("db timeout") }); err == nil {
		panic("expected failure")
	}
	if s.processed["m-2"] || s.orders["o-2"] != 0 {
		panic("a failed attempt must leave no trace")
	}
	if dup, err := s.Handle(flaky, ok); dup || err != nil || s.orders["o-2"] != 300 {
		panic("the redelivery is processed")
	}

	var wg sync.WaitGroup
	for range 50 { // the same message delivered to many consumers at once
		wg.Add(1)
		go func() { defer wg.Done(); s.Handle(Message{"m-3", "o-3", 100}, ok) }()
	}
	wg.Wait()
	if s.orders["o-3"] != 100 {
		panic(fmt.Sprint(s.orders["o-3"]))
	}
	fmt.Println("ok")
}
```

```java
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;

record Message(String id, String orderId, int amount) {}

/** Stands in for a database: synchronized plays the part of a transaction. */
class Store {
    final Set<String> processed = new HashSet<>();
    final Map<String, Integer> orders = new HashMap<>();

    /** Applies msg once, however many times it's delivered. Returns true for a duplicate. */
    synchronized boolean handle(Message msg, Consumer<Message> apply) {
        if (processed.contains(msg.id())) return true; // already handled: acknowledge and move on
        apply.accept(msg); // an exception here records nothing; the broker will redeliver
        orders.merge(msg.orderId(), msg.amount(), Integer::sum);
        processed.add(msg.id()); // recorded together with the work
        return false;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) throws Exception {
        Store s = new Store();
        Consumer<Message> ok = m -> {};
        Message m = new Message("m-1", "o-1", 500);
        if (s.handle(m, ok)) throw new RuntimeException("first delivery");
        if (!s.handle(m, ok) || s.orders.get("o-1") != 500) throw new RuntimeException("the duplicate must change nothing");

        Message flaky = new Message("m-2", "o-2", 300);
        try {
            s.handle(flaky, x -> { throw new IllegalStateException("db timeout"); });
            throw new RuntimeException("expected failure");
        } catch (IllegalStateException expected) {
            // nothing was recorded
        }
        if (s.processed.contains("m-2") || s.orders.containsKey("o-2")) throw new RuntimeException("no trace");
        if (s.handle(flaky, ok) || s.orders.get("o-2") != 300) throw new RuntimeException("the redelivery is processed");

        Thread[] threads = new Thread[50]; // the same message delivered to many consumers at once
        for (int i = 0; i < threads.length; i++) {
            threads[i] = Thread.ofVirtual().start(() -> s.handle(new Message("m-3", "o-3", 100), ok));
        }
        for (Thread t : threads) t.join();
        if (s.orders.get("o-3") != 100) throw new RuntimeException("o-3: " + s.orders.get("o-3"));
        System.out.println("ok");
    }
}
```

```python
import threading


class Store:
    """Stands in for a database: the lock plays the part of a transaction."""

    def __init__(self):
        self.processed, self.orders = set(), {}
        self._lock = threading.Lock()

    def handle(self, msg, apply):
        """Applies msg once, however many times it's delivered. Returns True for a duplicate."""
        with self._lock:
            if msg["id"] in self.processed:
                return True  # already handled: acknowledge and move on
            apply(msg)  # an exception here records nothing; the broker will redeliver
            self.orders[msg["order"]] = self.orders.get(msg["order"], 0) + msg["amount"]
            self.processed.add(msg["id"])  # recorded together with the work
            return False

# --- tests ---
from concurrent.futures import ThreadPoolExecutor

s = Store()
ok = lambda m: None
m = {"id": "m-1", "order": "o-1", "amount": 500}
assert s.handle(m, ok) is False
assert s.handle(m, ok) is True and s.orders["o-1"] == 500

def broken(_):
    raise TimeoutError("db timeout")

flaky = {"id": "m-2", "order": "o-2", "amount": 300}
try:
    s.handle(flaky, broken)
    raise AssertionError("expected failure")
except TimeoutError:
    pass
assert "m-2" not in s.processed and "o-2" not in s.orders
assert s.handle(flaky, ok) is False and s.orders["o-2"] == 300

with ThreadPoolExecutor(16) as ex:  # the same message delivered to many consumers at once
    list(ex.map(lambda _: s.handle({"id": "m-3", "order": "o-3", "amount": 100}, ok), range(50)))
assert s.orders["o-3"] == 100
print("ok")
```

```javascript
// Stands in for a database. handle() never awaits between the check and the record,
// so on JavaScript's single thread it behaves like one transaction.
class Store {
  processed = new Set();
  orders = new Map();

  // Applies msg once, however many times it's delivered. Returns true for a duplicate.
  handle(msg, apply) {
    if (this.processed.has(msg.id)) return true; // already handled: acknowledge and move on
    apply(msg); // a throw here records nothing; the broker will redeliver
    this.orders.set(msg.order, (this.orders.get(msg.order) ?? 0) + msg.amount);
    this.processed.add(msg.id); // recorded together with the work
    return false;
  }
}

// --- tests ---
const s = new Store();
const ok = () => {};
const m = { id: 'm-1', order: 'o-1', amount: 500 };
if (s.handle(m, ok) !== false) throw new Error('first delivery');
if (s.handle(m, ok) !== true || s.orders.get('o-1') !== 500) throw new Error('the duplicate must change nothing');

const flaky = { id: 'm-2', order: 'o-2', amount: 300 };
let threw = false;
try {
  s.handle(flaky, () => {
    throw new Error('db timeout');
  });
} catch {
  threw = true;
}
if (!threw || s.processed.has('m-2') || s.orders.has('o-2')) throw new Error('a failed attempt must leave no trace');
if (s.handle(flaky, ok) !== false || s.orders.get('o-2') !== 300) throw new Error('the redelivery is processed');

await Promise.all(Array.from({ length: 50 }, async () => s.handle({ id: 'm-3', order: 'o-3', amount: 100 }, ok)));
if (s.orders.get('o-3') !== 100) throw new Error('o-3');
console.log('ok');
```

Acknowledge the message only after the transaction commits. Where you can't share a transaction (for example, calling an external API), pass the message ID as that API's idempotency key.

On the producer side, use the [transactional outbox](/learn/distributed-systems/distributed-transactions) so a message is published if and only if the database change committed.

## Ordering

Most queues don't guarantee order once you have several consumers. Even if messages leave the queue in order, worker 2 may finish before worker 1. Decide what order you actually need:

- **Usually none.** Each message stands alone, such as resizing an image.
- **Per entity.** All events for order 42 must be handled in sequence, but different orders can run in parallel. Use a key: SQS FIFO message group IDs, Kafka partition keys, or RabbitMQ consistent-hash exchanges. Only one consumer handles a key at a time.
- **Global.** One consumer, one queue. That's rarely worth its throughput limit.

Messages can carry version numbers, so a consumer can detect and ignore an out-of-date update that arrives late.

## Backpressure and scaling

A queue absorbs spikes, but it doesn't make capacity appear. If messages arrive faster than they're processed for long enough, the backlog grows without limit.

- **Watch the age of the oldest message**, not just queue depth. "Ten thousand messages" might be ten seconds or ten hours of work. Age tells you how late you are.
- **Scale consumers on backlog** (for example, KEDA on Kubernetes, or SQS-based autoscaling), within what downstream databases can take.
- **Limit concurrency per consumer** with prefetch counts (RabbitMQ) or batch sizes, so one worker doesn't grab more than it can finish within the visibility timeout.
- **Batch** sends and receives for throughput. Larger batches mean higher latency and more redelivered work when a batch fails.
- **Bound the queue** or reject at the edge if a backlog would grow beyond any useful age. A notification that arrives six hours late may be worse than none.

## Choosing a broker

| | RabbitMQ | Amazon SQS | Redis Streams | Apache Kafka |
|---|---|---|---|---|
| Model | Queues with routing (exchanges) | Managed queues | Append-only stream in Redis | Partitioned, replicated log |
| Ordering | Per queue, one consumer | Standard: none; FIFO: per message group | Per stream | Per partition |
| Replay old messages | No (deleted when acknowledged) | No | Yes, until trimmed | Yes, for the retention period |
| Throughput | Tens of thousands per second per queue | Standard: nearly unlimited; FIFO: 300 per second per action, more with batching or high-throughput mode | Very high, limited by memory | Millions per second across partitions |
| Run it | Self-hosted or managed | Fully managed (AWS) | Wherever Redis runs | Self-hosted or managed; the most to operate |
| Good for | Task queues and flexible routing | AWS workloads with no operations team | Light streaming when you already run Redis | Event streams, many consumers, replay |

For a background job queue in AWS, start with SQS. For routing-heavy messaging, use RabbitMQ. When many independent consumers need the same events, or you need to replay history, use Kafka (see [Kafka](/learn/distributed-systems/kafka-deep-dive)).

## When not to use a queue

- The caller needs the answer now, such as "is this card valid?" Use a synchronous call with a timeout.
- The flow is simple and in one service. A database table of pending jobs, picked up with `SELECT … FOR UPDATE SKIP LOCKED`, is a perfectly good queue for modest volumes.
- You can't yet monitor dead-letter queues and consumer lag. An unmonitored queue is where failures go to be forgotten.

## Key takeaways

- Queue anything the user doesn't need to wait for. It isolates failures, smooths spikes and gives you retries.
- Queues share work. Topics copy events to every subscriber.
- Design for at-least-once delivery: idempotent consumers that record message IDs in the same transaction as the work.
- Set visibility timeouts above processing time, retry with backoff, and dead-letter after a few attempts, with an alert.
- Order per key, not globally, and only where you need it.
- Monitor the age of the oldest message and scale consumers on it.

## Questions interviewers ask

1. **A consumer occasionally sends two confirmation emails. Why, and how do you stop it?** A redelivery after a timeout or crash. Record the message ID before sending, or pass it to the email provider as an idempotency key.
2. **Processing takes 45 seconds and the visibility timeout is 30. What happens?** The message reappears mid-processing and a second worker starts on it. Raise the timeout or extend it while working.
3. **One malformed message keeps crashing workers. What protects you?** A maximum receive count and a dead-letter queue, plus an alert on its depth.
4. **Order events for the same order are applied out of sequence. How do you fix it without losing parallelism?** Partition by order ID (FIFO message groups or Kafka keys), and use version numbers so stale updates are ignored.
5. **The queue depth is 50,000. Good or bad?** It depends on age. Check the oldest message's age against how late that work is allowed to be.
6. **When is a database table better than a broker?** At modest volume, inside one service, when you want jobs to be transactional with the data they belong to.

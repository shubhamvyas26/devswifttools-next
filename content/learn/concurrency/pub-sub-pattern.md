---
title: Publish/subscribe
summary: >-
  Send one event to many independent listeners: an in-process event bus with
  channels, per-subscriber buffers, deciding what happens with slow
  subscribers, and when to move to a broker like NATS or Kafka.
status: published
updated: '2026-12-11'
level: intermediate
---

# Publish/subscribe

When an order is placed, the order service calls the email service, then the stock service, then analytics, in that order. One day analytics is slow, and checkout takes 4 seconds. The next day the email service is down, and orders fail to save.

None of those listeners should be able to slow down or break checkout. With **publish/subscribe**, the order service publishes one `OrderPlaced` event and moves on. Every interested part of the system subscribes and gets its own copy, and the publisher doesn't need to know who they are.

## One event, many copies

![Flowchart: the order service publishes OrderPlaced to an event bus, in-process channels or a broker, which delivers a copy to email, stock and analytics, each through its own buffered channel](/diagrams/con-pubsub/bus.svg)

Inside one Go process, a small bus gives each subscriber its own buffered channel:

```go
type Bus struct {
	mu   sync.RWMutex
	subs map[string][]chan Event
}

func (b *Bus) Subscribe(topic string, buf int) <-chan Event {
	ch := make(chan Event, buf)
	b.mu.Lock(); b.subs[topic] = append(b.subs[topic], ch); b.mu.Unlock()
	return ch
}

func (b *Bus) Publish(topic string, e Event) {
	b.mu.RLock(); defer b.mu.RUnlock()
	for _, ch := range b.subs[topic] {
		select {
		case ch <- e:
		default:
			dropped.Add(1) // subscriber is full: see below
		}
	}
}
```

Each subscriber runs its own goroutine reading its channel, so a slow one only fills its own buffer. Remember to provide `Unsubscribe`, which removes and closes the channel, or subscribers leak.

## Slow subscribers

![Flowchart: when a subscriber's buffer is full you can block the publisher, where one slow reader stalls everyone; drop and count, fine for metrics and live views; disconnect it so it resubscribes and catches up; or use a durable log such as Kafka or NATS JetStream when no event may be lost](/diagrams/con-pubsub/slow.svg)

This is the real design decision. A subscriber's buffer will eventually fill, and the publisher has to choose:

- **Block** until there's room: simple and lossless, but one slow subscriber stalls the publisher and every other subscriber. Rarely right.
- **Drop and count**: right for live dashboards, typing indicators and metrics, where the next event replaces the last.
- **Disconnect** the slow subscriber, which then reconnects and fetches what it missed some other way.
- **Persist**: if no event may be lost, an in-memory bus is the wrong tool.

## When to use a broker

An in-process bus lives and dies with the process: events in its buffers vanish on a crash or deploy, and other services can't subscribe. Move to a broker when you need any of:

- delivery across services or across instances
- events that survive restarts, with replay
- consumers that can be down for a while and catch up

**Redis pub/sub** and core **NATS** are fast fire-and-forget fan-out, with no history. **NATS JetStream**, **Kafka**, **Redpanda** and cloud services (SNS with SQS, Google Pub/Sub) store events durably and let each consumer group read at its own pace. That also brings at-least-once delivery, so subscribers must handle duplicates. The data engineering lessons cover this in depth.

Saving an order and publishing its event must not get out of step. If the publish fails after the database commit, the event is lost. The **outbox pattern** fixes it: write the event to an `outbox` table in the same transaction, and have a relay publish it.

## Questions interviewers ask

- **What is pub/sub?** Publishers send events to topics without knowing the subscribers. Each subscriber gets its own copy.
- **Pub/sub versus a work queue?** Pub/sub delivers every event to every subscriber. A queue gives each job to one worker.
- **How do you handle a slow subscriber?** Per-subscriber buffers, then drop, disconnect, or use a durable broker, depending on whether loss is acceptable.
- **When do you need a broker instead of channels?** Across processes, for durability and replay, or for consumers that may be offline.
- **What is the outbox pattern?** Writing the event to a table in the same transaction as the data change, then publishing it reliably from there.

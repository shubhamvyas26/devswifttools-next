---
title: Message queues
summary: >-
  How a message queue works, with a runnable worker that retries and sets
  aside a message that keeps failing; the advantages of queues; the
  features to look for, from push and pull to dead-letter queues and
  exactly-once claims; and backpressure.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## One bad message, and the queue keeps going

A queue of jobs, one of which can never succeed. The worker takes each job, processes it, and only deletes it once it has finished. A job that fails goes back on the queue to try again, and after three failed attempts it's set aside:

```python
from collections import deque

queue = deque([{"id": 1, "body": "resize photo 1"},
               {"id": 2, "body": None},  # a malformed job: it will always fail
               {"id": 3, "body": "resize photo 3"}])
dead_letters, attempts, MAX_ATTEMPTS = [], {}, 3

def process(job):
    if job["body"] is None:
        raise ValueError("no body")
    print("done:", job["body"])

while queue:
    job = queue.popleft()  # receive
    attempts[job["id"]] = attempts.get(job["id"], 0) + 1
    try:
        process(job)  # success: the job is gone for good (acknowledged)
    except ValueError as e:
        if attempts[job["id"]] < MAX_ATTEMPTS:
            queue.append(job)  # not acknowledged: it will be delivered again
        else:
            dead_letters.append(job)  # give up and set it aside for a person to look at

print("dead letters:", dead_letters)
# done: resize photo 1
# done: resize photo 3
# dead letters: [{'id': 2, 'body': None}]
```

Three ideas carry most of what queues do. A message is deleted only after it's been handled, so a worker that crashes halfway loses nothing. A message that fails is delivered again, so it may be handled more than once. And a message that can never succeed is moved aside rather than blocking the queue forever. Real queues such as Amazon SQS and RabbitMQ do the same, across many machines.

## What a message queue is

A message queue is a way for services to communicate asynchronously. Producers send messages to the queue, and consumers take them off it, each in their own time.

Queues help manage work in large distributed systems. In a small system with a light load, a write takes a predictable time. In a large, busy one, how long a piece of work takes can vary enormously, and a queue lets the system accept work now and do it when it can.

![Flowchart: two producers send messages to a queue; two workers receive from it; a worker that succeeds acknowledges and the message is deleted; one that fails leaves the message to be retried later; after three failed attempts the message moves to a dead-letter queue](/diagrams/prep/message-queues/flow.svg)

## How it works

Messages stay in the queue until they've been processed and deleted. Each message is handled by **one** consumer, even when several consumers read from the same queue: they compete for messages, which spreads the work.

- A producer sends a job to the queue, and can immediately tell the user the job has been accepted.
- A consumer takes the job from the queue, processes it, and signals that it's done, which deletes it.

"Each message is processed only once" is the goal, not a guarantee: if a consumer crashes before signalling, the message is delivered again, as in the opening.

## Advantages

- **Scalability:** you add workers exactly where the work is. When load peaks, many instances of the application can add requests to the queue without getting in each other's way.
- **Decoupling:** producers and consumers don't depend on each other, which makes separate components much simpler to build.
- **Performance:** producers and consumers each talk to the queue, not to each other, so a producer adds work without waiting for it to be done.
- **Reliability:** messages are stored durably, so work isn't lost when part of the system goes offline.

## Features

### Push or pull delivery

With **pull**, consumers ask the queue for messages. With **push**, the queue notifies consumers when a message is available. Long polling is a middle way: a pull that waits, up to a set time, for a message to arrive, instead of returning empty straight away. Most queues support pull, and many support both.

### FIFO queues

In a first-in, first-out queue, the oldest message, at the head of the queue, is processed first.

### Scheduled or delayed delivery

Many queues let you set a time for a message to be delivered. If every message needs the same delay, a delay queue applies it to all of them.

### At-least-once delivery

Queues keep several copies of messages for durability, and redeliver them after failures, so each message is delivered at least once, and sometimes more than once. Amazon's documentation for SQS standard queues: "more than one copy of a message might be delivered, and messages may occasionally arrive out of order" ([AWS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html)). Consumers must therefore be [idempotent](/learn/system-design/idempotency): handling a message twice must do no more harm than handling it once.

### Exactly-once delivery

When duplicates can't be tolerated, some FIFO queues filter them out. Be precise about what that means. SQS FIFO queues "don't introduce duplicate messages", and a sender's retry within a "5-minute deduplication interval" isn't added twice ([AWS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html)). But if a consumer crashes after acting on a message and before deleting it, the message is still delivered again. Deduplication stops duplicate sends; it doesn't make your consumer's side effects happen exactly once. Keep consumers idempotent anyway.

### Dead-letter queues

A dead-letter queue is where messages that can't be processed successfully are sent, so they're set aside for inspection without blocking the queue or wasting effort on a message that will never succeed. The opening's `dead_letters` list is one. In SQS, you set how many receive attempts a message gets before it's moved ([AWS](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)).

### Ordering

Most queues offer best-effort ordering: messages generally arrive in the order they were sent, but not always. FIFO queues guarantee order, usually at lower throughput. Several consumers working in parallel also finish messages out of order, whatever the queue guarantees.

### Poison pills

The term has two uses:

- A **poison pill** is a special message that tells a consumer to stop: it receives it and shuts down instead of waiting for more work, a bit like closing a socket.
- A **poison message** is one that crashes or fails every consumer that handles it, like the malformed job in the opening. Without a retry limit and a dead-letter queue, it's retried forever.

### Security

Queues authenticate the applications that send and receive, and can encrypt messages both in transit over the network and while stored in the queue.

### Task queues

A task queue accepts tasks with their data, runs them, and delivers the results. Task queues often support scheduling, and are used to run heavy jobs in the background. Celery and Sidekiq are examples; [async processing](/learn/system-design/async-processing) covers background jobs in depth.

## Backpressure

If a queue keeps growing, it can outgrow memory, which means disk reads and even slower processing. Backpressure limits the queue's size, so jobs already in it keep moving quickly. Once the queue is full, new requests get a "server busy" answer, such as HTTP 503, and the client tries again later, ideally with [exponential backoff](/learn/system-design/rate-limiting). Rejecting work early is better than accepting it and never finishing.

## Examples

- [Amazon SQS](https://aws.amazon.com/sqs/)
- [RabbitMQ](https://www.rabbitmq.com/)
- [Apache ActiveMQ](https://activemq.apache.org/)
- [ZeroMQ](https://zeromq.org/), which is a messaging library you build queues with, rather than a broker you run

## Questions interviewers ask

1. **What does at-least-once delivery mean for your consumer?** It may see the same message twice, so it must be idempotent.
2. **What is a dead-letter queue for?** Setting aside messages that keep failing, so they don't block or loop forever.
3. **Does a FIFO queue give you exactly-once processing?** It stops duplicate sends; a consumer that crashes before acknowledging still gets the message again.
4. **The queue keeps growing. What do you do?** Add workers if the work can go faster; otherwise apply backpressure and reject new work early.

## Sources

- AWS, Amazon SQS [standard queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues.html), [exactly-once processing](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html) and [dead-letter queues](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html)

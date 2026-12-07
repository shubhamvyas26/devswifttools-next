---
title: Normalization and denormalization
summary: >-
  Keys and the anomalies that bad table design causes, normal forms in
  plain words (1NF, 2NF, 3NF, BCNF), and when to denormalize on purpose
  for read speed, with the consistency work that comes with it.
status: published
updated: '2026-12-07'
level: intermediate
---
## The customer with two addresses

An online shop stored the delivery address on every order row, copied from the customer when they ordered, and the customer service tool edited addresses on orders directly. A customer moved house and called support. The agent updated the address on the latest order. The next order used the profile's old address, and the parcel went to the previous flat. Two copies of one fact had drifted apart.

**Normalization** is designing tables so each fact is stored once. **Denormalization** is copying facts on purpose to make reads faster, and taking on the job of keeping the copies right.

## Keys, briefly

| Term | Meaning |
|---|---|
| Primary key | The column (or columns) that uniquely identifies a row |
| Composite key | A primary key made of several columns, like `(order_id, product_id)` |
| Candidate key | Any column set that could be the primary key; one is chosen |
| Foreign key | A column that refers to another table's primary key |
| Surrogate key | A generated id with no business meaning, like an auto-increment or UUID |
| Natural key | A real-world identifier, like an email or a PAN |

Prefer surrogate keys as primary keys: real-world identifiers change (people change emails) and leak into URLs and logs.

## The anomalies

Take one wide table:

| employee_id | name | team | team_lead |
|---|---|---|---|
| 1 | Asha | Payments | Ravi |
| 2 | Ben | Payments | Ravi |
| 3 | Chen | Search | Dana |

- **Update anomaly:** Payments gets a new lead; you must change every Payments row, and missing one leaves two answers.
- **Insert anomaly:** you can't record that a new team exists, with its lead, until it has an employee.
- **Delete anomaly:** if Chen leaves, you lose the fact that Dana leads Search.

All three come from storing "team → team lead" inside the employee rows. Split it out:

![Diagram: the wide employees table with name, team and team lead is split into an employees table holding employee id, name and team id, and a teams table holding team id, name and lead; each team's lead is now stored once](/diagrams/system-design/normalize-split.svg)

## Normal forms in plain words

- **1NF:** every cell holds one value. No comma-separated lists of tags; put them in their own table, one row each.
- **2NF:** 1NF, and every non-key column depends on the **whole** key. In `order_items (order_id, product_id, quantity, product_name)`, `product_name` depends only on `product_id`, so it belongs in `products`.
- **3NF:** 2NF, and non-key columns depend **only on the key**, not on other non-key columns. `team_lead` depends on `team`, not on `employee_id`, so it moves to `teams`.
- **BCNF:** a stricter 3NF: every column that determines another must be a candidate key. It matters in rare tables with overlapping candidate keys.

The usual summary: every non-key column depends on the key, the whole key, and nothing but the key. Most transactional schemas aim for 3NF.

## Denormalizing on purpose

Normalized schemas make writes simple and correct, but reads may need many joins. At scale, and especially once data is [sharded](/learn/system-design/sharding) so a join may cross machines, you copy data to where it's read:

- a `comment_count` column on `posts`, instead of counting comments on every page view;
- the author's name stored in each post document, so a feed shows it without a lookup;
- a read model built for one screen, as in [CQRS](/learn/system-design/event-sourcing-and-cqrs);
- an order's **price and address at the time of purchase**, which isn't really duplication at all: it's a historical fact that must not change when the product or profile does. The shop in the story got this half right. Copying the address onto the order was correct; letting support edit it there was the bug.

Every copy needs a plan for keeping it right:

| Method | Freshness | Cost |
|---|---|---|
| Update the copies in the same transaction | Immediate | Slower writes; only works in one database |
| Database trigger or materialized view | Immediate or scheduled | Logic hidden in the database |
| Event from the source, consumers update copies | Seconds | Eventual consistency, a pipeline to run |
| Periodic rebuild job | Minutes to hours | Simple, but stale between runs |

Start normalized, measure, and denormalize the specific reads that need it.

## Questions interviewers ask

1. **What problem does normalization solve?** Update, insert and delete anomalies caused by storing the same fact in several places.
2. **Explain 3NF in one sentence.** Every non-key column depends on the key, the whole key, and nothing but the key.
3. **When would you denormalize?** When a frequent read needs expensive joins or cross-shard lookups, and you can keep the copies consistent.
4. **Is copying the price into an order row denormalization?** It's a deliberate snapshot of a historical fact, which must not change when the product price changes.
5. **How do you keep denormalized copies correct?** Update them in the same transaction, or with triggers, events or scheduled rebuilds, depending on how fresh they must be.

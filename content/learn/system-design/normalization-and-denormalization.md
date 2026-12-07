---
title: Normalization and denormalization
summary: >-
  Keys, functional dependencies and the three anomalies that badly designed
  tables cause, shown with a runnable example; the normal forms 1NF to BCNF
  in plain words; and when and how to denormalize on purpose.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## One fact, stored twice, now disagreeing

Here is a small staff table with each person's team stored on every row, and one person who appears twice. Run it and watch one update leave the table contradicting itself:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("create table staff (id integer primary key, name text, role text, team text, team_lead text)")
db.executemany("insert into staff values (?, ?, ?, ?, ?)", [
    (1, "Peter",  "Software Engineer", "A", "Asha"),
    (2, "Brian",  "DevOps Engineer",   "B", "Ravi"),
    (3, "Hailey", "Product Manager",   "C", "Meera"),
    (4, "Hailey", "Product Manager",   "C", "Meera"),
    (5, "Steve",  "Frontend Engineer", "D", "Meera"),
])

# Team C gets a new lead, but the update only touches one of Hailey's rows
db.execute("update staff set team_lead = 'Karan' where id = 3")
print(db.execute("select distinct team_lead from staff where team = 'C'").fetchall())
# [('Karan',), ('Meera',)]: who leads team C? The table now says two things.

# Normalized: each fact stored once
db.executescript("""
create table teams (team text primary key, team_lead text);
insert into teams select distinct team, team_lead from staff where id != 3;
update teams set team_lead = 'Karan' where team = 'C';
""")
print(db.execute("select team_lead from teams where team = 'C'").fetchall())
# [('Karan',)]: one row to change, so it can't disagree with itself
```

Storing a fact in more than one place means every change has to find every copy. Normalization is designing tables so each fact lives in one place. Denormalization is copying facts on purpose, usually to make reads faster, and taking on the job of keeping the copies right.

## Terms

### Keys

| Term | Meaning |
|---|---|
| Primary key | The column, or columns, chosen to uniquely identify every row |
| Composite key | A key made of several columns, like `(order_id, product_id)` |
| Super key | Any set of columns that uniquely identifies rows, including sets with columns you don't need |
| Candidate key | A super key with nothing extra: remove any column and it stops being unique. A table can have several, and one is chosen as the primary key |
| Alternate key | A candidate key that wasn't chosen as the primary key, such as email when id is the primary key |
| Foreign key | A column that refers to another table's primary key |
| Surrogate key | A generated value with no business meaning, such as an auto-increment number or a UUID, used when no natural column makes a good primary key |

A correction to a common definition: a super key isn't "the set of all keys". It's any set of columns that is unique, and a candidate key is a super key with no unnecessary columns.

Prefer surrogate keys as primary keys: real-world identifiers change (people change their email address) and leak into URLs and logs.

### Dependencies

- **Functional dependency:** column B depends on column A if knowing A tells you B, written A → B. An employee id tells you the employee's name: `id → name`.
- **Partial dependency:** a column depends on only part of a composite key. In a table keyed by `(order_id, product_id)`, the product's name depends on `product_id` alone. (A common definition says it "occurs when the primary key determines some other attributes"; that describes every table, and isn't what the term means.)
- **Transitive dependency:** a column depends on another non-key column, which in turn depends on the key. In the table above, `id → team` and `team → team_lead`, so `team_lead` depends on the key only through `team`.

### Anomalies

Anomalies are the problems that come from storing facts more than once, or storing unrelated facts in one table. Normalization fixes them. In the opening table:

- **Insertion anomaly:** you can't record one fact without another. You can't record that a new team E exists, with its lead, until someone joins it, because team facts only live on staff rows.
- **Update anomaly:** one fact is stored on several rows, so a change must update all of them, and a partial update leaves the table contradicting itself, as the opening showed.
- **Deletion anomaly:** deleting one fact deletes another. If Brian, team B's only member, leaves, deleting his row also erases the fact that team B exists and who leads it.

![Diagram: the wide employees table with name, team and team lead is split into an employees table holding employee id, name and team id, and a teams table holding team id, name and lead; each team's lead is now stored once](/diagrams/prep/normalization-and-denormalization/split.svg)

## Normalization

Normalization is organising data into tables, and relationships between them, by rules that remove redundancy and inconsistent dependencies. The aim is that each fact is stored once, so data stays consistent, and the structure can grow to hold new kinds of data without reshaping what's there, so applications are barely affected.

### Normal forms

Each normal form is a set of rules, and each builds on the one before. William Kent's 1983 guide states them in one line each ([Kent](http://www.bkent.net/Doc/simple5.htm)).

**First normal form (1NF)**

- No repeating groups: not `phone1, phone2, phone3` columns, and not a list packed into one field.
- Each set of related data is identified by a primary key.
- Each set of related data gets its own table.
- Each column holds one type of value.

**Second normal form (2NF)**

- The table is in 1NF.
- No partial dependencies. In Kent's words, 2NF "is violated when a non-key field is a fact about a subset of a key". It only matters for tables with composite keys.

**Third normal form (3NF)**

- The table is in 2NF.
- No transitive dependencies: 3NF "is violated when a non-key field is a fact about another non-key field" (Kent). That's `team → team_lead` in the opening table, and the fix was a separate `teams` table.

**Boyce-Codd normal form (BCNF)**

BCNF, sometimes called 3.5NF, is a slightly stronger 3NF that handles some anomalies 3NF misses when a table has several overlapping candidate keys. Its rule:

- The table is in 3NF.
- For every functional dependency X → Y, X is a super key.

Higher forms (4NF, 5NF, 6NF) exist, for rarer kinds of redundancy, and you'll seldom meet them in application design.

A table is usually called "normalized" when it's in 3NF, and most 3NF tables are free of insertion, update and deletion anomalies. Real designs don't always follow the rules perfectly; if you break one of the first three, plan for the redundant data and inconsistencies it can cause.

### Advantages

- Less redundant data.
- A cleaner design that's easier to extend.
- Consistent data: each fact changes in one place.
- Foreign keys let the database enforce relationships (referential integrity).

### Disadvantages

- More tables, and a design that's harder to read at first.
- Reads can be slower, because they need joins.
- More to maintain.

## Denormalization

Denormalization is adding redundant data to tables on purpose, to avoid expensive joins. It makes reads faster at the cost of slower, more complicated writes, since every copy must be kept up to date.

It matters most once data is spread across machines by [federation](/learn/system-design/database-federation) or [sharding](/learn/system-design/sharding), where a join may have to cross the network. Copying the data you need to where it's read avoids that.

Denormalization doesn't mean undoing normalization. You normalize first, then copy specific data for specific reads you've measured. Common examples:

- a `comment_count` column on `posts`, instead of counting comments on every page view;
- the author's name stored in each post document, so a feed shows it without a lookup;
- a read model built for one screen, as in [CQRS](/learn/system-design/cqrs);
- an order's **price and address at the time of purchase**. This isn't really duplication: it's a historical fact that must not change when the product or profile changes later.

Every copy needs a plan for keeping it right:

| Method | How fresh | Cost |
|---|---|---|
| Update the copies in the same transaction | Immediate | Slower writes; only works within one database |
| Database trigger or [materialized view](/learn/system-design/sql-databases) | Immediate or on refresh | Logic hidden in the database |
| An event from the source, and consumers update their copies | Seconds | Eventual consistency, and a pipeline to run |
| A periodic rebuild job | Minutes to hours | Simple, but stale between runs |

### Advantages

- Faster reads.
- Simpler queries, with fewer joins.
- Fewer tables to read from.

### Disadvantages

- Inserts and updates are more expensive.
- A more complicated design.
- More redundant data.
- More chances for copies to disagree, which is the opening's problem, chosen deliberately.

## Questions interviewers ask

1. **What problem does normalization solve?** Insertion, update and deletion anomalies, caused by storing facts more than once.
2. **What's the difference between 2NF and 3NF?** 2NF removes columns that depend on part of a composite key; 3NF removes columns that depend on another non-key column.
3. **When would you denormalize?** When a read is frequent and slow because of joins, especially across shards, and you can keep the copies up to date.
4. **Is storing the price on an order row denormalization?** Not really: it's the price at the time of purchase, a different fact from the product's current price.

## Sources

- William Kent, [A Simple Guide to Five Normal Forms in Relational Database Theory](http://www.bkent.net/Doc/simple5.htm), 1983
- E. F. Codd, [A Relational Model of Data for Large Shared Data Banks](https://dl.acm.org/doi/10.1145/362384.362685), 1970

---
title: Databases and DBMS
summary: >-
  What a database and a database management system are, the parts every
  database shares (schema, tables, columns, rows), the main types of
  database, and the challenges of running one at scale.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Two programs, one file

Write a program that keeps a shop's stock in a text file: read the number, subtract one, write it back. It works, until two orders arrive at the same moment. Both read 1, both write 0, and you've sold one item twice. Then the machine crashes halfway through a write, and the file is half old and half new. Now add a second program that needs the same data, and a rule that stock can never go below zero.

You can solve each of those problems yourself. Or you can use software whose whole job is solving them, which is what a database management system is. Here are two of those problems, handled by SQLite, the database built into Python:

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("create table stock (item text primary key, quantity integer check (quantity >= 0))")
db.execute("insert into stock values ('lamp', 1)")
db.commit()

# A rule the DBMS enforces for every program that uses this data
try:
    db.execute("update stock set quantity = quantity - 2 where item = 'lamp'")
except sqlite3.IntegrityError as e:
    print("refused:", e)  # refused: CHECK constraint failed: quantity >= 0

# Several changes that happen together or not at all
try:
    with db:  # a transaction: commits at the end, rolls back on error
        db.execute("update stock set quantity = 0 where item = 'lamp'")
        raise RuntimeError("crash halfway")
except RuntimeError:
    pass
print(db.execute("select quantity from stock").fetchone())  # (1,): the half-done change was undone
```

## What is a database?

A database is an organised collection of structured information, or data, usually stored electronically on a computer. It's normally controlled by a database management system (DBMS). Together, the data, the DBMS and the applications that use them make up a database system, which people usually just call "the database".

## What is a DBMS?

A DBMS is the software between the data and the people or programs that use it. It lets them read, add, change and delete data, and it manages how that data is organised and stored so those operations are fast. It also handles the administrative work: monitoring performance, tuning, backup and recovery.

Underneath, a DBMS does the jobs from the opening: it keeps data consistent when many users change it at once ([transactions](/learn/system-design/transactions)), enforces rules about what data is allowed, survives crashes without losing committed changes, and finds data quickly without reading all of it ([indexes](/learn/system-design/indexes)).

![Flowchart: a shop app, a reporting job and an admin tool all send requests to the DBMS; its query engine uses transactions to keep concurrent changes consistent, rules such as quantity of at least zero, indexes to find rows without reading everything, and a log so committed changes survive a crash, all over the data files on disk](/diagrams/system-design/dbms.svg)

## Components

Most databases share these parts:

- **Schema:** defines the shape of the data and what kind of data can go where. A schema can be enforced strictly across the whole database, loosely on part of it, or not at all.
- **Table:** holds data in columns and rows, like a spreadsheet. A table can have two columns or a hundred, depending on what it describes.
- **Column:** a set of values of one type, one for each row: text, numbers, timestamps, and so on.
- **Row:** one record in a table. A table can hold millions of rows.

Tables, columns and rows are the relational model's terms; other kinds of database have their own equivalents, such as documents and fields.

## Types

- **[SQL (relational)](/learn/system-design/sql-databases):** data in tables with relationships between them, queried with SQL.
- **[NoSQL](/learn/system-design/nosql-databases):** a broad group of databases that don't use the relational model, including:
  - **Document** stores
  - **Key-value** stores
  - **Graph** databases
  - **Time-series** databases
  - **Wide-column** stores
  - **Multi-model** databases, which combine several of these

[SQL vs NoSQL](/learn/system-design/sql-and-nosql-databases) compares the two, and [choosing a database](/learn/system-design/choosing-a-database) turns the comparison into a decision.

## Challenges

Running databases at scale brings its own problems:

- **Growing data volume:** data keeps arriving from users, devices and other systems, and the database has to keep absorbing it.
- **Security:** data has to be protected from breaches while staying easy for authorised users to reach.
- **Keeping up with demand:** people want answers from fresh data, quickly.
- **Running it:** as databases grow more complex, they need more skilled people to manage them.
- **Scaling:** it's hard to predict how much capacity you'll need, especially with your own hardware ([scalability](/learn/system-design/scalability), [sharding](/learn/system-design/sharding)).
- **Where the data lives:** rules on data residency and sovereignty, or latency needs, can require keeping data in particular countries or on your own premises.

## Questions interviewers ask

1. **What does a DBMS give you that files don't?** Safe concurrent access, transactions, constraints, crash recovery, indexes and a query language.
2. **What is a schema?** The definition of the data's shape: which fields exist, their types and the rules they follow.
3. **Name the main kinds of NoSQL database.** Document, key-value, graph, time-series, wide-column, and multi-model databases that combine them.

## Sources

- SQLite, [CREATE TABLE and CHECK constraints](https://www.sqlite.org/lang_createtable.html)
- Python, [sqlite3 module](https://docs.python.org/3/library/sqlite3.html)

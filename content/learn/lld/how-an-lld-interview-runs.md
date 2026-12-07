---
title: How a low-level design interview runs
summary: >-
  What interviewers mean by low-level design, the six steps a good
  answer moves through in 45 minutes, and the mistakes that sink
  otherwise strong candidates, shown on a small library-loans example.
status: published
updated: '2026-12-07'
level: beginner
---
## The interview that goes wrong

The prompt is one line: "Design a library system." The candidate nods and starts typing: a `Book` class, a `Member` class, a `Library` class with twenty methods. Twenty minutes later the interviewer asks, "What happens when two people try to borrow the last copy at the same moment?" The `Library` class has no answer, and changing it means rewriting half of what's on screen.

Nothing in that code was wrong line by line. The candidate skipped the part the interview was actually about: deciding **what to build**, and **which object is responsible for what**, before writing it.

## What low-level design means

**Low-level design** (LLD), also called object-oriented design or machine coding, is about the inside of **one program**: which classes or types it has, what each one knows and does, and how they call each other. The output is a class diagram and working code.

**High-level design** (HLD), covered in [System Design](/learn/system-design), is about **many programs**: servers, databases, queues and caches, and how requests travel between them. A parking-lot question is LLD; "design a URL shortener for a billion users" is HLD. Some interviews blend the two, but they test different skills.

| | Low-level design | High-level design |
|---|---|---|
| Scope | one program | many services and machines |
| Building blocks | classes, interfaces, methods | servers, databases, queues, caches |
| Output | class diagram and code | box-and-arrow diagram and numbers |
| Typical worry | a change breaks five classes | a machine fails or traffic grows tenfold |

## The six steps

A 45-minute LLD round usually rewards the same order of work. The time on the right is a guide, not a rule.

| Step | What you do | Time |
|---|---|---|
| 1. Requirements | Ask questions; write down what it must do and what's out of scope | 5–8 min |
| 2. Entities | List the nouns that matter and what each one owns | 5 min |
| 3. Relationships | Decide who holds whom, and draw a class diagram | 5 min |
| 4. Behaviour | Walk one or two main flows through the objects | 5 min |
| 5. Code | Write the core classes and a short test of one flow | 15–20 min |
| 6. Extensions | Answer "what if…" changes and name the trade-offs | rest |

### 1. Requirements

Ask until you could write the test cases. For a library:

- Can a member borrow several books? (Yes, up to 5.)
- Does the library hold several **copies** of the same title? (Yes.)
- How long is a loan, and are there fines? (14 days; ₹10 per late day.)
- Can members reserve a book that's out? (Not in this version.)
- Is this one desk or many desks at once? (Several desks, so it must be safe when two act at the same time.)

Write the answers down as a numbered list the interviewer can see. Also write what's **out of scope**, such as payments and search, so you don't drift into it later.

### 2. Entities

Pick out the nouns that have **data and rules of their own**. Not every noun becomes a class.

- `Book`: a title, with an ISBN. Several physical copies can share it.
- `Copy`: one physical item on a shelf, with an id and whether it's on loan.
- `Member`: who borrows, with their current loans.
- `Loan`: which copy, which member, when it's due, when it came back.
- `Library`: the entry point that the desks call.

Separating `Book` from `Copy` is the kind of decision interviewers look for: it falls straight out of the requirement "several copies of the same title".

### 3. Relationships

Say who **owns** whom and in which direction calls go:

![Entity diagram: a Library has many Books, each with many Copies, and many Members, each with many Loans; each Loan points at one Copy](/diagrams/lld/how-an-lld-interview-runs.svg)

Keep it small. A diagram with every field and getter is harder to read than one with the five boxes and the arrows that matter.

### 4. Behaviour

Walk the main flow in words, naming which object does each step:

1. The desk calls `library.borrow(member_id, isbn, today)`.
2. `Library` finds the member and checks they have fewer than 5 loans.
3. `Library` asks the `Book` for a free `Copy`, and marks it on loan **in the same locked step**, so two desks can't take the same copy.
4. `Library` creates a `Loan` due in 14 days and adds it to the member.

Walking the flow is where missing pieces show up: here, step 3 is where the concurrency requirement from step 1 lands.

### 5. Code

Write the classes that carry the rules, in a language you're fluent in, and one short test of the main flow. Skip getters, setters and boilerplate: say "and the usual constructor" and move on. Pass in anything that varies or is hard to test, such as the current date or the fine rule, instead of reading it from a global. Every design lesson in this course shows full code in four languages, with tests.

### 6. Extensions

Expect "what if" questions: reservations, different loan rules for students, a second branch. A good design absorbs them with **new classes**, not edits everywhere. When you answer, name the trade-off: "a reservation queue per book makes returns slightly slower, but borrowing stays the same".

## What interviewers are scoring

- **Clarifying**: did you ask the questions that change the design, and write down the answers?
- **Responsibilities**: does each class have one clear job, with data and the rules about that data in the same place?
- **Extensibility**: can likely changes be made by adding code rather than editing it? This is where [SOLID](/learn/lld/solid-principles) and design patterns come in.
- **Correctness under concurrency**: when shared state can be touched by two callers, is it protected?
- **Working code**: does the core flow run, and could you test it?
- **Communication**: did you explain choices and trade-offs as you went?

## Mistakes that cost the most

- **Coding before asking.** Requirements decide the entities; guessing them means rebuilding later.
- **The god class.** One `Library` class that does everything. Move rules next to the data they're about: the due date belongs to `Loan`, the loan limit to `Member`.
- **Patterns for their own sake.** Using a factory, a singleton and an observer because they're expected. Use a pattern when you can name the change it makes easy.
- **Ignoring concurrency.** If the prompt has several desks, entrances or users, two of them will act at once.
- **No tests.** Even one test of the main flow shows the design works and makes later changes safe.

## How this course is organised

1. **Principles**: [SOLID](/learn/lld/solid-principles), and the habits that keep code simple.
2. **Patterns**: the dozen design patterns that come up in interviews, each shown solving a real change request.
3. **Designs**: complete worked problems, starting with the [parking lot](/learn/lld/parking-lot) and including the [library system](/learn/lld/library-management) sketched above, each following the six steps above, with runnable code.

## Questions interviewers ask

- **What's the difference between LLD and HLD?** LLD designs classes inside one program; HLD designs services and machines working together.
- **What do you do first?** Ask questions until the requirements are clear enough to test, and write them down.
- **How do you choose classes?** Nouns with their own data and rules become classes; put each rule next to the data it's about.
- **When do you use a design pattern?** When it makes a likely change cheap, and you can say which change.
- **How do you handle two users acting at once?** Find the shared state and make each check-and-update a single locked or atomic step.

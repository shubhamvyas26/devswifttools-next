---
title: "Conflict Resolution in Distributed Systems"
description: "What to do when replicas accept concurrent writes: last-write-wins and what it loses, detecting conflicts with version vectors, siblings, field-level merges, CRDTs, and preventing conflicts in the first place."
topic: "distributed-systems"
category: "system-design"
difficulty: "advanced"
tags: ["conflict-resolution", "crdt", "eventual-consistency"]
date: "2024-02-12"
author: "DevSwiftTools"
readtime: "15 min"
---

# Conflict Resolution in Distributed Systems

## Both writes succeeded

A user edits their shopping list on their phone while on a train with no signal, adding bread. Meanwhile, on their laptop, they add eggs. The phone reconnects and syncs. Both writes were accepted, each by a different replica, and each was based on the same old version `{milk}`.

What should the list be? Obviously `{milk, eggs, bread}`. But a system using "last write wins" keeps whichever write has the later timestamp, and silently throws the other away.

Conflicts arise whenever more than one place accepts writes to the same data without coordinating: multi-leader replication across regions, leaderless stores like Cassandra and Riak, offline-capable mobile apps, and collaborative editors. See [replication](/blogs/distributed-systems/data/07-replication-strategies) for where they come from. This post is about what to do with them.

![Flowchart: when replicas change the same data concurrently, first ask whether it can be prevented by giving each record one home; if losing one change is acceptable use last-write-wins on a hybrid clock; otherwise use a CRDT or operational transformation for counters, sets and text, a field-level three-way merge when different fields changed, or keep both and ask a person when the same field matters on both sides](/diagrams/conflict-resolution/choose.svg)

## Last write wins

Attach a timestamp to each write, and on conflict keep the highest. It's simple, it always converges, and Cassandra and DynamoDB global tables use it by default.

It loses data, silently. The losing write was acknowledged to its user and then vanished. And "last" is decided by clocks, so a replica whose clock runs fast wins every conflict, even against writes that really happened later. A hybrid logical clock makes the ordering causally sensible but still discards one side (see [time and clocks](/blogs/distributed-systems/foundations/04-time-clocks-ordering)).

Last write wins is fine where losing a concurrent update doesn't matter: caches, "last seen" times, presence, values that are overwritten wholesale. It's wrong for anything users add to over time.

## Detecting conflicts with version vectors

To do better than last write wins, you first have to know a conflict happened, as opposed to one write simply replacing the other. **Version vectors** do this: each value carries a counter per replica (or per writer). When writing, a client sends back the version it read.

- If the new version includes everything in the stored one, it's a normal update and replaces it.
- If neither version includes the other, the writes were **concurrent**, and both are kept as **siblings**.

![Sequence diagram: a phone and a laptop both read the cart {milk} at version A:1; the laptop writes {milk, eggs}, stored as A:1, L:1; the offline phone later writes {milk, bread} based on A:1, which is concurrent, so the store keeps both as siblings; the next read returns both and the client writes back the merged {milk, eggs, bread} covering both versions](/diagrams/conflict-resolution/siblings.svg)

The next reader gets both siblings, merges them, and writes the result with a version that covers both, which resolves the conflict. Riak and Amazon's original Dynamo worked this way.

Version vectors with one entry per client grow without limit. **Dotted version vectors** (used by Riak) track per-replica counters plus the exact event (the "dot") each value came from, which keeps vectors small and avoids spurious siblings piling up when many clients write.

## Merging in the application

Once you have siblings, or the old and two new versions, you can merge with knowledge of the data.

**Field-level three-way merge.** Compare each side with the common ancestor. Take each field from whichever side changed it, and flag a true conflict only when both sides changed the same field:

```go
// base is the common ancestor; a and b are the concurrent versions.
func Merge(base, a, b map[string]string) (merged map[string]string, conflicts []string) {
    merged = map[string]string{}
    for _, k := range keys(base, a, b) { // keys returns the union of the maps' keys
        switch {
        case a[k] == b[k]:
            merged[k] = a[k]
        case a[k] == base[k]:
            merged[k] = b[k] // only b changed it
        case b[k] == base[k]:
            merged[k] = a[k] // only a changed it
        default:
            merged[k] = a[k]
            conflicts = append(conflicts, k) // both changed it differently
        }
    }
    return merged, conflicts
}
```

```java
// base is the common ancestor; a and b are the concurrent versions.
static Map<String, String> merge(Map<String, String> base, Map<String, String> a,
                                 Map<String, String> b, List<String> conflicts) {
    var merged = new HashMap<String, String>();
    var keys = new HashSet<String>(base.keySet());
    keys.addAll(a.keySet());
    keys.addAll(b.keySet());
    for (String k : keys) {
        String av = a.get(k), bv = b.get(k), base0 = base.get(k);
        if (Objects.equals(av, bv)) merged.put(k, av);
        else if (Objects.equals(av, base0)) merged.put(k, bv);   // only b changed it
        else if (Objects.equals(bv, base0)) merged.put(k, av);   // only a changed it
        else { merged.put(k, av); conflicts.add(k); }            // both changed it differently
    }
    return merged;
}
```

```python
# base is the common ancestor; a and b are the concurrent versions.
def merge(base, a, b):
    merged, conflicts = {}, []
    for k in base.keys() | a.keys() | b.keys():
        av, bv, orig = a.get(k), b.get(k), base.get(k)
        if av == bv:
            merged[k] = av
        elif av == orig:
            merged[k] = bv  # only b changed it
        elif bv == orig:
            merged[k] = av  # only a changed it
        else:
            merged[k] = av
            conflicts.append(k)  # both changed it differently
    return merged, conflicts
```

```javascript
// base is the common ancestor; a and b are the concurrent versions.
function merge(base, a, b) {
  const merged = {};
  const conflicts = [];
  for (const k of new Set([...Object.keys(base), ...Object.keys(a), ...Object.keys(b)])) {
    if (a[k] === b[k]) merged[k] = a[k];
    else if (a[k] === base[k]) merged[k] = b[k]; // only b changed it
    else if (b[k] === base[k]) merged[k] = a[k]; // only a changed it
    else { merged[k] = a[k]; conflicts.push(k); } // both changed it differently
  }
  return { merged, conflicts };
}
```

A phone number changed on one device and an address changed on another merge cleanly. Two different new phone numbers are a real conflict.

**Business rules.** Some conflicts have a domain answer: for stock, take the lower count (overselling is worse than underselling). For permissions, take the more restrictive. For a booking, the earlier confirmed request wins and the other gets a polite apology.

**Ask a person.** When both changes matter, show both and let the user choose, as Git does with merge conflicts and some note apps do with "conflicted copy" files. It's honest, but use it sparingly.

## CRDTs: merges that can't fail

**Conflict-free replicated data types** are data structures whose merge function is commutative, associative and idempotent. Replicas can apply updates in any order, any number of times, and still converge to the same value without coordination. Examples:

- **Counters** that keep one count per replica and sum them (likes, views);
- **Sets** where concurrent add and remove resolve by a fixed rule (observed-remove sets, which let add win);
- **Registers, maps and sequences**, the last of which underlie collaborative text editing (Automerge, Yjs).

The shopping list above, as an observed-remove set, would have merged to `{milk, eggs, bread}` automatically. See [CRDTs](/blogs/distributed-systems/data/34-crdts) for how they work and what they cost.

Collaborative editors such as Google Docs historically use **operational transformation**, which transforms concurrent edits against each other through a central server. CRDTs do the same without needing one.

## Preventing conflicts

The cheapest conflict is one that can't happen:

- **One owner per record.** Route all writes for a user, tenant or document to one home region or one leader. Other replicas only read. This is how most multi-region systems avoid conflicts entirely.
- **Make updates commutative.** Store "add ₹500" and "subtract ₹200" as events rather than overwriting a balance, so their order doesn't matter.
- **Conditional writes.** "Update only if the version is still 17" turns a silent conflict into a retry, where the system supports it (DynamoDB conditional writes, or compare-and-set in etcd).

## Key takeaways

- Conflicts happen whenever several places accept writes without coordinating.
- Last-write-wins converges by discarding data. Use it only where losing a concurrent update is harmless.
- Version vectors detect true concurrency. Keep siblings and merge them on the next read or write.
- Merge at field level against the common ancestor, use business rules, or ask a person.
- CRDTs merge automatically for counters, sets, maps and text.
- Prevent conflicts where you can: a home for each record, commutative updates, conditional writes.

## Questions to think about

1. **Two regions accept different email addresses for one user, and last-write-wins keeps one. What went wrong, and what should happen?** A user-visible change was silently lost. Route the user's writes to one home region, or flag the conflict for the user.
2. **Why do siblings pile up when many clients write the same key?** Per-client vectors and stale contexts. Dotted version vectors, or a CRDT, fix it.
3. **A three-way merge finds both sides changed the shipping address. Now what?** That's a real conflict. Apply a rule (the most recent confirmed by the user), or ask.
4. **Why does last-write-wins with wall clocks favour one data centre?** Its clocks run slightly ahead, so its writes always look newer.
5. **How would you make a stock count safe across two regions?** Give each warehouse's stock one owning region, or store stock changes as commutative increments and decrements with a reservation rule.

---
title: Design a file storage and sync service
summary: >-
  A Dropbox- or Google-Drive-style service: splitting files into chunks
  named by their hash, uploading only what changed, keeping metadata
  separate from file bytes, syncing devices through a change log, and
  handling conflicting edits.
status: published
updated: '2026-12-07'
level: intermediate
---
## The problem

A team's first sync app uploaded a whole file whenever it changed. A designer editing a 2 GB video project re-uploaded 2 GB after every save, over hotel Wi-Fi. Two laptops editing the same spreadsheet offline silently overwrote each other's work when they reconnected, whichever synced last.

File sync looks like "upload files to a server", but the design is about **moving as few bytes as possible** and **never losing an edit**.

## Requirements

### Functional

1. Upload, download, delete and rename files and folders.
2. Changes on one device appear on the user's other devices automatically.
3. File version history; restore an older version.
4. Share files and folders with other users.

### Non-functional

- 100 million users, 10 million daily active; average 5 GB stored per user; files up to 50 GB.
- Upload only changed parts of a file, and resume interrupted uploads.
- **Never lose data**: high durability (eleven nines, as object stores offer) and no silent overwrites.
- Other devices see a change within seconds.

### Out of scope

Real-time collaborative editing inside a document (that's operational transforms or [CRDTs](/learn/distributed-systems/crdts)), and full-text search of file contents.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Total data | 10⁸ users × 5 GB | **500 PB** (before dedup) |
| Changed data per day | 10⁷ DAU × ~100 MB | **~1 PB/day** of uploads at most; far less with chunk dedup |
| Metadata | ~1,000 files per user × 10⁸ × 1 KB | **~100 TB** |
| Sync notifications | 10⁷ DAU × 50 changes / 10⁵ s | **~5,000/s** |

File bytes are enormous and belong in **object storage**. Metadata is much smaller, highly structured, and needs transactions: it belongs in a **database**. Keeping the two apart is the core of the design.

## The key idea: content-addressed chunks

Split every file into **chunks** of about 4 MB and name each chunk by the **SHA-256 hash of its contents**. A file version is then just an ordered list of chunk hashes:

```text
report.pdf, version 7 = [a3f9…, 81c2…, 0d4e…]
report.pdf, version 8 = [a3f9…, 5b77…, 0d4e…]   ← only the middle chunk changed
```

This gives three things at once:

- **Delta sync:** after an edit, the client hashes its chunks and uploads only the ones the server doesn't have: here, one 4 MB chunk instead of the whole file.
- **Deduplication:** identical chunks (the same attachment in a thousand accounts) are stored once.
- **Resumable uploads:** an interrupted upload resumes from the first missing chunk.

Fixed-size chunks shift entirely when bytes are inserted near the start of a file. **Content-defined chunking** (cutting where a rolling hash of the bytes matches a pattern) puts boundaries at the same content, so an insertion changes only the chunks around it.

## API

```text
POST /files/commit   {path, base_version, chunks: [hash...], size}
                     → 200 {version}            all chunks present; new version saved
                     → 409 {missing: [hash...]}   upload these first
                     → 409 {conflict, server_version}  someone else changed the file
PUT  /chunks/{hash}  (bytes)                       → 201   (or skip if it exists)
GET  /chunks/{hash}                                → bytes (usually a signed object-storage URL)
GET  /changes ?cursor=...                          → {changes: [...], cursor}   (long-poll)
```

Clients upload chunks **directly to object storage** using short-lived signed URLs, so file bytes never pass through the app servers.

## Data model

```text
files        file_id, owner_id, path, latest_version, is_deleted
versions     file_id, version, chunk_hashes[], size, created_by_device, created_at
chunks       hash (primary key), size, ref_count, storage_key
changes      user_id (or namespace_id), seq, file_id, version, kind   — the change log
```

## High-level design

```text
                 ┌──metadata──▶ metadata service ──▶ metadata DB (sharded by user/namespace)
client ──▶ API ──┤                    │
   │             └──notify──▶ change log ──▶ notification service ──▶ other devices (long-poll / WebSocket)
   │
   └──chunk bytes (signed URLs)──▶ object storage (S3-like, replicated across zones)
```

**Uploading an edit:**

1. The client chunks the file and hashes each chunk.
2. It calls `commit` with the list. The server replies with the hashes it's missing.
3. The client uploads those chunks straight to object storage.
4. It calls `commit` again; now every chunk exists, so the server writes the new version and appends an entry to the user's **change log**, in one database transaction.
5. The notification service tells the user's other devices that there's something new.

**Syncing another device:** it calls `/changes` with its cursor (the last change seq it has seen), gets the list of changed files, downloads only chunks it doesn't already have locally, and advances its cursor. The same call, long-polled, doubles as the "something changed" signal.

## Deep dives

### Conflicts

Each commit says which version it was based on (`base_version`). If the server's latest version is still that one, the commit succeeds. If another device committed in between, the server refuses with a conflict instead of overwriting. The client then keeps both: it saves its copy as "report (Asha's laptop's conflicted copy).pdf". That's an [optimistic concurrency](/learn/lld/thread-safe-designs) check: a compare-and-set on the version number. No edit is ever silently lost.

### Durability

Object storage replicates every chunk across several data centres (or uses erasure coding), giving very high durability. A commit only references chunks that have been fully uploaded and verified by hash, so a version can never point at a missing or corrupted chunk. Deleted files and old versions are kept for a retention period (say 30 days) to allow restores.

### Garbage collection

Chunks are shared between versions, files and users, so deleting a file can't delete its chunks directly. Keep a **reference count** per chunk (or periodically mark every chunk reachable from live versions), and delete chunks with no references only after the retention period has passed.

### Sharing

A shared folder becomes its own **namespace** with its own change log; each member's devices follow the change logs of their own namespace plus every shared namespace they belong to. Permissions are checked when listing changes and when signing chunk URLs.

### Scaling metadata

Shard the metadata database by namespace (user or shared folder), so a namespace's files, versions and change log are on one shard and a commit is a single-shard transaction. Hot shared folders (a whole company's drive) may need their own shard.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Content-addressed chunks | delta sync, dedup, resumable uploads | chunk bookkeeping and garbage collection |
| Bytes in object storage, metadata in a DB | each stored where it fits | two systems to keep consistent (commit only after chunks exist) |
| Direct upload via signed URLs | app servers never carry file bytes | URL signing and expiry to manage |
| Conflict copies | no lost edits | users occasionally merge by hand |
| Cross-user dedup | storage savings | can reveal that someone else has a file; often limited to within an account for privacy |

## Questions interviewers ask

- **How do you avoid re-uploading a whole file after a small change?** Split it into hashed chunks and upload only chunks the server doesn't have.
- **Why store metadata and file contents separately?** Contents are huge and immutable (object storage); metadata is small, changing and needs transactions (a database).
- **How do other devices learn about changes?** A per-user change log with a cursor, delivered by long-polling or WebSockets.
- **What happens when two devices edit the same file offline?** The second commit fails the version check, and the client saves a conflicted copy.
- **How do you delete data safely when chunks are shared?** Reference counting or mark-and-sweep, after a retention period.
- **Why content-defined chunking?** Inserting bytes shifts only nearby chunk boundaries, so fewer chunks change.

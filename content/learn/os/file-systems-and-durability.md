---
title: File systems and durability
summary: >-
  Inodes, directories and file descriptors, why deleting a file does not
  always free space, and when a write actually survives a crash: the page
  cache, fsync and the write-then-rename pattern.
status: published
updated: '2026-12-11'
level: intermediate
---

# File systems and durability

A disk fills up, so you delete a 40 GB log file. `ls` shows it's gone. `df` still says the disk is 100% full. An hour later the machine falls over.

The file is gone from the directory, but not from the disk. Your app still has it open, and on Linux, data is only freed when nothing points at it any more, neither a name nor an open file descriptor. The app keeps writing to a file nobody can see. `lsof +L1` lists these deleted-but-open files. Restart the app, or truncate the file instead of deleting it (`: > app.log`), and the space comes back.

## Names, inodes and data

![Flowchart: the directory /var/log maps the name app.log to inode 81234; a hard link /tmp/a.log is a second name for the same inode; inode 81234 holds the size, owner, mode, times and link count, and points to 4 KB data blocks. rm removes a name; the data is freed only when no name and no open file descriptor still points at the inode](/diagrams/os-fs/inode.svg)

On Unix file systems (ext4, XFS, btrfs, and APFS on macOS works similarly), a file has three parts:

- The **inode** holds everything about the file except its name: size, owner, permissions, timestamps, and where its data blocks are. `ls -i` shows inode numbers.
- **Data blocks**, usually 4 KB, hold the contents.
- A **directory** is just a file that maps names to inode numbers.

This explains several everyday behaviours:

- `rm` is really `unlink`: it removes one name. The inode keeps a **link count**, and the data is freed only when that count reaches zero *and* no process has the file open.
- A **hard link** (`ln a b`) is a second name for the same inode. A **symbolic link** (`ln -s`) is a small file containing a path, which breaks if the target moves.
- `mv` within one file system is instant, whatever the file size: it only changes directory entries.
- A disk can be "full" while having free space if it runs out of inodes, usually because of millions of tiny files. `df -i` shows it.

## File descriptors

When a process opens a file, the kernel returns a **file descriptor**, a small number that refers to an entry in its open-file table. 0, 1 and 2 are stdin, stdout and stderr. Sockets, pipes and devices are file descriptors too, which is why "everything is a file" on Unix. `ls -l /proc/<pid>/fd` shows what a process has open.

## When is a write on disk?

![Sequence diagram: the app calls write and it returns at once, with the data sitting in the page cache in RAM as dirty pages that would be lost on a power cut; they are flushed to disk a few seconds later; when the app calls fsync, the kernel forces the dirty pages and metadata out, and only when fsync returns does the data survive a crash](/diagrams/os-fs/write.svg)

`write()` returns as soon as the data is in the kernel's **page cache** in RAM. The kernel flushes those dirty pages to disk later, typically within 5 to 30 seconds. That's why writes are fast, and why a power cut or kernel crash can lose data your program thinks it wrote.

To be sure, call `fsync(fd)` (or `fdatasync`). It returns only once the data and the metadata needed to find it are on stable storage. Databases call it at every commit, which is why a commit's latency is often the latency of one fsync. Some details catch even experienced engineers:

- **A new file also needs its directory fsynced**, or after a crash the data may be on disk with no name pointing to it.
- **If fsync fails, don't retry it and carry on.** After the 2018 "fsyncgate" discussion, Linux and Postgres agreed that dirty pages may have been dropped after a failed fsync. The safe response is to treat the data as lost and recover, which is what Postgres now does: it crashes and replays its log.
- **Disks have their own caches.** Enterprise SSDs protect them with capacitors. Cheap consumer drives may acknowledge writes they haven't saved.

## Replacing a file safely

Writing a config or state file in place is risky: crash halfway and you have half a file. The standard pattern makes the update atomic:

1. Write the new contents to a temporary file in the **same directory**.
2. `fsync` the temporary file.
3. `rename` it over the old one. A rename within one file system is atomic: readers see either the old file or the new one, never a mix.
4. `fsync` the directory, so the rename itself survives a crash.

Many languages wrap this (`renameio` in Go, `atomicwrites` in Python). Use them.

## Mistakes that bite

### Deleting logs that are still open

Use log rotation that tells the app to reopen its files (`copytruncate` or a reload signal), or write logs to stdout and let the platform handle them.

### Trusting network file systems like local disks

NFS and cloud file shares have different locking, caching and rename behaviour. SQLite, for one, warns against running on network file systems.

### Treating a container's file system as permanent

Writes inside a container go to its writable layer and vanish with it. Anything you need to keep goes on a volume.

## Questions interviewers ask

- **What is an inode?** The record of a file's metadata and block locations. The file name lives in the directory, not the inode.
- **Why doesn't deleting a file free space sometimes?** A process still has it open. Data is freed only when no name and no descriptor refers to it.
- **Hard link versus symlink?** A hard link is another name for the same inode. A symlink is a file containing a path.
- **Does write() mean the data is on disk?** No. It's in the page cache. Only fsync guarantees it survives a crash.
- **How do you update a file atomically?** Write a temp file in the same directory, fsync it, rename it over the old file, then fsync the directory.
- **What is a file descriptor?** A per-process number referring to an open file, socket or pipe.

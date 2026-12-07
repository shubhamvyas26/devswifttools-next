---
title: Storage
summary: >-
  How systems keep data: RAID levels and what they do and don't protect
  against, volumes, file, block and object storage, NAS and SAN, and
  distributed file systems such as HDFS, with guidance on choosing.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## Five ways to recover, and none worked

On 31 January 2017, an engineer at GitLab was fixing a broken database replica. The fix involved deleting the replica's data directory, and the command was run on the wrong server. In GitLab's words, the engineer was "errantly thinking they were doing so on the secondary. Unfortunately this process was executed on the primary instead", and by the time it was stopped, "around 300 GB of data had already been removed" ([GitLab's postmortem](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/)).

GitLab had several backup methods. The nightly database dump to Amazon S3 turned out not to be running: the backup used `pg_dump` 9.2 against a 9.6 database, and "A difference in major versions results in pg_dump producing an error, terminating the backup procedure". GitLab recovered from a disk snapshot that happened to have been taken about six hours earlier, and lost the changes in between, affecting roughly 5,000 projects, 5,000 comments and 700 new user accounts.

Storage that survives a disk failing is not the same as storage that survives a mistake. Keep that difference in mind through the rest of this lesson.

## What storage is

Storage is how a system keeps data, for a short time or permanently. It's often skipped in system design, but knowing the common kinds helps you pick the right one for each part of a design.

## RAID

RAID, a redundant array of independent disks, combines several disks into one, to make storage faster, survive a disk failing, or both. The idea comes from a 1987 Berkeley paper, *A Case for Redundant Arrays of Inexpensive Disks* ([Patterson, Gibson and Katz](https://www2.eecs.berkeley.edu/Pubs/TechRpts/1987/CSD-87-391.pdf)). Not every level adds redundancy:

- **RAID 0 (striping):** data is split evenly across all the disks. Fast, but losing any disk loses everything.
- **RAID 1 (mirroring):** at least two disks hold exact copies of the same data. If one fails, the other carries on.
- **RAID 5 (striping with parity):** at least three disks; data is striped as in RAID 0, plus parity information spread across the disks, from which a lost disk's contents can be rebuilt.
- **RAID 6 (striping with double parity):** like RAID 5, with two sets of parity, so it survives two disks failing.
- **RAID 10 (striping and mirroring):** data is mirrored in pairs, and striped across the pairs.

| | RAID 0 | RAID 1 | RAID 5 | RAID 6 | RAID 10 |
|---|---|---|---|---|---|
| Method | Striping | Mirroring | Striping with parity | Striping with double parity | Striping and mirroring |
| Minimum disks | 2 | 2 | 3 | 4 | 4 |
| Survives | No failures | All but one disk failing | One disk failing | Two disks failing | One disk in each mirrored pair |
| Usable capacity | 100% | 50% with two disks | (n − 1)/n: 67% with 3 disks, 94% with 16 | (n − 2)/n: 50% with 4 disks, 80% with 10 | 50% |
| Writes | Fast | Every write goes to every copy | Each small write also updates parity | Each small write updates two parities | Every write goes to both disks of a pair |

A correction to a common comparison table, which rates RAID 5 and RAID 6 writes as "high": parity has to be updated on every write, so small writes are slower than on RAID 0 or RAID 10, and RAID 6 is slower again.

**RAID is not a backup.** It protects against a disk failing. A deleted table, a corrupted file or ransomware is copied to every disk in the array at once, exactly as GitLab's deletion would have been. Only backups, kept somewhere else and tested by actually restoring them, protect against that.

## Volumes

A volume is a fixed amount of storage that the operating system treats as one unit. People often use "volume" to mean the disk itself, but one disk can hold several volumes, and one volume can span several disks.

## File storage

File storage keeps data as files in a tree of folders, the way your laptop does. You find a file by its full path. It's the most familiar way to work with files, and several servers can share the same folders over the network.

Examples: [Amazon EFS](https://aws.amazon.com/efs/), [Azure Files](https://azure.microsoft.com/products/storage/files), [Google Cloud Filestore](https://cloud.google.com/filestore).

## Block storage

Block storage splits data into fixed-size blocks, each with its own address, and presents them to a server as a raw disk. The server puts its own file system on top, or a database uses it directly. Because the storage system only deals in blocks, it can place them wherever is most convenient and reassemble them when they're read. It's the fastest option for a single server's data, and it's what databases usually run on.

Example: [Amazon EBS](https://aws.amazon.com/ebs/).

![Three diagrams: block storage presents a raw disk to one server, which formats it with a file system and runs a database on it; file storage is a shared folder tree that several servers mount over the network; object storage is a flat bucket of objects addressed by key over HTTP, reached by apps, browsers and CDNs](/diagrams/prep/storage/kinds.svg)

## Object storage

Object storage keeps data as objects: each is a whole file plus metadata, stored under a key in a flat bucket rather than a folder tree, and read and written over HTTP. The objects are spread across many machines behind the scenes, so it scales to huge amounts of data. You can't edit part of an object in place; you replace the whole thing.

Examples: [Amazon S3](https://aws.amazon.com/s3/), [Azure Blob Storage](https://azure.microsoft.com/products/storage/blobs), [Google Cloud Storage](https://cloud.google.com/storage).

## NAS

A NAS, network-attached storage, is a storage device on a network that serves files to authorised users from one central place: file storage, on your own premises. You can add capacity as you need it, and you keep full control of the hardware and data.

Its counterpart is a **SAN**, a storage area network, which serves block storage to servers over a dedicated network. Both are mostly on-premises equipment; in the cloud, the file and block services above play the same roles.

## HDFS

The Hadoop Distributed File System, HDFS, is a distributed file system built to run on ordinary, low-cost hardware. It's designed to tolerate faults and to read large data sets at high throughput. In its own documentation's words, "HDFS is designed to reliably store very large files across machines in a large cluster. It stores each file as a sequence of blocks. The blocks of a file are replicated for fault tolerance" ([HDFS design](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)). Blocks are 128 MB by default, and data is commonly kept with three copies of each block on different machines.

Analytics jobs run on the machines that hold the blocks, so the data doesn't have to cross the network. Many teams today keep the same kind of data as files in object storage instead, and process it with tools that read from there.

## Choosing in a design

- **User uploads, media, backups, logs:** object storage, behind a [CDN](/learn/system-design/cdn) for anything users download.
- **A database's own data:** block storage.
- **Many servers needing the same folder:** file storage, though it's worth asking whether object storage would do.
- **Analytics over very large data:** files in object storage or a distributed file system, partitioned so jobs read only what they need.
- **Protection from mistakes:** backups and versioning, kept in another account or region, and restored regularly to prove they work.

## Questions interviewers ask

1. **Block, file or object storage for user-uploaded photos?** Object storage: cheap, effectively unlimited, served over HTTP and easy to put behind a CDN.
2. **What does RAID protect against, and what doesn't it?** A disk failing. Not deletion, corruption, ransomware or losing the whole machine; that's what backups are for.
3. **RAID 5 or RAID 10 for a write-heavy database?** RAID 10: RAID 5 has to update parity on every write.
4. **How does HDFS survive a machine failing?** Every block is stored on several machines, so losing one leaves other copies.

## Sources

- GitLab, [Postmortem of database outage of January 31](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/)
- Patterson, Gibson and Katz, [A Case for Redundant Arrays of Inexpensive Disks (RAID)](https://www2.eecs.berkeley.edu/Pubs/TechRpts/1987/CSD-87-391.pdf), 1987
- Apache Hadoop, [HDFS architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)

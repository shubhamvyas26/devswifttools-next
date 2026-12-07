---
title: Storage types
summary: >-
  Block, file and object storage and when each fits, RAID levels and what
  they do and don't protect, network-attached storage, and distributed
  file systems like HDFS, with the choices that come up in designs.
status: published
updated: '2026-12-07'
level: intermediate
---
## RAID is not a backup

A small company kept its accounts database on a server with mirrored disks (RAID 1). When one disk died, they swapped it and lost nothing. They felt safe. Months later, an engineer ran a migration against production by mistake and dropped a table. The mirror copied the deletion to the second disk within milliseconds. RAID protects against a disk failing. It doesn't protect against anything that happens to the data itself: deletion, corruption, ransomware or fire. Only backups, kept somewhere else, do that.

Storage choices in a design come down to what the data is and how it's read.

## Block, file and object

![Three diagrams: block storage presents a raw disk to one server, which formats it with a file system and runs a database on it; file storage is a shared folder tree that several servers mount over the network; object storage is a flat bucket of objects addressed by key over HTTP, reached by apps, browsers and CDNs](/diagrams/system-design/storage-kinds.svg)

| | Block | File | Object |
|---|---|---|---|
| Looks like | A raw disk | Folders and files | A bucket of key → blob, with metadata |
| Accessed by | One server at a time, as a disk | Many servers mounting a share (NFS, SMB) | Anyone, over HTTP |
| Strength | Low latency, small random reads and writes | Shared, familiar paths | Huge scale, cheap, very durable |
| Weakness | Tied to one machine | Hard to scale, locking quirks | No partial updates; higher latency per request |
| Examples | AWS EBS, a local NVMe drive | AWS EFS, Azure Files, a NAS | Amazon S3, Google Cloud Storage, Azure Blob, Cloudflare R2 |
| Use for | Databases, boot volumes | Legacy apps that need a shared folder | Images, video, backups, logs, data lakes |

In system design answers, **object storage is the default for user files and media**: store the bytes in S3 and the metadata (owner, name, size, key) in your database. Let clients upload and download directly with short-lived signed URLs, so the bytes never pass through your app servers. Object stores replicate across zones and are designed for eleven nines of durability.

## RAID

RAID combines several disks in one machine to get speed, redundancy, or both.

| Level | How | Survives | Usable space |
|---|---|---|---|
| RAID 0 | Stripes data across disks | Nothing; one disk lost loses everything | 100% |
| RAID 1 | Mirrors each disk | One disk per mirror | 50% |
| RAID 5 | Stripes with one parity block | One disk | (n−1)/n |
| RAID 6 | Stripes with two parity blocks | Two disks | (n−2)/n |
| RAID 10 | Mirrors, then stripes across mirrors | One disk per mirror pair | 50% |

Databases usually use RAID 10 for its write speed. RAID 5 on large disks is risky: rebuilding a failed 20 TB disk takes a day, and a second failure in that time loses the array. In the cloud you rarely configure RAID yourself; block volumes are already replicated by the provider.

## NAS and SAN

A **NAS** (network-attached storage) is a box of disks that serves files to the network: file storage, on your premises. A **SAN** (storage area network) serves block storage over a dedicated network to servers. Both are mostly on-premises equipment; cloud equivalents are file and block services.

## Distributed file systems

When data is too big for one machine and you process it in bulk, a distributed file system splits files into large **blocks** (128 MB in HDFS), stores three copies of each block on different machines, and keeps a directory of where each block lives. Analytics jobs run on the machines that hold the blocks, so the data doesn't cross the network. HDFS powered the Hadoop era; today most teams store the same data as files in object storage and process it with Spark or a warehouse.

## Choosing in a design

- User uploads, media, backups, logs: **object storage** behind a [CDN](/learn/system-design/cdn).
- A database's own data: **block storage**, the faster the better.
- Many servers needing the same folder: **file storage**, but ask whether object storage would do.
- Analytics over terabytes: files in **object storage**, partitioned by date.
- Protection from mistakes: **backups and versioning** in another account or region, tested by restoring them.

## Questions interviewers ask

1. **Where do you store user-uploaded photos?** In object storage, with metadata in the database and uploads through signed URLs.
2. **Block versus object storage?** Block is a raw disk for one server with fast random access; object storage is a flat HTTP-addressed store that scales almost without limit.
3. **Is RAID a backup?** No. It survives disk failure, but deletions and corruption are copied to every disk instantly.
4. **RAID 5 or RAID 10 for a database?** RAID 10: faster writes and quicker, safer rebuilds.
5. **Why does HDFS store each block three times?** So any two machines holding a block can fail without losing data, and jobs can read from whichever copy is closest.

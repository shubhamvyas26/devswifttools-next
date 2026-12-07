---
title: Disaster recovery
summary: >-
  Planning for losing a whole data centre or region, or your data: RTO and
  RPO, the four strategies from backup and restore to multi-site active,
  what each costs, and why untested backups don't count.
status: published
updated: '2026-12-07'
level: intermediate
---
## The backups that didn't restore

In 2017, an engineer at a well-known code-hosting company accidentally deleted a production database directory during an incident. The team turned to their backups and discovered, one by one, that the regular database dumps had been silently failing, a disk snapshot process wasn't enabled, and replication had been broken by the incident itself. They recovered from a six-hour-old copy made by chance for testing, and lost six hours of data for every user. They livestreamed the recovery, which is why everyone learned from it. Every backup they thought they had existed only on paper.

**Disaster recovery** (DR) is how you get a service and its data back after something big: a region outage, a fire, ransomware, a bad deletion or a corrupting bug.

## Two numbers

![Timeline: the last good recovery point happens, then the disaster strikes, then service is restored; the gap from the recovery point to the disaster is the RPO, the data you can lose, and the gap from the disaster to restoration is the RTO, the downtime you can accept](/diagrams/system-design/rto-rpo.svg)

- **RPO (recovery point objective):** how much data you can afford to lose, measured in time. RPO of 1 hour means backups or replication at least hourly.
- **RTO (recovery time objective):** how long you can afford to be down. RTO of 4 hours means the whole recovery, including people noticing and deciding, finishes within 4 hours.

Both come from the business: what does an hour of downtime, or an hour of lost orders, cost? A payment ledger may need an RPO of zero; an internal wiki can lose a day.

## Four strategies

| Strategy | What's in the second site | RTO | RPO | Cost |
|---|---|---|---|---|
| Backup and restore | Backups only | Hours to a day | Hours | Lowest |
| Pilot light | Data replicated; minimal core running, servers off | Tens of minutes to hours | Minutes | Low |
| Warm standby | A scaled-down full copy running | Minutes | Seconds to minutes | Medium |
| Multi-site active-active | Full copies, all serving traffic | Near zero | Near zero | Highest, and complex |

The traditional terms map onto these: a **cold site** has space and power but little else, a **warm site** has equipment and data that's somewhat current, and a **hot site** is a live copy ready to take over.

Multi-region active-active also needs answers for writes in two places at once; see [CAP and PACELC](/learn/system-design/cap-and-pacelc) and the [multi-region deep dive](/learn/distributed-systems/multi-region-architecture).

## Backups that actually work

- **Follow 3-2-1:** three copies, on two kinds of storage, one off-site, and today, one copy **immutable** (object lock) or in a separate account, so ransomware or a compromised admin can't delete it.
- **Replication is not a backup.** It copies deletions and corruption instantly. You need point-in-time copies too.
- **Use point-in-time recovery** for databases: base backups plus the write-ahead log let you restore to the second before a bad statement dropped a table.
- **Test restores on a schedule**, automatically, and measure how long they take. That measurement is your real RTO.
- **Alert when a backup job fails or doesn't run.** Silence must not look like success.

## Plan for the people too

- A written runbook: who declares a disaster, who does what, in which order.
- Infrastructure as code, so the second site can be built or scaled from scripts, not memory.
- DNS and traffic switching that's been exercised; see [DNS](/learn/system-design/dns).
- Regular game days that actually fail over, because a failover that's never been tried will not work the first time.

## Questions interviewers ask

1. **What are RTO and RPO?** RTO is the acceptable downtime; RPO is the acceptable data loss, measured in time.
2. **Your RPO is zero. What do you need?** Synchronous replication to another site before acknowledging writes.
3. **Is a read replica in another region a backup?** No; it copies deletions and corruption, so you still need point-in-time backups.
4. **Pilot light versus warm standby?** Pilot light keeps data replicated and core pieces ready but mostly off; warm standby runs a smaller full copy that can scale up quickly.
5. **How do you know your backups work?** Restore them regularly, automatically, and time the restore.

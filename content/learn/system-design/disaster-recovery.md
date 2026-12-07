---
title: Disaster recovery
summary: >-
  Planning for losing a whole data centre or region, or your data: RTO and
  RPO, the four strategies from backup and restore to multi-site active,
  what each costs, and why untested backups don't count.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## What do you mean by a disaster?

AWS's guide to disaster recovery starts by asking what you're recovering from. If losing one data centre is the disaster you plan for, and your system already runs across several, "you may only require a backup and restore approach to disaster recovery. If your definition of a disaster goes beyond the disruption or loss of a physical data center to that of a Region or if you are subject to regulatory requirements that require it, then you should consider Pilot Light, Warm Standby, or Multi-Site Active/Active" ([AWS, *Disaster Recovery of Workloads on AWS*](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html)).

Disaster recovery (DR) is how you get your systems working again after an event such as a natural disaster, a cyber attack or a major business disruption. It relies on copies of data, and the means to process it, in a separate location the disaster didn't reach. When servers go down, the business recovers its data and restores service from that second location. DR rarely comes up in system design interviews, but it's worth understanding, and the right amount of it depends on how you answer AWS's question.

## Why it matters

Good disaster recovery:

- keeps interruptions and downtime short;
- limits the damage, including lost data;
- restores service quickly and predictably;
- keeps customers, who stay with services they can rely on.

How bad can it get? In 2017 GitLab accidentally deleted a production database and found that several of its backup methods hadn't been working; the [storage lesson](/learn/system-design/storage) tells that story.

## Two numbers

![Timeline: the last good recovery point happens, then the disaster strikes, then service is restored; the gap from the recovery point to the disaster is the RPO, the data you can lose, and the gap from the disaster to restoration is the RTO, the downtime you can accept](/diagrams/prep/disaster-recovery/rto-rpo.svg)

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

### Cold and hot sites

Older DR plans describe the same range in terms of sites. A **cold site** is a second location with basic infrastructure ready, where systems are set up only after a disaster: cheap, and slow to recover, like backup and restore or pilot light. A **hot site** keeps up-to-date copies of data and running systems at all times: more expensive and slower to set up, but it cuts downtime dramatically, like warm standby or active/active.

## Questions interviewers ask

1. **What are RTO and RPO?** RTO is the acceptable downtime; RPO is the acceptable data loss, measured in time.
2. **Your RPO is zero. What do you need?** Synchronous replication to another site before acknowledging writes.
3. **Is a read replica in another region a backup?** No; it copies deletions and corruption, so you still need point-in-time backups.
4. **Pilot light versus warm standby?** Pilot light keeps data replicated and core pieces ready but mostly off; warm standby runs a smaller full copy that can scale up quickly.
5. **How do you know your backups work?** Restore them regularly, automatically, and time the restore.

## Sources

- AWS, [Disaster Recovery of Workloads on AWS: disaster recovery options in the cloud](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html)
- GitLab, [Postmortem of database outage of January 31](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/)

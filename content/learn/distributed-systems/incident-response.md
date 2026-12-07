---
title: Incident response
summary: >-
  What to do when production breaks: detecting and declaring an incident,
  severity levels, the incident commander and other roles, mitigating
  before diagnosing, communicating with users, and blameless postmortems
  that actually prevent the next one.
status: published
updated: '2026-12-07'
level: beginner
---
## Everyone debugging, nobody leading

At 19:40 on a sale day, checkout errors jumped to 30%. Within ten minutes, fourteen engineers had joined the call. Three of them were changing things at once: one restarted the payment service, one rolled back a config change, one scaled up the database. Nobody knew which action helped. Support had no idea what to tell customers, and the status page still said "All systems operational". The fix, rolling back that afternoon's deploy, was suggested at 19:55 and done at 20:35, because nobody was sure who was allowed to make the call.

An incident is mostly a coordination problem. The technical fix is often simple; getting a group of stressed people to find it, agree on it and apply it safely is not. Incident response is the practised process that makes that happen.

## Detect and declare

Incidents start with an alert, a customer report or an engineer noticing something. The most common delay is **not declaring**: people investigate quietly for half an hour, hoping it's nothing. Make declaring cheap and normal. Anyone can declare; declaring something that turns out minor is fine; you can always downgrade.

Good detection comes from symptom-based alerts on what users feel; see [metrics, SLOs and alerting](/learn/distributed-systems/metrics-monitoring).

## Severity levels

| Severity | Meaning | Example | Response |
|---|---|---|---|
| SEV1 | critical: many users can't use a core function, data loss or a security breach | checkout down; customer data exposed | page immediately, all hands, executive and public updates |
| SEV2 | major: a core function is badly degraded or a significant group is affected | payments failing for one card network | page the owning team, regular updates |
| SEV3 | minor: limited impact, a workaround exists | slow search in one region | business hours |

Define severity by **impact on users and the business**, not by how interesting the cause is.

## Roles

For anything above a minor incident, assign roles explicitly. One person may hold several in a small team, but each must be clear.

- **Incident commander (IC)**: runs the response, not the debugging. Keeps the timeline, assigns tasks, decides when to act, and makes sure only one change happens at a time. The IC's question is "what are we doing next, and who is doing it?"
- **Operations or technical lead**: leads the investigation and applies fixes, with the people they need.
- **Communications lead**: updates the status page, support teams and stakeholders on a schedule, so engineers aren't interrupted.
- **Scribe**: records actions, decisions and times in the incident channel, which becomes the postmortem's timeline.

This structure comes from the Incident Command System used by emergency services, adapted by Google, PagerDuty and others. Its value is that everyone knows who decides.

![Flowchart: the incident commander decides what happens next and allows one change at a time; the operations lead investigates and mitigates by rolling back, turning off a flag, failing over or shedding load; the communications lead updates the status page, support and stakeholders; the scribe records actions, decisions and times, which become the postmortem timeline](/diagrams/incidents/roles.svg)

## Mitigate first, diagnose later

The first goal is to **stop the user impact**, not to find the root cause. The fastest mitigations are usually:

- **Roll back** the most recent deploy or config change; see [deployment strategies](/learn/distributed-systems/deployment-strategies).
- **Turn off** a feature with its flag; see [configuration and feature flags](/learn/distributed-systems/configuration-management).
- **Fail over** to another region or replica.
- **Shed load**: rate limit, disable expensive non-essential features, scale out.
- **Drain** a bad instance, zone or cell.

"Something changed shortly before this started" is the strongest clue in most incidents. Check recent deploys, config changes, flag flips and dependency changes first. If a rollback is cheap and safe, do it even before you're sure it's the cause.

Change **one thing at a time**, announce it in the channel before doing it, and watch the effect, so you know what helped.

## Communicating

- Open a dedicated channel and a call; post every action and finding in the channel.
- Update the **status page** early, even with little information: "We're investigating failed checkouts. Next update in 30 minutes." Silence is worse than "we don't know yet."
- Give updates on a fixed schedule: current impact, what's being done, when the next update is.
- Write for the reader: users need impact and workarounds; executives need impact, risk and the estimate; engineers need details.

## Closing the incident

An incident is resolved when user impact has stopped and is unlikely to come back right away. Keep monitoring, capture the timeline while it's fresh, and schedule the postmortem within a few days.

## Blameless postmortems

A **postmortem** (or incident review) asks how the system, including its tools, processes and the information people had, allowed the failure, and what will make it less likely or less harmful next time. **Blameless** means focusing on systems, not individuals: an engineer who ran a command that caused an outage did what seemed reasonable with what they knew, and the question is why the system made that action easy and dangerous. Blame makes people hide information, which makes the next incident worse.

A useful postmortem contains:

```text
Summary          what happened, user impact, duration
Timeline         detection, declaration, key actions and findings, mitigation, resolution (UTC)
Contributing     the chain of causes and conditions; usually several, not one "root cause"
factors
What went well   detection, tools, decisions worth keeping
What was hard    confusion, missing dashboards, slow steps
Action items     specific, owned, dated; prioritised: prevent, detect sooner, mitigate faster
```

Track action items like any other work, and review them. A postmortem whose actions never ship is a story, not an improvement. Look across postmortems for patterns: the same missing alert, the same risky deploy step.

## Getting better before the next one

- **On-call** that's sustainable: a rotation with handovers, a secondary, and pages limited to things that need a human now.
- **Runbooks** linked from every alert: what it means, how to check, how to mitigate.
- **Game days** to practise both systems and roles; see [chaos engineering](/learn/distributed-systems/chaos-engineering).
- **Measure** time to detect, time to mitigate and how often incidents repeat.

## Key takeaways

- Declare early; incidents are coordination problems first.
- Assign an incident commander and clear roles; one change at a time.
- Mitigate before diagnosing: roll back, turn off flags, fail over, shed load.
- Communicate early and on a schedule, including the status page.
- Run blameless postmortems with owned, tracked action items.

## Questions interviewers ask

- **What does an incident commander do?** Coordinates the response, assigns work and makes decisions; they don't debug.
- **Why mitigate before finding the root cause?** User impact matters more than understanding; a rollback can stop the harm in minutes.
- **What is the first thing you check?** What changed recently: deploys, config, feature flags and dependencies.
- **What makes a postmortem blameless?** It looks for system and process causes and assumes people acted reasonably with what they knew.
- **What makes a good action item?** Specific, owned, dated, and aimed at preventing, detecting or mitigating the failure.
- **How do you decide severity?** By user and business impact, defined in advance.

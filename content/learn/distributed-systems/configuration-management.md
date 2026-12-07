---
title: Configuration and feature flags
summary: >-
  Change behaviour without a redeploy, safely: what belongs in config,
  static versus dynamic config, validation and last-known-good, staged
  config rollouts, secrets, and feature flags with sticky percentage
  rollouts, with a runnable flag evaluator in four languages.
status: published
updated: '2026-12-07'
level: intermediate
---
## A one-character outage

An engineer lowered a cache timeout from `300` to `30` seconds in a shared config file and pushed it. The value was meant to be `30s`; the new loader read the bare number as milliseconds. Within a minute, every service that read the file was hammering the database with cache misses, and the change had reached every region at once, because config changes skipped the staged rollout that code deploys went through.

Many large outages come from config changes, not code. Config changes behaviour just as code does, so it needs the same care: validation, review, gradual rollout and fast rollback.

## What belongs in config

| Kind | Examples | Where |
|---|---|---|
| Environment settings | database host, queue names, region | environment variables or a config file per environment, set at deploy |
| Tuning knobs | timeouts, pool sizes, cache TTLs, rate limits | a config service, changeable at run time |
| Feature flags | turn a feature on for 5% of users | a flag service, changed many times a day |
| Secrets | passwords, API keys, signing keys | a secret manager, never in config files or Git |

The [twelve-factor app](https://12factor.net/config) advice still holds for the first row: keep per-environment settings out of the code, in the environment, so the same build runs everywhere.

## Static or dynamic

**Static** config is read at start-up; changing it means a restart or redeploy, which goes through your normal rollout and is easy to reason about. **Dynamic** config is pushed to running processes by a config service (etcd, Consul, AWS AppConfig, a feature-flag service) and applies within seconds. Dynamic config is powerful for incident response (lower a limit, turn off a feature) and dangerous for the same reason: a bad value reaches everything quickly.

## Making config changes safe

- **Validate before accepting**: types, units and ranges in a schema. `timeout: 30` should be rejected for lacking a unit, and `pool_size: 0` for being out of range. Validate both when the change is made and in each service when it loads.
- **Keep last-known-good**: if a new config fails validation or the service can't fetch it, keep running on the previous one instead of crashing.
- **Version and review**: store config in Git or a versioned service, change it through review, and record who changed what. Rolling back should be one action.
- **Roll out gradually**: one canary instance or region first, watch metrics, then widen, just like code; see [deployment strategies](/learn/distributed-systems/deployment-strategies).
- **Make defaults safe**: a missing value should fall back to something harmless.

![Flowchart: a config change is edited in Git and reviewed, validated for types, units and ranges and rejected if invalid, stored in a versioned config service, pushed to one canary instance or region, and widened to all instances if metrics stay healthy or rolled back in one action if not; a service that cannot fetch or validate the new config keeps running on its last-known-good copy](/diagrams/configuration/safe-change.svg)

## Secrets

Secrets go in a **secret manager** (HashiCorp Vault, AWS Secrets Manager, GCP Secret Manager, Kubernetes Secrets backed by a cloud KMS), are fetched at start-up or mounted as files, and never appear in logs, Git or container images. Prefer short-lived credentials issued per service (Vault's dynamic database credentials, cloud workload identity) over long-lived shared passwords, and rotate the rest automatically. See [security](/learn/distributed-systems/security).

## Feature flags

A **feature flag** lets code for a new feature ship turned off, then be turned on separately: for employees, then 1% of users, then everyone, and off again in seconds if it misbehaves. It separates **deploying** code from **releasing** a feature.

Percentage rollouts must be **sticky**: the same user should get the same answer on every request and every server, or they'll see the feature flicker on and off. The standard trick is to hash the flag name and user ID into a number from 0 to 99 and compare it with the rollout percentage. Raising the percentage from 10 to 20 keeps the first 10% enabled and adds new users, because each user's number doesn't change. Including the flag name in the hash means different flags pick different users, so the same unlucky 10% aren't in every experiment.

## A flag evaluator

The evaluator checks, in order: is the flag killed (off for everyone)? Is the user explicitly allowed (employees, beta testers)? Otherwise, is the user's hash bucket below the rollout percentage? The tests check targeting, that roughly the right share is enabled, that raising the percentage never turns anyone off, and that the kill switch wins.


```go
package main

import (
	"fmt"
	"hash/fnv"
	"slices"
)

type Flag struct {
	Name    string
	Percent int      // 0–100 of all other users
	Allow   []string // always on for these users
	Killed  bool     // off for everyone, whatever else is set
}

// bucket maps flag and user to a stable number from 0 to 99.
func bucket(flag, user string) int {
	h := fnv.New32a()
	h.Write([]byte(flag + ":" + user))
	return int(h.Sum32() % 100)
}

func (f Flag) Enabled(user string) bool {
	switch {
	case f.Killed:
		return false
	case slices.Contains(f.Allow, user):
		return true
	default:
		return bucket(f.Name, user) < f.Percent
	}
}

// --- tests ---
func main() {
	f := Flag{Name: "new-checkout", Percent: 10, Allow: []string{"staff-1"}}
	if !f.Enabled("staff-1") {
		panic("allowed users always get it")
	}
	at10 := map[string]bool{}
	for i := range 10_000 {
		u := fmt.Sprint("user-", i)
		if f.Enabled(u) {
			at10[u] = true
		}
	}
	if len(at10) < 900 || len(at10) > 1100 {
		panic(fmt.Sprint("about 10% enabled: ", len(at10)))
	}

	f.Percent = 20
	for u := range at10 {
		if !f.Enabled(u) {
			panic("raising the percentage never turns anyone off")
		}
	}
	other := Flag{Name: "dark-mode", Percent: 10}
	overlap := 0
	for u := range at10 {
		if other.Enabled(u) {
			overlap++
		}
	}
	if overlap > 200 {
		panic(fmt.Sprint("different flags pick different users: ", overlap))
	}

	f.Killed = true
	if f.Enabled("staff-1") {
		panic("the kill switch wins")
	}
	fmt.Println("ok")
}
```

```java
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

record Flag(String name, int percent, Set<String> allow, boolean killed) {
    /** Maps flag and user to a stable number from 0 to 99 (FNV-1a). */
    static int bucket(String flag, String user) {
        int h = 0x811c9dc5;
        for (byte b : (flag + ":" + user).getBytes(StandardCharsets.UTF_8)) {
            h ^= b & 0xff;
            h *= 0x01000193;
        }
        return (int) (Integer.toUnsignedLong(h) % 100);
    }

    boolean enabled(String user) {
        if (killed) return false;
        if (allow.contains(user)) return true;
        return bucket(name, user) < percent;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        Flag f = new Flag("new-checkout", 10, Set.of("staff-1"), false);
        if (!f.enabled("staff-1")) throw new RuntimeException("allowed users always get it");
        Set<String> at10 = new HashSet<>();
        for (int i = 0; i < 10_000; i++) if (f.enabled("user-" + i)) at10.add("user-" + i);
        if (at10.size() < 900 || at10.size() > 1100) throw new RuntimeException("about 10%: " + at10.size());

        Flag at20 = new Flag("new-checkout", 20, Set.of("staff-1"), false);
        for (String u : at10) if (!at20.enabled(u)) throw new RuntimeException("never turns anyone off");
        Flag other = new Flag("dark-mode", 10, Set.of(), false);
        long overlap = at10.stream().filter(other::enabled).count();
        if (overlap > 200) throw new RuntimeException("different flags pick different users: " + overlap);

        if (new Flag("new-checkout", 20, Set.of("staff-1"), true).enabled("staff-1")) throw new RuntimeException("kill switch");
        System.out.println("ok");
    }
}
```

```python
from dataclasses import dataclass, field


def bucket(flag, user):
    """Maps flag and user to a stable number from 0 to 99 (FNV-1a)."""
    h = 0x811C9DC5
    for b in f"{flag}:{user}".encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h % 100


@dataclass
class Flag:
    name: str
    percent: int = 0                            # 0–100 of all other users
    allow: set = field(default_factory=set)     # always on for these users
    killed: bool = False                        # off for everyone

    def enabled(self, user):
        if self.killed:
            return False
        if user in self.allow:
            return True
        return bucket(self.name, user) < self.percent

# --- tests ---
f = Flag("new-checkout", 10, {"staff-1"})
assert f.enabled("staff-1")
at10 = {f"user-{i}" for i in range(10_000) if f.enabled(f"user-{i}")}
assert 900 <= len(at10) <= 1100, len(at10)
f.percent = 20
assert all(f.enabled(u) for u in at10), "raising the percentage never turns anyone off"
other = Flag("dark-mode", 10)
assert sum(other.enabled(u) for u in at10) <= 200, "different flags pick different users"
f.killed = True
assert not f.enabled("staff-1"), "the kill switch wins"
print("ok")
```

```javascript
// Maps flag and user to a stable number from 0 to 99 (FNV-1a).
function bucket(flag, user) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(`${flag}:${user}`)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h % 100;
}

class Flag {
  constructor({ name, percent = 0, allow = [], killed = false }) {
    Object.assign(this, { name, percent, allow: new Set(allow), killed });
  }
  enabled(user) {
    if (this.killed) return false;
    if (this.allow.has(user)) return true;
    return bucket(this.name, user) < this.percent;
  }
}

// --- tests ---
const f = new Flag({ name: 'new-checkout', percent: 10, allow: ['staff-1'] });
if (!f.enabled('staff-1')) throw new Error('allowed users always get it');
const users = Array.from({ length: 10_000 }, (_, i) => `user-${i}`);
const at10 = users.filter((u) => f.enabled(u));
if (at10.length < 900 || at10.length > 1100) throw new Error(`about 10%: ${at10.length}`);
f.percent = 20;
if (!at10.every((u) => f.enabled(u))) throw new Error('raising the percentage never turns anyone off');
const other = new Flag({ name: 'dark-mode', percent: 10 });
if (at10.filter((u) => other.enabled(u)).length > 200) throw new Error('different flags pick different users');
f.killed = true;
if (f.enabled('staff-1')) throw new Error('the kill switch wins');
console.log('ok');
```

Flag services (LaunchDarkly, Unleash, Flagsmith, and the vendor-neutral OpenFeature API in front of them) evaluate flags inside the application from a locally cached rule set, so checking a flag costs microseconds and keeps working if the flag service is down.

## Flag hygiene

Every flag is a branch in the code, and every combination of flags is a state that might be untested. Give each release flag an owner and an expiry date, remove it once the feature is fully rolled out, and keep long-lived **operational** flags (kill switches for expensive features, load-shedding switches) clearly separate from temporary release flags.

## Key takeaways

- Config changes cause outages as often as code; validate, review, version and roll them out gradually.
- Keep the last-known-good config when a new one fails, and make defaults safe.
- Secrets belong in a secret manager, short-lived where possible.
- Feature flags separate deploying from releasing; percentage rollouts must hash users so they're sticky.
- Remove release flags when done.

## Questions interviewers ask

- **Why are config changes risky?** They change behaviour like code but often skip review and staged rollout, and dynamic config reaches everything fast.
- **What should a service do if new config is invalid?** Reject it and keep running on the last-known-good config.
- **How do you roll a feature out to 10% of users consistently?** Hash the user ID with the flag name into a bucket from 0 to 99 and enable buckets below 10.
- **Why include the flag name in the hash?** So different flags select different users, not the same 10% every time.
- **Where should secrets live?** In a secret manager, fetched at run time, ideally short-lived and rotated automatically.
- **What's the cost of feature flags?** Extra code paths and combinations to test; remove them once a rollout is complete.

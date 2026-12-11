---
title: Secrets and software supply chain security
summary: >-
  Keeping credentials out of code and logs, short-lived identity-based
  access, and defending the path from dependencies to production: lock
  files, pinned CI actions, signing, provenance and SBOMs.
status: published
updated: '2026-12-11'
level: intermediate
---

# Secrets and software supply chain security

In March 2025 a popular GitHub Action, `tj-actions/changed-files`, used by more than 20,000 repositories, was compromised. Its version tags were repointed to malicious code that printed CI secrets into public build logs. Teams that had pinned the action to a full commit SHA were unaffected. Teams that referenced `@v45` ran the attacker's code with their deploy keys.

Your application includes hundreds of packages and build steps written by strangers, and the credentials that let them deploy. Attackers have noticed: compromising one popular dependency or build tool reaches thousands of companies at once. The defences are mostly hygiene, applied consistently.

## Secrets

- **Never commit secrets.** Use a secrets manager (AWS Secrets Manager, GCP Secret Manager, HashiCorp Vault, Doppler, 1Password, Infisical) or your platform's encrypted variables. Keep `.env` files out of Git.
- **Scan for leaks**: enable GitHub push protection and secret scanning, and run gitleaks or trufflehog in CI. If a secret is committed, **rotate it**: rewriting Git history doesn't help once it was pushed.
- **Keep secrets out of logs, error messages and URLs.** Redact known fields in your logger.
- **Least privilege and expiry**: a separate credential per service and environment, with only the permissions it needs.

## Short-lived credentials beat stored secrets

![Flowchart: a CI job or pod has an identity but no stored key; an OIDC token exchange proves who it is; the cloud issues scoped credentials that expire in 1 hour; the job deploys or calls the API](/diagrams/sec-supply/secrets.svg)

The best secret is one that doesn't exist. **Workload identity federation** lets a GitHub Actions job, a Kubernetes pod or a cloud function prove its identity with a signed OIDC token and receive short-lived cloud credentials scoped to exactly that job. Nothing long-lived is stored, so there's nothing to leak or rotate. GitHub Actions, GitLab CI, AWS, GCP and Azure all support it. Package registries do too: **npm and PyPI trusted publishing** let CI publish packages without a stored token.

## Every link can be attacked

![Flowchart: source code, protected by branches and reviews, and dependencies, threatened by typosquats and hijacked maintainers, both feed the CI build, threatened by compromised actions and leaked tokens; the build produces an artifact that is signed, with provenance and an SBOM, which goes to production](/diagrams/sec-supply/chain.svg)

Real attacks on each link: typosquatted package names, hijacked maintainer accounts publishing malicious versions (npm's self-spreading Shai-Hulud worm in 2025), a years-long social-engineering campaign that planted a backdoor in **xz utils** in 2024, and compromised CI actions like the one above. Defences:

**Dependencies**
- Commit **lock files** and install with `npm ci`, `pip install --require-hashes` or equivalent, so builds use exactly the reviewed versions.
- Review new dependencies: maintenance, popularity, install scripts. Fewer dependencies is a security feature.
- Automate updates (Dependabot, Renovate) with a short delay before adopting brand-new releases, and scan with `npm audit`, `pip-audit`, OSV-Scanner or Snyk.
- Disable or restrict install scripts where your package manager allows it.

**Build**
- Pin third-party CI actions to a **full commit SHA**, and give workflows minimal `permissions`.
- Don't expose secrets to builds of pull requests from forks.
- Build in clean, ephemeral runners.

**Artifacts**
- **Sign** images and releases (Sigstore's cosign), generate **provenance** (SLSA, GitHub artifact attestations) recording how and where they were built, and verify both before deploying.
- Produce an **SBOM** (CycloneDX or SPDX) listing what's inside each artifact, so when the next xz-style issue appears you can find affected services in minutes.

## Questions interviewers ask

- **What do you do if a secret is committed to Git?** Rotate it immediately, then clean up. Assume it was copied.
- **What is workload identity federation?** Exchanging a workload's signed identity token for short-lived cloud credentials, so no static keys are stored.
- **Why pin CI actions to a commit SHA?** Tags can be moved to malicious code. A SHA can't.
- **What is an SBOM for?** An inventory of components in an artifact, to find exposure to new vulnerabilities quickly.
- **What does artifact signing and provenance give you?** Proof of who built an artifact and how, checked before deploy.
- **How do lock files help security?** Builds install exactly the reviewed versions, not whatever was published last.

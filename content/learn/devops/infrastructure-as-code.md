---
title: Infrastructure as code
summary: >-
  Defining cloud infrastructure in reviewed code with Terraform, OpenTofu
  and Pulumi: plan and apply, state and locking, modules and environments,
  drift, and keeping changes safe.
status: published
updated: '2026-12-11'
level: intermediate
---

# Infrastructure as code

A production database was created by hand in the cloud console three years ago. The engineer who set it up has left. When the team needs an identical environment for a new region, nobody knows the exact settings: the backup window, the parameter group, which security groups allow access. Recreating it takes two weeks of comparing screens, and they still miss an encryption setting.

**Infrastructure as code** (IaC) describes servers, networks, databases, DNS and permissions in files that live in Git. Changes are reviewed like code, environments can be recreated exactly, and the history of every change is in the log.

## The tools

- **Terraform** (HashiCorp, now part of IBM) and **OpenTofu**, its open-source fork under the Linux Foundation, created after Terraform's 2023 licence change. Both use the declarative HCL language and thousands of providers for clouds and SaaS. They're largely compatible.
- **Pulumi**: the same model in general-purpose languages (TypeScript, Python, Go, C#).
- **AWS CDK** and **CloudFormation**, **Azure Bicep**: cloud-specific options.
- **Crossplane**: manages cloud resources as Kubernetes objects.

Config management tools such as Ansible configure software on existing machines. With containers and managed services, most teams need them much less than before.

```hcl
resource "aws_s3_bucket" "logs" {
  bucket = "acme-logs-prod"
}

resource "aws_s3_bucket_versioning" "logs" {
  bucket = aws_s3_bucket.logs.id
  versioning_configuration { status = "Enabled" }
}
```

## Plan, review, apply

![Flowchart: change the .tf files in a pull request; plan shows "+1 to add, ~1 to change, -0 to destroy"; review the plan, watching for destroy and replace; apply from CI with locked remote state](/diagrams/ops-iac/plan.svg)

The core loop is declarative: you describe what should exist, and the tool computes the changes.

- **`plan`** shows exactly what will be created, changed or destroyed. Run it in CI on every pull request and post the output for review.
- **Read the plan carefully**: "must be replaced" on a database means delete and recreate. Use `prevent_destroy` lifecycle rules on critical resources.
- **`apply`** from CI after merge, not from laptops, with the same plan that was reviewed. Tools such as Atlantis, Spacelift, env0 and HCP Terraform run this workflow.

## State maps code to real resources

![Flowchart: code such as resource "aws_s3_bucket" "logs" maps through a state file, which is remote, locked and encrypted, to the cloud resource bucket acme-logs-prod; drift happens when someone edits it in the console](/diagrams/ops-iac/state.svg)

Terraform and OpenTofu keep a **state** file recording which real resource each block manages. Treat it carefully:

- Store it **remotely** (an S3 bucket, GCS, or a managed backend) with **locking**, so two applies can't run at once.
- It can contain secrets, so encrypt it and restrict access. OpenTofu supports client-side state encryption.
- Split state by environment and component (network, data, apps), so a change has a small blast radius and plans stay fast.
- **Drift** is when reality differs from code, usually from console edits. Run scheduled plans to detect it, and make the console read-only for production.
- Bring existing resources under management with `import` blocks, and rename or move resources with `moved` blocks rather than destroying and recreating them.

## Modules and environments

**Modules** package reusable patterns ("a service with its database, queue and alarms"). Keep them small and versioned. Use the same modules for every environment with different inputs, so staging really resembles production. Add policy checks (OPA, Checkov, tfsec or Trivy) in CI to catch public buckets, open security groups and missing encryption before they're applied.

## Questions interviewers ask

- **What is infrastructure as code?** Defining infrastructure in version-controlled files that tools apply automatically.
- **Declarative versus imperative IaC?** Describe the end state and let the tool compute changes, versus scripting each step.
- **What is Terraform state and why lock it?** The mapping from code to real resources. Locking prevents concurrent applies from corrupting it.
- **What is drift?** Differences between real infrastructure and the code, usually from manual changes.
- **How do you make IaC changes safe?** Plans reviewed in PRs, applies from CI, small state files, policy checks and protection on critical resources.
- **Terraform versus OpenTofu?** OpenTofu is the open-source fork created after Terraform's licence change, and the two are largely compatible.

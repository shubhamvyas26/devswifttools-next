---
title: Data pipelines, ELT and orchestration
summary: >-
  How data gets from production systems to dashboards and models: ETL versus
  ELT, transforming with dbt, orchestrating idempotent tasks with Airflow or
  Dagster, backfills, and data quality checks that catch problems first.
status: published
updated: '2026-12-11'
level: beginner
---

# Data pipelines, ELT and orchestration

A nightly job computes yesterday's revenue and appends it to a summary table. One night it fails halfway, an engineer reruns it the next morning, and the CFO's dashboard shows December 10th's revenue twice. Nobody notices until the monthly close is off by $180,000.

The job wasn't **idempotent**: running it twice gave a different result from running it once. Pipelines fail, get retried and get backfilled all the time, so the most important property of every step is that it can be rerun safely. Most of data engineering is plumbing designed around that fact.

## ELT: load raw, transform in the warehouse

![Flowchart: sources such as Postgres, Stripe and event logs are copied as-is by extract-and-load tools like Fivetran, Airbyte or dlt into raw tables, which stay untouched and replayable; dbt models transform them with SQL from staging to marts; dashboards and ML read the marts](/diagrams/de-pipe/elt.svg)

Classic **ETL** transformed data in flight, before loading it into the warehouse. Modern stacks mostly do **ELT**: extract and load the raw data unchanged, then transform it inside the warehouse with SQL. Cheap storage and fast warehouses make this the default, and keeping the raw data means you can fix a transformation bug and rebuild everything.

- **Extract and load**: managed connectors (Fivetran, Airbyte) or code (dlt, or custom scripts) copy source tables and APIs. Prefer incremental loads (rows changed since the last run) or CDC over full copies.
- **Transform**: **dbt** turns SQL `SELECT` statements into tables and views, with dependencies, tests and documentation. Layers are usually *staging* (cleaned, renamed, one per source table), *intermediate*, and *marts* (business-ready tables such as `fct_orders` and `dim_customers`).
- **Serve**: BI tools, reverse ETL back into product tools, and features for ML.

## A pipeline is a DAG of idempotent tasks

![Flowchart: load_orders and load_customers, both for 2026-12-10, feed a task that builds daily_revenue by overwriting the 2026-12-10 partition; quality checks on row counts, nulls and freshness run next; publish happens only if the checks pass](/diagrams/de-pipe/dag.svg)

An **orchestrator** runs tasks in dependency order (a DAG), on a schedule or when data arrives, with retries, alerts and history. **Airflow** is the most widely used (Airflow 3, released in 2025, added DAG versioning and a new UI). **Dagster** models pipelines around the data assets they produce. Prefect and cloud-native schedulers are also common.

Rules that make pipelines boring, in the best way:

- **Process a fixed interval per run**, such as one day, passed in as a parameter. Never "everything since the last run" based on the current clock.
- **Overwrite, don't append**: each run replaces its own partition (`DELETE … WHERE day = $1` then insert, or `INSERT OVERWRITE`, or `MERGE`). Then reruns and **backfills** of past dates are safe.
- **Publish atomically**: build into a staging table, then swap, so readers never see half a result.
- **Make every step restartable** from its inputs, which is another reason to keep raw data.

## Data quality

Bad data is quieter than a failed job, so test it:

- **dbt tests** for `not_null`, `unique`, accepted values and relationships, plus custom SQL checks.
- **Freshness checks**: alert if a source hasn't updated in its expected window.
- **Volume and distribution checks**: today's row count compared with recent days. A 90% drop usually means an upstream change, not a quiet day.
- **Data contracts**: agree a schema and meaning with the producing team, and check changes in their CI, so renaming a column in the app doesn't silently break revenue reporting.

Block publishing on critical failures, and alert on the rest.

## Questions interviewers ask

- **ETL versus ELT?** ETL transforms before loading. ELT loads raw data and transforms inside the warehouse, keeping raw data for rebuilds.
- **What makes a pipeline idempotent?** Each run processes a fixed interval and overwrites its output, so reruns give the same result.
- **What is a backfill?** Rerunning a pipeline for past intervals, for example after fixing a bug.
- **What does an orchestrator do?** Runs tasks in dependency order on schedules or triggers, with retries, alerts and history.
- **What does dbt do?** Manages SQL transformations as versioned models with dependencies, tests and docs.
- **How do you catch bad data?** Tests on constraints, freshness and volume, and contracts with upstream teams.

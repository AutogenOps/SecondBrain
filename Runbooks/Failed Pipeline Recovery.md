---
status: approved
owner: Data Operations
last-tested: 2026-07-05
tags:
  - runbook
  - recovery
---

# Failed Pipeline Recovery

Use this runbook when a scheduled pipeline fails or misses its freshness objective.

## 1. Stabilize

- Confirm the affected environment and pipeline.
- Pause downstream publication if incomplete data could escape.
- Preserve the run ID, failed activity, timestamps, and error text.

## 2. Diagnose

- Check source availability and credential references.
- Check landing-path permissions and available capacity.
- Compare the payload with the linked data contract.
- Determine whether the failure is transient, data-related, or code-related.

## 3. Recover

> [!warning] Retry safely
> Confirm that the failed operation is idempotent before retrying. Never rerun an unbounded production write blindly.

1. Fix or isolate the triggering condition.
2. Retry from the failed activity when supported.
3. Reconcile source, landing, and target row counts.
4. Run contract and freshness checks.
5. Resume downstream publication.

## 4. Close

- Record the resolution and evidence.
- Notify affected owners.
- Create an incident note for repeated, high-impact, or policy-significant failures.
- Update this runbook if the response exposed a knowledge gap.

## Related

- [[Pipelines/Customer 360 Ingestion]]
- [[Incidents/INC-2026-001 - Customer Load Delay]]


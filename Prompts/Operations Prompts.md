---
owner: Data Operations
tags:
  - prompts
  - operations
---

# Operations Prompts

## Triage

> Review the failed run. Identify the failed activity, likely cause, blast radius, and safest next action. Cite the relevant runbook and do not execute a write without required approval.

## Pipeline readiness

> Evaluate this pipeline for production readiness. Check its contract, ownership, quality gates, secret strategy, retry semantics, observability, and recovery procedure. Return blockers before recommendations.

## Incident summary

> Summarize this incident for an engineering audience: impact, timeline, cause, resolution, evidence, and follow-up actions. Separate confirmed facts from inference.

## Connected knowledge

- [[Runbooks/Failed Pipeline Recovery]]
- [[Data Contracts/Customer Bronze Contract]]
- [[Agents/Charlie - Pipeline Steward]]


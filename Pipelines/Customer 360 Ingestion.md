---
status: design
criticality: high
owner: Data Engineering
agent: Charlie
environment: production
tags:
  - pipeline
  - customer-360
---

# Customer 360 Ingestion

> [!summary] Objective
> Ingest customer records from SQL Server into a governed Delta bronze table, validate the contract, and publish a dependable input for Customer 360 transformations.

## Route

`SQL Server → ADLS landing → Databricks bronze → quality gate`

## Target

- Catalog: `main`
- Schema: `customer_360`
- Table: `customer_bronze`
- Contract: [[Data Contracts/Customer Bronze Contract]]
- Steward: [[Agents/Charlie - Pipeline Steward]]

## Guardrails

- Use incremental extraction based on `updated_at`.
- Resolve credentials through Key Vault references.
- Quarantine invalid records before target publication.
- Require two approvals for production deployment.

## Readiness

- [x] Source owner identified
- [x] Target contract drafted
- [ ] Initial volume benchmark completed
- [ ] Production approval recorded
- [ ] Recovery drill completed

## Operations

If the load fails, follow [[Runbooks/Failed Pipeline Recovery]]. Capture material disruptions as an incident note linked back here.


---
status: draft
domain: customer
owner: Data Governance
version: 1.0
tags:
  - data-contract
  - customer
---

# Customer Bronze Contract

Applies to [[Pipelines/Customer 360 Ingestion]].

## Grain

One record per source customer identifier and source-system update.

## Required fields

| Field | Type | Rule |
|---|---|---|
| `customer_id` | string | Required; non-empty |
| `email` | string | Nullable; valid format when present |
| `country_code` | string | Two uppercase characters |
| `updated_at` | timestamp | Required; UTC |
| `ingestion_ts` | timestamp | Added by pipeline; UTC |

## Quality expectations

- `customer_id` completeness: **100%**
- Duplicate rate by `customer_id, updated_at`: **< 0.1%**
- Freshness after scheduled extraction: **< 30 minutes**

> [!danger] Breaking change
> Removing or changing the meaning of a required field requires a new contract version and consumer approval.

## Ownership

- Producer: CRM Platform
- Steward: Data Governance
- Pipeline owner: Data Engineering


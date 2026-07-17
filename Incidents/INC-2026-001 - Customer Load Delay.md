---
status: example
severity: SEV-3
started: 2026-07-05T02:10:00+05:30
resolved: 2026-07-05T03:05:00+05:30
tags:
  - incident
  - example
---

# INC-2026-001 — Customer Load Delay

> [!example] Demonstration note
> This is sample content showing how an incident can connect evidence, a pipeline, its contract, and the recovery procedure.

## Impact

Customer 360 bronze data was 55 minutes late. No incorrect records were published.

## Cause

The source extraction credential reference had expired. The pipeline stopped before the landing write.

## Resolution

The credential reference was renewed and the failed activity was retried using [[Runbooks/Failed Pipeline Recovery]].

## Follow-up

- [ ] Add credential-expiry monitoring
- [ ] Alert seven days before rotation
- [ ] Re-run the quarterly recovery drill

## Related

- [[Pipelines/Customer 360 Ingestion]]
- [[Data Contracts/Customer Bronze Contract]]


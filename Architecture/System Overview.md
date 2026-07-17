---
status: active
owner: Platform Engineering
reviewed: 2026-07-05
tags:
  - architecture
  - datapilot
---

# System Overview

DataPilot is an agentic data-engineering control plane. It helps teams plan pipelines, coordinate specialized agents, apply approval policies, operate provider tools, and answer questions using private organizational knowledge.

## Core flow

1. A user describes a data or operational objective.
2. DataPilot retrieves relevant context from this vault.
3. The assignment router selects specialist agents.
4. Agents produce a plan and request approval where policy requires it.
5. Provider tools execute approved actions.
6. Results and operational learning return to the knowledge base.

## Knowledge boundary

The Obsidian vault is the **authoring layer**. DataPilot’s RAG index is the **retrieval layer**. The vault remains human-readable and versionable; the index remains optimized for search.

> [!info] Source of truth
> Supabase or another database owns mutable application state. This vault owns narrative knowledge: architecture, contracts, runbooks, decisions, and agent guidance.

## Connected notes

- [[Pipelines/Customer 360 Ingestion]]
- [[Data Contracts/Customer Bronze Contract]]
- [[Runbooks/Failed Pipeline Recovery]]
- [[Agents/Charlie - Pipeline Steward]]
- [[Glossary/Data Platform Glossary]]


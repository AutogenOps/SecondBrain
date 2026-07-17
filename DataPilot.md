---
aliases:
  - DataPilot Home
tags:
  - datapilot
  - dashboard
cssclasses:
  - datapilot-dashboard
---

# DataPilot

> [!brain-nav]
> [[Home|HOME]] · [[09 Maps/Second Brain.canvas|MAP]] · [[08 Dashboards/Command Center|DASHBOARD]]

> [!abstract] Operations knowledge system
> One clear operating picture for pipelines, contracts, incidents, and agent guidance. Start with the system, follow the evidence, and keep every decision close to the work it affects.

## Explore the workspace

> [!datapilot-card|indigo] 01 · Architecture
> **See the whole system**
> Understand platform boundaries, core services, and the decisions that shape them.
>
> [[Architecture/System Overview|Open system overview →]] · [[Architecture/DataPilot Architecture.canvas|Explore canvas]]

> [!datapilot-card|cyan] 02 · Pipelines
> **Follow the flow**
> Track intent, ownership, dependencies, quality gates, and operational state.
>
> [[Pipelines/Customer 360 Ingestion|View Customer 360 ingestion →]]

> [!datapilot-card|violet] 03 · Data contracts
> **Make trust explicit**
> Define what producers promise and what every downstream consumer can rely on.
>
> [[Data Contracts/Customer Bronze Contract|Review the bronze contract →]]

> [!datapilot-card|gold] 04 · Operations
> **Respond with confidence**
> Recover safely, capture the story of each incident, and improve the next response.
>
> [[Runbooks/Failed Pipeline Recovery|Open recovery runbook →]] · [[Incidents/INC-2026-001 - Customer Load Delay|View incident]]

> [!datapilot-card|emerald] 05 · Agent workspace
> **Turn context into action**
> Give DataPilot’s agents durable knowledge, clear boundaries, and proven operating patterns.
>
> [[Agents/Charlie - Pipeline Steward|Meet Charlie →]] · [[Prompts/Operations Prompts|Browse prompts]]

> [!datapilot-card|indigo] 06 · Shared language
> **Keep meaning precise**
> Make platform vocabulary consistent, searchable, and easy to use across teams.
>
> [[Glossary/Data Platform Glossary|Open the glossary →]]

## Today

> [!datapilot-focus] Focus queue
> - [ ] Validate the Customer 360 source-to-target contract
> - [ ] Review the production approval gate
> - [ ] Test the failed-pipeline recovery runbook

## Ask DataPilot

> [!datapilot-prompt] Start with an operating question
> Once this vault is connected to the Knowledge Base, try:
>
> - “What is the recovery procedure for a failed production pipeline?”
> - “Which contract governs the Customer 360 bronze table?”
> - “What should Charlie verify before a deployment?”

> [!datapilot-guardrail] A quiet rule
> Keep credentials in your secret manager. Notes should contain secret references—never passwords, tokens, or connection strings.

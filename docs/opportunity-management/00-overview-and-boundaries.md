# SignalHub Opportunity Discovery P0 Overview And Boundaries

## 1. Positioning

Opportunity Discovery P0 fills the missing middle of SignalHub in NexaOS:

```text
Channel discussion / external scan / OntoCore callback / Delivery callback
-> SignalCandidate in SignalHub
-> ReviewedSignal in OntoCore
-> Opportunity in OntoCore, displayed as a SignalHub workspace projection
-> Canvas / argument / business case draft in SignalHub
-> BusinessCase and Decision in OntoCore
-> Idea, validation, action request, or DeliveryHub handoff
```

SignalHub is the innovation communication and opportunity discovery surface. It owns the working context, source references, review UI, draft artifacts, human checkpoint flow, sync receipts, and handoff intent. It does not own canonical Signal, Opportunity, BusinessCase, Decision, ontology, action governance, company memory, or project execution truth.

The platform naming and boundary baseline is [NexaOS Platform Boundary And Naming](../nexaos-platform-boundary-and-naming.md).

## 2. Current Implemented Baseline

Already implemented in this repo:

- Channel workspace with members, AI roles, messages, threads, discussions, pinned items, Canvas, Lists, and channel governance.
- Channel commands: `/signal`, `/idea`, `/research`, `/decision`, `/experiment`.
- Compatibility `Signal` and `Opportunity` domain types, channel-message and external-scan signal builders, and `promoteSignalsToOpportunity()`.
- Daily Diff, Topic Radar, Action Queue, Idea Center, Validation Lab, Project Initiation Gateway, Learning Loop, audit events, workflow outbox, backend resource mutation receipts, and connector callbacks.
- Knowledge platform and project management integrations as external boundaries.

These foundations are enough to build SignalHub Opportunity Discovery as a product surface while preparing for OntoCore as the canonical semantic system.

## 3. Responsibility Boundaries

| Area | SignalHub Owns | OntoCore Owns | DeliveryHub / External Systems Own |
| --- | --- | --- | --- |
| Communication | Channels, messages, discussions, source refs, AI role participation, slash commands, review surfaces | SourceRef and Evidence objects after promotion, permission-aware context plans | External IM import connectors if deployed separately |
| Signal management | SignalCandidate intake, review queue, cluster suggestions, dismiss/merge intent, permission-scoped previews | ReviewedSignal, signal lifecycle, evidence graph, policy decisions, official signal-to-object links | Source systems that emit events or metrics |
| Opportunity discovery | Opportunity workspace projection, owner recommendation, canvas drafts, argument drafts, decision drafts, sync receipts | Opportunity, BusinessCase, Decision, ActionRequest, official owner/accountability, lifecycle governance | Delivery commitment and execution planning |
| Knowledge and ontology | Query request UI, displayed refs, KnowledgePR/OntologyProposal drafts, external receipts | Ontology modeling, object lifecycle, official wiki/knowledge merge, memory promotion, action definitions | Source repositories or knowledge-producing systems |
| Project handoff | Handoff intent, project package draft, connector request, status callback intake view | Decision-to-action policy, approval, action validation, audit, lineage | Project, issue, cycle, milestone, assignee, due date, release, incident, execution comments |
| Delivery feedback | Status mismatch detection, outcome review workspace, retrospective input and learning proposal | Outcome semantics, learning acceptance, memory/knowledge/eval updates | Source-of-truth issue state, release management, incidents, observability metrics |

Hard rule:

```text
SignalHub may propose and prepare.
OntoCore decides, governs, and records semantic truth.
DeliveryHub executes and reports delivery truth.
```

## 4. P0 Product Parts

| Part | Purpose | Primary User | SignalHub Output | Canonical Target |
| --- | --- | --- | --- | --- |
| Signal Radar and Review | Turn noisy inputs into reviewed signal candidates | Channel admin, business owner | SignalCandidate review state, cluster suggestion, promotion request | ReviewedSignal in OntoCore |
| Opportunity Hub | Work with Opportunity refs before Idea creation | Business owner | Opportunity workspace projection, owner suggestion, readiness view | Opportunity in OntoCore |
| Opportunity Canvas | Frame the opportunity before solutioning | Opportunity owner | Canvas draft sections with source refs | OntoCore Opportunity context / BusinessCase input |
| Argument Board and Business Case Draft | Separate claims, evidence, assumptions, counterarguments, and decision criteria | Opportunity owner, decision owner | Claim drafts and business case draft | BusinessCase in OntoCore |
| Decision Draft | Prepare a human decision with accountability | Decision owner, approvers | Decision draft and approval request | Decision in OntoCore |
| Delivery and Outcome Interfaces | Link decisions to delivery handoff and later feedback | Project owner, business owner | Handoff intent, receipts, delivery summary, learning proposal | ActionRequest in OntoCore, project/release/outcome in DeliveryHub |

## 5. Trust And Promotion Ladder

P0 introduces visible trust levels aligned with NexaOS boundaries:

```text
T0 Raw message / external callback
T1 SignalCandidate in SignalHub
T2 ReviewedSignal accepted by OntoCore
T3 Opportunity / BusinessCase / Decision accepted by OntoCore
T4 Delivery action accepted by OntoCore policy and DeliveryHub
T5 Outcome learning accepted by OntoCore knowledge, memory, lineage, or eval systems
```

Only T2+ artifacts can drive Opportunity scoring. Only T3+ artifacts can drive project initiation. T4/T5 are represented in SignalHub by external receipts, callbacks, and source refs, not by local canonical mutation.

## 6. Navigation Shape

Opportunity Discovery should appear as an organization-level surface, not only as a channel side panel:

```text
频道
机会雷达
  Signal Radar
  Opportunity Hub
  Opportunity Workspace
Idea 池
立项网关
复盘学习
设置
```

Channel remains the daily work entry. Opportunity Hub is the cross-channel discovery and decision-prep entry. Idea Center starts only after an OntoCore Opportunity is framed or a human explicitly creates an Idea from a channel.

## 7. P0 Success Criteria

- A user can review SignalCandidates, merge duplicates, dismiss noise, and submit a reviewed cluster to OntoCore.
- SignalHub can display OntoCore Opportunity refs with owner, status, source signals, evidence, canvas drafts, argument drafts, business case draft readiness, and decision draft status.
- The system can create Idea candidates from OntoCore Opportunity refs rather than bypassing directly from raw conversation.
- Knowledge and ontology interactions are displayed as OntoCore refs, proposals, and receipts; SignalHub does not implement ontology management.
- Project handoff remains an action/connector request and DeliveryHub or external project reference; SignalHub does not become a project tracker.
- Every promotion, dismissal, merge, owner suggestion, draft approval, handoff intent, receipt, and callback writes an audit event and can be replayed from source refs.

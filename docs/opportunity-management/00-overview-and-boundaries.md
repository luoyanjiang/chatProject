# Opportunity Management P0 Overview And Boundaries

## 1. Positioning

Opportunity Management P0 fills the missing middle of Cognitive OS:

```text
Channel discussion / external signal
-> reviewed Signal
-> Opportunity
-> Opportunity Canvas
-> Argument Board / Business Case
-> Decision Record
-> Idea / Validation / Project Initiation
```

The system is the innovation communication and opportunity management layer. It owns the process context, evidence trail, review state, owner assignment, decision record, and handoff intent. It does not own canonical ontology, long-term knowledge extraction, or project execution.

## 2. Current Implemented Baseline

Already implemented in this repo:

- Channel workspace with members, AI roles, messages, threads, discussions, pinned items, Canvas, Lists, and channel governance.
- Channel commands: `/signal`, `/idea`, `/research`, `/decision`, `/experiment`.
- `Signal` and `Opportunity` domain types, channel-message and external-scan signal builders, and `promoteSignalsToOpportunity()`.
- Daily Diff, Topic Radar, Action Queue, Idea Center, Validation Lab, Project Initiation Gateway, Learning Loop, audit events, workflow outbox, backend resource mutation receipts, and connector callbacks.
- Knowledge platform and project management integrations as external boundaries.

Implemented foundation is enough to build Opportunity Management as a product surface without first building a new platform layer.

## 3. Responsibility Boundaries

| Area | Cognitive OS Owns | External System Owns |
| --- | --- | --- |
| Communication | Channels, messages, discussions, source refs, AI role participation, review state | External IM import connectors if deployed separately |
| Signal management | Signal review, clustering, merge/dismiss/promote, source permission filtering | Raw knowledge extraction pipelines, document parsing, ontology entity extraction |
| Opportunity management | Opportunity object, owner, canvas, argument board, business case readiness, decision record | Canonical ontology objects, official wiki, durable enterprise memory |
| Knowledge integration | Query requests, displayed refs, knowledge gap signals, Knowledge PR / proposal outbox | Ontology modeling, object type lifecycle, official knowledge merge, memory bank |
| Project handoff | Project initiation package, quality gate, connector job, status callback intake | Plane/Jira/Feishu/Linear project execution, issue assignment, sprint/cycle management |
| Delivery feedback | Status mismatch detection, outcome metric tracking, retrospective inputs | Source-of-truth issue state, release management, incident systems, observability backend |

Hard rule:

```text
Cognitive OS may propose knowledge, ontology, project, or automation changes.
Only the target system can accept them as canonical truth.
```

## 4. P0 Product Parts

| Part | Purpose | Primary User | Output |
| --- | --- | --- | --- |
| Signal Radar and Review | Turn noisy inputs into reviewed opportunity signals | Channel admin, business owner | Reviewed Signal, merged cluster, dismissed noise |
| Opportunity Hub | Make Opportunity a first-class object before Idea | Business owner | Opportunity owner, status, related signals, readiness |
| Opportunity Canvas | Frame the opportunity before solutioning | Opportunity owner | Approved opportunity framing |
| Argument Board and Business Case | Separate claims, evidence, assumptions, counterarguments, and decision criteria | Opportunity owner, decision owner | Business case draft and readiness gaps |
| Decision Record | Capture the human decision and accountability | Decision owner, approvers | Approved/pivot/pause/reject decision record |
| Delivery and Outcome Interfaces | Link decisions to project handoff and later outcome feedback | Project owner, business owner | Handoff intent, status summary, outcome tracking |

## 5. Trust And Promotion Ladder

P0 introduces visible trust levels without implementing the ontology core:

```text
T0 Raw message / external callback
T1 AI extracted Signal candidate
T2 Human reviewed Signal
T3 Approved Opportunity / Decision Record
T4 Knowledge or ontology proposal accepted by external system
T5 Executable action or automation accepted by owner and target system
```

Only T2+ artifacts can drive Opportunity scoring. Only T3+ artifacts can drive project initiation. T4/T5 are represented in Cognitive OS by external receipts, callbacks, and source refs, not by local canonical mutation.

## 6. Navigation Shape

Opportunity Management should appear as an organization-level surface, not only as a channel side panel:

```text
频道
机会雷达
  Signal Radar
  Opportunity Hub
  Opportunity Detail
Idea 池
立项网关
复盘学习
设置
```

Channel remains the daily work entry. Opportunity Hub is the cross-channel decision entry. Idea Center starts only after an Opportunity is framed or a human explicitly creates an Idea from a channel.

## 7. P0 Success Criteria

- A user can review Signals, merge duplicates, dismiss noise, and promote a cluster to Opportunity.
- Opportunity has owner, status, source signals, evidence, canvas, argument board, business case readiness, and decision record.
- The system can create Idea candidates from Opportunity rather than bypassing directly from raw conversation.
- Knowledge and ontology interactions are displayed as external refs/proposals; Cognitive OS does not implement ontology management.
- Project handoff remains a connector job and external project reference; Cognitive OS does not become a project tracker.
- Every promotion, dismissal, merge, owner assignment, and decision writes an audit event and can be replayed from source refs.

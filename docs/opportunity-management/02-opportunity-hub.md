# Opportunity Hub Product Design

## 1. Goal

Opportunity Hub makes `Opportunity` the first-class object between reviewed Signals and Ideas. It prevents the system from turning every insight into a solution too early.

## 2. Existing Foundation

Current repo already has:

- `Opportunity` type with status, owner role, channel ids, signal ids, evidence refs, ontology refs, related Idea ids, hypothesis ids, knowledge interaction ids, heat, evidence strength, knowledge support, business impact, and risk level.
- `promoteSignalsToOpportunity()` and `mergeSignalsIntoOpportunity()`.
- Opportunity Radar product module doc.
- Idea records, research dossiers, project initiation packages, audit events, and source traceability.

Missing product surface:

- Opportunity inbox and detail routes.
- Opportunity owner assignment.
- Human approval of Opportunity framing.
- Visible Opportunity lifecycle before Idea creation.

## 3. Lifecycle

```text
candidate
-> emerging
-> triaged
-> framing
-> arguing
-> decision_pending
-> approved_for_idea
-> watching
-> dismissed
-> archived
```

Existing `OpportunityStatus` can be extended or mapped during implementation. P0 should keep backward compatibility with existing `emerging`, `triaged`, `validating`, `ready_for_project`, `in_project`, `launched`, `reviewing`, `archived`, and `dismissed`.

## 4. Screens

### 4.1 Opportunity Inbox

Shows Opportunity candidates created from reviewed Signal clusters.

Columns:

```text
Title
Source channels
Signal count
Evidence strength
Heat
Business impact
Risk level
Suggested owner
Permission state
Status
```

Actions:

```text
Open detail
Assign owner
Accept for framing
Merge into existing Opportunity
Dismiss
```

### 4.2 Opportunity Hub Board

Kanban or dense table grouped by status:

```text
Emerging
Triaged
Framing
Arguing
Decision Pending
Approved for Idea
Watching
Dismissed
```

This is not a project board. Cards represent opportunity judgment state, not delivery tasks.

### 4.3 Opportunity Detail

Sections:

```text
Overview
Source Signals
Evidence and Source Refs
Opportunity Canvas
Argument Board
Business Case
Decision Record
Related Ideas
Knowledge / Ontology References
Project / Outcome Interfaces
Audit Trail
```

## 5. Owner Rules

Every active Opportunity must have an accountable human owner before it can enter `arguing` or `decision_pending`.

Owner fields:

```text
ownerMemberId
ownerRole
assignedBy
assignedAt
assignmentReason
```

AI may recommend an owner. AI cannot own accountability.

## 6. Boundary Rules

- Opportunity may display `ontologyRefs`, `knowledgeInteractionIds`, and knowledge gaps returned by the external ontology/knowledge system.
- Opportunity may create `KnowledgeProposal` or `OntologyProposal` outbox items.
- Opportunity must not directly mutate official ontology objects or wiki pages.
- Opportunity may create an Idea candidate or project initiation draft after human decision.
- Opportunity must not create or manage external project tasks directly.

## 7. Acceptance Criteria

- Reviewed Signal cluster can create an Opportunity candidate.
- Business owner can accept, dismiss, merge, or assign owner.
- Opportunity detail shows source Signals with permission-aware summaries.
- Opportunity can progress to Canvas, Argument Board, and Decision Record without first becoming an Idea.
- Idea creation from Opportunity preserves `opportunity:*`, `signal:*`, and `evidence:*` source refs.

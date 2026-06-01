# SignalHub Opportunity Canvas Product Design

## 1. Goal

Opportunity Canvas frames the business problem before solutioning. It turns an OntoCore Opportunity ref into a shared SignalHub working draft with evidence, constraints, expected outcome, and decision needs.

## 2. Current Fit

Current channel Canvas and Lists already provide Slack-like editing tools in a channel. Opportunity Canvas is different:

- Channel Canvas is a collaborative channel artifact.
- Opportunity Canvas is the structured framing surface for an OntoCore Opportunity.

Implementation can reuse UI patterns from channel Canvas, but data should bind to an `OpportunityWorkspaceProjection` with an `ontocoreOpportunityId` when the external ref exists.

## 3. Canvas Sections

Required sections:

```text
Problem
Affected users/customers
Evidence
Current process
Root cause hypothesis
Business impact
Expected outcome
Success metric
Required data
Required systems
Required people
Known risks
AI automation potential
Decision needed
```

Each section should store:

```text
content
sourceRefs
confidence
lastEditedBy
lastEditedAt
reviewStatus
```

## 4. Interactions

### 4.1 Draft From Signals

AI can draft the Canvas from reviewed Signals and Daily Diff entries.

Draft must label each sentence as:

```text
evidence-backed
AI inference
missing evidence
human supplied
```

The owner can accept, edit, or discard sections independently.

### 4.2 Evidence Gap Handling

When a section lacks evidence:

```text
Mark as missing
Create research action
Ask channel for evidence
Query OntoCore
Keep as assumption
```

OntoCore queries return refs and proposal records only. SignalHub does not perform canonical knowledge extraction or ontology mutation.

### 4.3 Owner Approval

Opportunity cannot move to Argument Board until minimum framing is approved:

```text
Problem
Affected users/customers
Evidence
Business impact
Success metric or measurement gap
Known risks
Decision needed
```

Approval writes a SignalHub audit event and submits the framing update to OntoCore when the Opportunity is linked. OntoCore remains the owner of canonical lifecycle state.

## 5. UI Design

Layout:

```text
Left rail: Opportunity lifecycle and section completion
Main: Canvas editor
Right rail: source refs, evidence gaps, owner approvals, knowledge refs
```

Controls:

- Section status chips: Draft, Needs evidence, Owner approved, Blocked.
- Source ref chips linking back to SignalCandidate, OntoCore ReviewedSignal, message, Daily Diff, external scan, OntoCore callback, or review.
- Actions menu per section: request evidence, convert to assumption, cite source, ask AI to rewrite, clear section.

## 6. Acceptance Criteria

- Owner can draft an Opportunity Canvas from reviewed Signals.
- Each section can be edited and source refs remain visible.
- Missing evidence can create an ActionItem or research command.
- OntoCore references are displayed as external refs, not imported canonical objects.
- Owner approval of required sections advances the SignalHub workspace toward argumentation and submits the update to OntoCore when linked.

# Opportunity Canvas Product Design

## 1. Goal

Opportunity Canvas frames the business problem before solutioning. It turns a promising Opportunity into a shared, reviewable problem statement with evidence, constraints, expected outcome, and decision needs.

## 2. Current Fit

Current channel Canvas and Lists already provide Slack-like editing tools in a channel. Opportunity Canvas is different:

- Channel Canvas is a collaborative channel artifact.
- Opportunity Canvas is the structured framing surface for a first-class Opportunity.

Implementation can reuse UI patterns from channel Canvas, but data should bind to `Opportunity`.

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
Query knowledge platform
Keep as assumption
```

Knowledge platform queries return refs and proposal records only. Cognitive OS does not perform canonical knowledge extraction.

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

Approval writes an audit event and moves Opportunity to `arguing` or equivalent state.

## 5. UI Design

Layout:

```text
Left rail: Opportunity lifecycle and section completion
Main: Canvas editor
Right rail: source refs, evidence gaps, owner approvals, knowledge refs
```

Controls:

- Section status chips: Draft, Needs evidence, Owner approved, Blocked.
- Source ref chips linking back to Signal, message, Daily Diff, external scan, knowledge callback, or review.
- Actions menu per section: request evidence, convert to assumption, cite source, ask AI to rewrite, clear section.

## 6. Acceptance Criteria

- Owner can draft an Opportunity Canvas from reviewed Signals.
- Each section can be edited and source refs remain visible.
- Missing evidence can create an ActionItem or research command.
- Knowledge platform references are displayed as external refs, not imported canonical objects.
- Owner approval of required sections advances Opportunity toward argumentation.

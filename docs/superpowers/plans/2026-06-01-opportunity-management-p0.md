# Opportunity Management P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do not use multi-subagent execution unless the user explicitly re-authorizes it.

**Goal:** Make Opportunity Management a first-class product surface between reviewed Signals and Ideas, while keeping ontology/knowledge management and project execution in their external systems.

**Architecture:** Build on the existing `Signal`, `Opportunity`, channel command, audit, backend resource, and outbox patterns. Cognitive OS owns review state, opportunity framing, argumentation, decision records, traceability, and handoff intent; external knowledge/ontology systems own canonical knowledge and ontology; external project systems own execution truth.

**Tech Stack:** TypeScript, React, Vite, Vitest, Node backend service, normalized resource repository, workflow command/outbox patterns.

---

## Product Design References

- `docs/opportunity-management/00-overview-and-boundaries.md`
- `docs/opportunity-management/01-signal-radar-review.md`
- `docs/opportunity-management/02-opportunity-hub.md`
- `docs/opportunity-management/03-opportunity-canvas.md`
- `docs/opportunity-management/04-argument-board-business-case.md`
- `docs/opportunity-management/05-decision-record.md`
- `docs/opportunity-management/06-delivery-outcome-interfaces.md`

## File Structure

Create focused domain modules instead of expanding `App.tsx` business logic further:

```text
apps/cognitive-os/src/domain/opportunityManagement.ts
  Pure builders and reducers for signal review, Opportunity Canvas, claims, business case, and decision records.

apps/cognitive-os/src/domain/opportunityManagement.test.ts
  TDD coverage for pure Opportunity Management transitions.

apps/cognitive-os/src/domain/types.ts
  Add small types that must be shared across selectors, backend resources, and UI.

apps/cognitive-os/src/domain/mockApi.ts
  Add snapshot arrays and demo data for new Opportunity Management records.

apps/cognitive-os/src/domain/backendResources.ts
  Project new arrays into normalized resource tables.

apps/cognitive-os/server/backendService.ts
  Add command endpoints for review/promote/decision flows only after pure domain tests pass.

apps/cognitive-os/server/backendService.test.ts
  Backend command and resource persistence coverage.

apps/cognitive-os/src/App.tsx
  Wire routes and surfaces using existing channel/Idea UI patterns.

apps/cognitive-os/src/App.channelSuite.test.tsx
  UI integration tests for review, Opportunity Hub, Canvas, Argument Board, and Decision Record.
```

## Task 1: Domain Spine And Snapshot Resources

**Files:**

- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Create: `apps/cognitive-os/src/domain/opportunityManagement.ts`
- Create: `apps/cognitive-os/src/domain/opportunityManagement.test.ts`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`

- [ ] **Step 1: Write failing domain tests for new records**

Add tests for `SignalReviewState`, `SignalClusterSuggestion`, `OpportunityCanvasSection`, `OpportunityClaim`, `OpportunityBusinessCase`, and `OpportunityDecisionRecord`.

Run:

```bash
npm test -- src/domain/opportunityManagement.test.ts
```

Expected: fail because the module and builders do not exist.

- [ ] **Step 2: Add shared types**

Add these types to `types.ts` with narrow unions from the product docs:

```ts
export type SignalReviewStatus = 'unreviewed' | 'reviewed' | 'dismissed' | 'merged' | 'promoted';
export type SignalDismissalReason =
  | 'duplicate'
  | 'not_actionable'
  | 'insufficient_evidence'
  | 'wrong_channel'
  | 'policy_restricted'
  | 'already_handled';

export interface SignalReviewState {
  signalId: string;
  reviewerId?: string;
  reviewStatus: SignalReviewStatus;
  dismissalReason?: SignalDismissalReason;
  mergedIntoSignalId?: string;
  promotedOpportunityId?: string;
  reviewedAt?: string;
}

export interface SignalClusterSuggestion {
  id: string;
  signalIds: string[];
  title: string;
  rationale: string[];
  sourceChannelIds: string[];
  permissionState: 'visible' | 'summary_only' | 'requires_admin_confirmation';
  suggestedOpportunityTitle: string;
  status: 'suggested' | 'accepted' | 'rejected';
  createdAt: string;
}

export type OpportunityCanvasSectionKey =
  | 'problem'
  | 'affected_users'
  | 'evidence'
  | 'current_process'
  | 'root_cause_hypothesis'
  | 'business_impact'
  | 'expected_outcome'
  | 'success_metric'
  | 'required_data'
  | 'required_systems'
  | 'required_people'
  | 'known_risks'
  | 'ai_automation_potential'
  | 'decision_needed';

export interface OpportunityCanvasSection {
  id: string;
  opportunityId: string;
  sectionKey: OpportunityCanvasSectionKey;
  content: string;
  sourceRefs: string[];
  confidence: number;
  lastEditedBy?: string;
  lastEditedAt: string;
  reviewStatus: 'draft' | 'needs_evidence' | 'owner_approved' | 'blocked';
}

export interface OpportunityClaim {
  id: string;
  opportunityId: string;
  statement: string;
  stance: 'pro' | 'con' | 'neutral';
  claimType: 'customer' | 'business' | 'technical' | 'data' | 'risk' | 'go_to_market' | 'operational';
  evidenceRefs: string[];
  counterEvidenceRefs: string[];
  confidence: number;
  ownerMemberId?: string;
  status: 'draft' | 'supported' | 'challenged' | 'resolved' | 'rejected';
}

export interface OpportunityDecisionCriterion {
  id: string;
  opportunityId: string;
  label: string;
  threshold?: string;
  currentAssessment: 'met' | 'not_met' | 'unknown' | 'not_applicable';
  sourceRefs: string[];
}

export interface OpportunityBusinessCase {
  id: string;
  opportunityId: string;
  summary: string;
  whyNow: string;
  expectedBusinessImpact: string;
  customerImpact: string;
  strategicFit: string;
  effortRange: string;
  mainAssumptionRefs: string[];
  mainRiskRefs: string[];
  counterargumentRefs: string[];
  decisionCriterionIds: string[];
  recommendation: 'watch' | 'research' | 'experiment' | 'idea' | 'reject';
  readinessStatus: 'ready_for_decision' | 'blocked';
  blockerReasons: string[];
  updatedAt: string;
}

export interface OpportunityDecisionRecord {
  id: string;
  opportunityId: string;
  decisionType:
    | 'approve_for_idea'
    | 'run_experiment'
    | 'request_more_research'
    | 'watch'
    | 'pause'
    | 'reject'
    | 'approve_project_initiation';
  title: string;
  approvedOption: string;
  rejectedOptions: string[];
  evidenceRefs: string[];
  assumptionRefs: string[];
  riskLevel: RiskLevel;
  approverMemberIds: string[];
  decisionOwnerMemberId: string;
  expectedOutcome?: string;
  successMetricRefs: string[];
  revisitDate?: string;
  sourceRefs: string[];
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'superseded';
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **Step 3: Implement pure builders**

Implement in `opportunityManagement.ts`:

```ts
export function reviewSignal(input: ReviewSignalInput): SignalReviewState;
export function createSignalClusterSuggestion(input: CreateSignalClusterSuggestionInput): SignalClusterSuggestion;
export function buildOpportunityCanvasDraft(input: BuildOpportunityCanvasDraftInput): OpportunityCanvasSection[];
export function upsertOpportunityClaim(input: UpsertOpportunityClaimInput): OpportunityClaim[];
export function buildOpportunityBusinessCase(input: BuildOpportunityBusinessCaseInput): OpportunityBusinessCase;
export function draftOpportunityDecisionRecord(input: DraftOpportunityDecisionRecordInput): OpportunityDecisionRecord;
```

Keep the module pure: no React state, localStorage, fetch, backend client, or UI effects.

- [ ] **Step 4: Add snapshot arrays and demo data**

Extend `CognitiveOsSnapshot` with:

```ts
signalReviewStates: SignalReviewState[];
signalClusterSuggestions: SignalClusterSuggestion[];
opportunityCanvasSections: OpportunityCanvasSection[];
opportunityClaims: OpportunityClaim[];
opportunityBusinessCases: OpportunityBusinessCase[];
opportunityDecisionRecords: OpportunityDecisionRecord[];
```

Normalize old snapshots by defaulting these arrays to `[]`.

- [ ] **Step 5: Project normalized resources**

Add resource tables:

```text
signal_review_states
signal_cluster_suggestions
opportunity_canvas_sections
opportunity_claims
opportunity_business_cases
opportunity_decision_records
```

Use existing resource catalog patterns and row-level channel/workspace filtering where possible.

- [ ] **Step 6: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityManagement.test.ts src/domain/mockApi.test.ts src/domain/backendResources.test.ts
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain docs/cognitive-os-data-model-and-persistence.md
git commit -m "feat: add opportunity management domain spine"
```

## Task 2: Signal Radar Review Surface

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `docs/product-modules/01-signal-intake.md`

- [ ] **Step 1: Write failing UI tests**

Add tests for:

```text
renders Signal Radar stream
dismisses a signal with reason and audit event
merges duplicate signals
promotes reviewed signals into an Opportunity candidate
```

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "Signal Radar"
```

- [ ] **Step 2: Add Signal Radar navigation**

Under `机会雷达`, expose a sub-surface for:

```text
Signal Stream
Clusters
Noise Queue
Source Coverage
```

Use dense operational layout, not a marketing dashboard.

- [ ] **Step 3: Implement review actions**

Wire local state first:

```text
Review -> signalReviewStates
Dismiss -> review state + audit event
Merge -> review state + source refs preserved
Promote -> create Opportunity candidate through existing opportunity builder
```

Backend mode should use resource mutation calls after Task 1 resources exist.

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "Signal Radar"
npm test -- src/domain/opportunityManagement.test.ts
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx docs/product-modules/01-signal-intake.md
git commit -m "feat: add signal radar review"
```

## Task 3: Opportunity Hub And Detail

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `docs/product-modules/03-opportunity-radar.md`

- [ ] **Step 1: Write failing UI tests**

Cover:

```text
Opportunity Hub shows candidate, active, decision-pending, and dismissed opportunities
business owner can assign Opportunity owner
Opportunity detail shows source Signals and permission-aware summaries
Opportunity can create Idea candidate with opportunity source refs
```

- [ ] **Step 2: Add Opportunity Hub board**

Use status groups:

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

Do not model delivery tasks here.

- [ ] **Step 3: Add Opportunity detail route/state**

Detail page sections:

```text
Overview
Source Signals
Canvas
Argument Board
Business Case
Decision Record
Related Ideas
External refs
Audit Trail
```

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "Opportunity Hub"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx docs/product-modules/03-opportunity-radar.md
git commit -m "feat: add opportunity hub"
```

## Task 4: Opportunity Canvas

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `apps/cognitive-os/src/domain/opportunityManagement.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityManagement.test.ts`

- [ ] **Step 1: Write failing tests**

Domain tests:

```text
drafts required canvas sections from reviewed signals
marks missing evidence sections
approves required framing sections
```

UI tests:

```text
Opportunity Canvas renders required sections
owner edits a section and source refs remain visible
owner approval advances Opportunity toward argumentation
```

- [ ] **Step 2: Implement canvas editor**

Reuse Channel Canvas visual grammar, but bind records to `opportunityId`.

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

- [ ] **Step 3: Wire evidence gap actions**

Missing evidence can create:

```text
ActionItem.origin.type = OpportunityEvidenceGap
sourceRefs = opportunity + section + signal refs
```

Knowledge platform lookup remains an external query/proposal, not local extraction.

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityManagement.test.ts src/App.channelSuite.test.tsx -t "Opportunity Canvas"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx apps/cognitive-os/src/domain/opportunityManagement.ts apps/cognitive-os/src/domain/opportunityManagement.test.ts
git commit -m "feat: add opportunity canvas"
```

## Task 5: Argument Board And Business Case

**Files:**

- Modify: `apps/cognitive-os/src/domain/opportunityManagement.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityManagement.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing tests**

Cover:

```text
adds pro/con claims with evidence refs
marks unsupported claims as weak
creates business case draft with recommendation
blocks Decision Record approval when required criteria are unknown
```

- [ ] **Step 2: Implement claim map**

Groups:

```text
Pro arguments
Con arguments
Assumptions
Risks
Open questions
Stakeholder disagreement
```

- [ ] **Step 3: Implement business case readiness**

Readiness blockers:

```text
missing decision criteria
no success metric
no accepted owner
unsupported core claim
unresolved high-risk counterargument
permission-restricted evidence without approved summary
```

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityManagement.test.ts src/App.channelSuite.test.tsx -t "Argument Board|Business Case"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain/opportunityManagement.ts apps/cognitive-os/src/domain/opportunityManagement.test.ts apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: add opportunity argument board"
```

## Task 6: Decision Record And Approval

**Files:**

- Modify: `apps/cognitive-os/src/domain/opportunityManagement.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityManagement.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing domain and backend tests**

Cover:

```text
drafts Decision Record from Opportunity Canvas and Business Case
approval writes audit and source refs
replay by idempotency key does not duplicate Decision Record
approve_for_idea can create Idea candidate
approve_project_initiation can create ProjectInitiationPackage draft only, not external project tasks
```

- [ ] **Step 2: Add backend command endpoint**

Endpoint:

```text
POST /api/workspaces/:workspaceId/opportunities/:opportunityId/decision-records
```

Body:

```json
{
  "actorId": "member-sales-owner",
  "decisionType": "approve_for_idea",
  "approvedOption": "Proceed to Idea validation",
  "rejectedOptions": ["Create project immediately"],
  "expectedOutcome": "Validate champion ROI narrative",
  "revisitDate": "2026-07-01",
  "idempotencyKey": "opportunity-decision:opportunity-budget-roi:approve_for_idea"
}
```

- [ ] **Step 3: Implement UI approval panel**

Show:

```text
decision owner
approvers
risk level
blockers
expected outcome
revisit date
downstream effects
```

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityManagement.test.ts server/backendService.test.ts -t "Decision Record"
npm test -- src/App.channelSuite.test.tsx -t "Decision Record"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain/opportunityManagement.ts apps/cognitive-os/src/domain/opportunityManagement.test.ts apps/cognitive-os/src/domain/backendApi.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: add opportunity decision records"
```

## Task 7: Delivery And Outcome Interfaces

**Files:**

- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `docs/product-modules/06-project-initiation-gateway.md`
- Modify: `docs/product-modules/07-learning-loop-review.md`

- [ ] **Step 1: Write failing tests**

Cover:

```text
project package includes opportunityId and decisionRecordId
project callback updates Opportunity delivery summary
missing metric creates measurement gap action
learning proposal keeps external knowledge/ontology ownership
```

- [ ] **Step 2: Extend project package traceability**

Add refs:

```text
traceability.opportunityId
traceability.decisionRecordId
traceability.businessCaseId
traceability.successMetricRefs
```

- [ ] **Step 3: Add Opportunity delivery summary**

Display only:

```text
external project status
blockers
scope changes
status mismatch
outcome metric state
revisit date
learning proposals
```

Do not add issue editing, sprint planning, task assignment, or deadline mutation.

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/workflowCommands.test.ts src/App.channelSuite.test.tsx -t "Opportunity delivery|Outcome"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain/selectors.ts apps/cognitive-os/src/domain/workflowCommands.ts apps/cognitive-os/src/domain/workflowCommands.test.ts apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx docs/product-modules/06-project-initiation-gateway.md docs/product-modules/07-learning-loop-review.md
git commit -m "feat: link opportunities to delivery outcomes"
```

## Task 8: Final Documentation And Verification

**Files:**

- Modify: `docs/cognitive-os-innovation-platform-product-design.md`
- Modify: `docs/cognitive-os-object-relations-and-state-machines.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/opportunity-management/*.md`

- [ ] **Step 1: Reconcile docs**

Ensure docs state the same boundaries:

```text
Knowledge extraction and ontology management live in the external ontology/knowledge system.
Project management execution lives in external Plane/Jira/Feishu/Linear systems.
Cognitive OS owns opportunity process state, traceability, governance, handoff intent, callbacks, and learning proposals.
```

- [ ] **Step 2: Run full verification**

Run:

```bash
npm test
npm run build
npm run lint
git diff --check
```

- [ ] **Step 3: Browser smoke**

Open:

```text
http://127.0.0.1:5173/
```

Smoke paths:

```text
Signal Radar review
Opportunity Hub detail
Opportunity Canvas edit
Argument Board claim add
Decision Record approval
Idea creation from Opportunity
Project package traceability
```

- [ ] **Step 4: Final commit**

Commit:

```bash
git add docs apps/cognitive-os
git commit -m "docs: finalize opportunity management p0"
```

## Execution Notes

- Keep each task independently shippable and verified.
- Prefer domain tests before UI wiring.
- Preserve existing user/generated changes.
- Keep ontology and project management work behind contracts, proposals, connector jobs, and callbacks.
- Use existing audit and resource mutation receipt patterns for every state transition.

# SignalHub Opportunity Discovery P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do not use multi-subagent execution unless the user explicitly re-authorizes it.

**Goal:** Make SignalHub a first-class NexaOS signal discovery and opportunity workspace surface, while keeping canonical semantics, decisions, actions, ontology, memory, and project execution in OntoCore and DeliveryHub.

**Architecture:** Build on the existing channel command, audit, backend resource, outbox, compatibility `Signal`, and compatibility `Opportunity` patterns. SignalHub owns SignalCandidate review state, workspace projections, canvas/argument/business-case drafts, decision drafts, handoff intent, receipts, and callback views; OntoCore owns ReviewedSignal, Opportunity, BusinessCase, Decision, ActionRequest, policy, ontology, knowledge, memory, lineage, and semantic audit; DeliveryHub or external project systems own execution truth.

**Tech Stack:** TypeScript, React, Vite, Vitest, Node backend service, normalized resource repository, workflow command/outbox patterns.

---

## Product Design References

- `docs/nexaos-platform-boundary-and-naming.md`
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
apps/cognitive-os/src/domain/opportunityDiscovery.ts
  Pure builders and reducers for SignalCandidate review, Opportunity workspace projections, canvas drafts, claim drafts, business case drafts, decision drafts, and OntoCore sync receipts.

apps/cognitive-os/src/domain/opportunityDiscovery.test.ts
  TDD coverage for pure SignalHub Opportunity Discovery transitions.

apps/cognitive-os/src/domain/types.ts
  Add small shared types used by selectors, backend resources, and UI.

apps/cognitive-os/src/domain/mockApi.ts
  Add snapshot arrays and demo data for new SignalHub surface records.

apps/cognitive-os/src/domain/backendResources.ts
  Project new arrays into normalized resource tables.

apps/cognitive-os/src/domain/backendApi.ts
  Add typed client calls for SignalHub decision draft and OntoCore submission mock commands.

apps/cognitive-os/server/backendService.ts
  Add command endpoints for review, promotion request, decision draft, and OntoCore submission receipt flows after pure domain tests pass.

apps/cognitive-os/server/backendService.test.ts
  Backend command and resource persistence coverage.

apps/cognitive-os/src/App.tsx
  Wire routes and surfaces using existing channel/Idea UI patterns.

apps/cognitive-os/src/App.channelSuite.test.tsx
  UI integration tests for Signal Radar, Opportunity Hub, Canvas Draft, Argument Board, Business Case Draft, Decision Draft, and Delivery refs.
```

## Task 1: SignalHub Domain Spine And Snapshot Resources

**Files:**

- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Create: `apps/cognitive-os/src/domain/opportunityDiscovery.ts`
- Create: `apps/cognitive-os/src/domain/opportunityDiscovery.test.ts`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`

- [ ] **Step 1: Write failing domain tests**

Add tests for:

```text
reviewSignalCandidate preserves source refs and writes reviewer status
createSignalClusterSuggestion keeps permission state summary-only for restricted cross-channel evidence
createOpportunityWorkspaceProjection links local workspace to ontocoreOpportunityId when available
buildOpportunityCanvasDraft creates all required sections with draft status
upsertOpportunityClaimDraft replaces a claim by id without mutating other claims
buildOpportunityBusinessCaseDraft blocks readiness when criteria are unknown
draftSignalHubDecision creates pending draft without creating canonical Decision
createOntoCoreSyncReceipt records accepted and rejected external writes
```

Run:

```bash
npm test -- src/domain/opportunityDiscovery.test.ts
```

Expected: fail because `opportunityDiscovery.ts` and the new types do not exist.

- [ ] **Step 2: Add shared types**

Add these types to `types.ts`:

```ts
export type SignalCandidateReviewStatus = 'unreviewed' | 'reviewed' | 'dismissed' | 'merged' | 'promoted';
export type SignalDismissalReason =
  | 'duplicate'
  | 'not_actionable'
  | 'insufficient_evidence'
  | 'wrong_channel'
  | 'policy_restricted'
  | 'already_handled';

export interface SignalCandidateReviewState {
  signalCandidateId: string;
  reviewerId?: string;
  reviewStatus: SignalCandidateReviewStatus;
  dismissalReason?: SignalDismissalReason;
  mergedIntoSignalCandidateId?: string;
  ontocoreReviewedSignalId?: string;
  ontocoreOpportunityId?: string;
  ontocoreSyncReceiptId?: string;
  reviewedAt?: string;
}

export interface SignalClusterSuggestion {
  id: string;
  signalCandidateIds: string[];
  title: string;
  rationale: string[];
  sourceChannelIds: string[];
  permissionState: 'visible' | 'summary_only' | 'requires_admin_confirmation';
  suggestedOpportunityTitle: string;
  status: 'suggested' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface OpportunityWorkspaceProjection {
  id: string;
  title: string;
  summary: string;
  sourceSignalCandidateIds: string[];
  ontocoreOpportunityId?: string;
  ontocoreStatus?: 'candidate' | 'emerging' | 'triaged' | 'framing' | 'arguing' | 'decision_pending' | 'approved' | 'watching' | 'dismissed' | 'archived';
  workspaceStatus: 'candidate' | 'framing' | 'arguing' | 'decision_draft' | 'submitted_to_ontocore' | 'accepted_by_ontocore' | 'dismissed';
  ownerMemberId?: string;
  ownerRole?: string;
  readiness: 'not_started' | 'needs_evidence' | 'ready_for_argument' | 'ready_for_decision';
  sourceRefs: string[];
  createdAt: string;
  updatedAt: string;
}

export type OpportunityCanvasDraftSectionKey =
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

export interface OpportunityCanvasDraftSection {
  id: string;
  opportunityWorkspaceId: string;
  ontocoreOpportunityId?: string;
  sectionKey: OpportunityCanvasDraftSectionKey;
  content: string;
  sourceRefs: string[];
  confidence: number;
  lastEditedBy?: string;
  lastEditedAt: string;
  reviewStatus: 'draft' | 'needs_evidence' | 'owner_approved' | 'blocked';
}

export interface OpportunityClaimDraft {
  id: string;
  opportunityWorkspaceId: string;
  statement: string;
  stance: 'pro' | 'con' | 'neutral';
  claimType: 'customer' | 'business' | 'technical' | 'data' | 'risk' | 'go_to_market' | 'operational';
  evidenceRefs: string[];
  counterEvidenceRefs: string[];
  confidence: number;
  ownerMemberId?: string;
  status: 'draft' | 'supported' | 'challenged' | 'resolved' | 'rejected';
}

export interface OpportunityDecisionCriterionDraft {
  id: string;
  opportunityWorkspaceId: string;
  label: string;
  threshold?: string;
  currentAssessment: 'met' | 'not_met' | 'unknown' | 'not_applicable';
  sourceRefs: string[];
}

export interface OpportunityBusinessCaseDraft {
  id: string;
  opportunityWorkspaceId: string;
  ontocoreBusinessCaseId?: string;
  summary: string;
  whyNow: string;
  expectedBusinessImpact: string;
  customerImpact: string;
  strategicFit: string;
  effortRange: string;
  mainAssumptionRefs: string[];
  mainRiskRefs: string[];
  counterargumentRefs: string[];
  decisionCriterionDraftIds: string[];
  recommendation: 'watch' | 'research' | 'experiment' | 'idea' | 'reject';
  readinessStatus: 'ready_for_ontocore_submission' | 'blocked';
  blockerReasons: string[];
  updatedAt: string;
}

export interface SignalHubDecisionDraft {
  id: string;
  opportunityWorkspaceId: string;
  ontocoreOpportunityId?: string;
  ontocoreDecisionId?: string;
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
  status: 'draft' | 'pending_ontocore_review' | 'accepted_by_ontocore' | 'rejected_by_ontocore' | 'superseded';
  ontocoreSyncReceiptId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OntoCoreSyncReceipt {
  id: string;
  localObjectType:
    | 'SignalCandidateReviewState'
    | 'OpportunityWorkspaceProjection'
    | 'OpportunityBusinessCaseDraft'
    | 'SignalHubDecisionDraft'
    | 'KnowledgeProposal'
    | 'OntologyProposal'
    | 'ActionRequestIntent';
  localObjectId: string;
  ontocoreObjectType: 'ReviewedSignal' | 'Opportunity' | 'BusinessCase' | 'Decision' | 'KnowledgePR' | 'OntologyProposal' | 'ActionRequest';
  ontocoreObjectId?: string;
  status: 'accepted' | 'rejected' | 'pending' | 'replayed';
  reason?: string;
  idempotencyKey: string;
  createdAt: string;
}
```

- [ ] **Step 3: Implement pure builders**

Implement in `opportunityDiscovery.ts`:

```ts
export function reviewSignalCandidate(input: ReviewSignalCandidateInput): SignalCandidateReviewState;
export function createSignalClusterSuggestion(input: CreateSignalClusterSuggestionInput): SignalClusterSuggestion;
export function createOpportunityWorkspaceProjection(input: CreateOpportunityWorkspaceProjectionInput): OpportunityWorkspaceProjection;
export function buildOpportunityCanvasDraft(input: BuildOpportunityCanvasDraftInput): OpportunityCanvasDraftSection[];
export function upsertOpportunityClaimDraft(input: UpsertOpportunityClaimDraftInput): OpportunityClaimDraft[];
export function buildOpportunityBusinessCaseDraft(input: BuildOpportunityBusinessCaseDraftInput): OpportunityBusinessCaseDraft;
export function draftSignalHubDecision(input: DraftSignalHubDecisionInput): SignalHubDecisionDraft;
export function createOntoCoreSyncReceipt(input: CreateOntoCoreSyncReceiptInput): OntoCoreSyncReceipt;
```

Keep the module pure: no React state, localStorage, fetch, backend client, or UI effects.

- [ ] **Step 4: Add snapshot arrays and demo data**

Extend `CognitiveOsSnapshot` with these compatibility arrays:

```ts
signalCandidateReviewStates: SignalCandidateReviewState[];
signalClusterSuggestions: SignalClusterSuggestion[];
opportunityWorkspaceProjections: OpportunityWorkspaceProjection[];
opportunityCanvasDraftSections: OpportunityCanvasDraftSection[];
opportunityClaimDrafts: OpportunityClaimDraft[];
opportunityBusinessCaseDrafts: OpportunityBusinessCaseDraft[];
signalHubDecisionDrafts: SignalHubDecisionDraft[];
ontocoreSyncReceipts: OntoCoreSyncReceipt[];
```

Normalize old snapshots by defaulting these arrays to `[]`.

- [ ] **Step 5: Project normalized resources**

Add resource tables:

```text
signal_candidate_review_states
signal_cluster_suggestions
opportunity_workspace_projections
opportunity_canvas_draft_sections
opportunity_claim_drafts
opportunity_business_case_drafts
signalhub_decision_drafts
ontocore_sync_receipts
```

Use existing resource catalog patterns and row-level channel/workspace filtering where possible.

- [ ] **Step 6: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityDiscovery.test.ts src/domain/mockApi.test.ts src/domain/backendResources.test.ts
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain docs/cognitive-os-data-model-and-persistence.md
git commit -m "feat: add signalhub opportunity discovery domain spine"
```

## Task 2: Signal Radar Candidate Review Surface

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `docs/product-modules/01-signal-intake.md`

- [ ] **Step 1: Write failing UI tests**

Add tests for:

```text
renders Signal Radar candidate stream
dismisses a SignalCandidate with reason and audit event
merges duplicate SignalCandidates
submits reviewed SignalCandidates to OntoCore and stores sync receipt
```

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "Signal Radar"
```

- [ ] **Step 2: Add Signal Radar navigation**

Under `机会雷达`, expose:

```text
Signal Stream
Clusters
Noise Queue
Source Coverage
OntoCore Receipts
```

Use dense operational layout.

- [ ] **Step 3: Implement review actions**

Wire local state first:

```text
Review -> signalCandidateReviewStates
Dismiss -> review state + audit event
Merge -> review state + source refs preserved
Promote -> OntoCore submission intent + ontocoreSyncReceipt
```

Backend mode should use resource mutation calls after Task 1 resources exist.

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "Signal Radar"
npm test -- src/domain/opportunityDiscovery.test.ts
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx docs/product-modules/01-signal-intake.md
git commit -m "feat: add signal candidate radar review"
```

## Task 3: Opportunity Hub Workspace Projection

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `docs/product-modules/03-opportunity-radar.md`

- [ ] **Step 1: Write failing UI tests**

Cover:

```text
Opportunity Hub shows candidate, framing, decision-draft, accepted, and dismissed workspaces
business owner can assign SignalHub workspace owner suggestion
Opportunity detail shows source SignalCandidates and OntoCore refs
Opportunity workspace can create Idea candidate with ontocoreOpportunityId source ref
```

- [ ] **Step 2: Add Opportunity Hub board**

Use status groups:

```text
Candidate
Framing
Arguing
Decision Draft
Submitted to OntoCore
Accepted by OntoCore
Watching
Dismissed
```

Do not model delivery tasks here.

- [ ] **Step 3: Add Opportunity detail route/state**

Detail page sections:

```text
Overview
Source SignalCandidates
OntoCore refs
Canvas Draft
Argument Board
Business Case Draft
Decision Draft
Related Ideas
Delivery / Outcome Interfaces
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
git commit -m "feat: add signalhub opportunity hub"
```

## Task 4: Opportunity Canvas Draft

**Files:**

- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.test.ts`

- [ ] **Step 1: Write failing tests**

Domain tests:

```text
drafts required canvas sections from reviewed SignalCandidates
marks missing evidence sections
approves required framing sections without changing OntoCore lifecycle locally
```

UI tests:

```text
Opportunity Canvas Draft renders required sections
owner edits a section and source refs remain visible
owner approval creates OntoCore submission receipt when workspace is linked
```

- [ ] **Step 2: Implement canvas editor**

Reuse Channel Canvas visual grammar, but bind records to `opportunityWorkspaceId`.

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

Missing evidence creates an action intent:

```text
ActionItem.origin.type = OpportunityEvidenceGap
sourceRefs = opportunityWorkspace + canvasSection + signalCandidate refs
```

OntoCore lookup remains an external query/proposal, not local extraction.

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityDiscovery.test.ts src/App.channelSuite.test.tsx -t "Opportunity Canvas"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx apps/cognitive-os/src/domain/opportunityDiscovery.ts apps/cognitive-os/src/domain/opportunityDiscovery.test.ts
git commit -m "feat: add opportunity canvas drafts"
```

## Task 5: Argument Board And Business Case Draft

**Files:**

- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing tests**

Cover:

```text
adds pro/con claim drafts with evidence refs
marks unsupported claim drafts as weak
creates business case draft with recommendation
blocks OntoCore decision submission when required criteria are unknown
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
npm test -- src/domain/opportunityDiscovery.test.ts src/App.channelSuite.test.tsx -t "Argument Board|Business Case"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain/opportunityDiscovery.ts apps/cognitive-os/src/domain/opportunityDiscovery.test.ts apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: add opportunity argument drafts"
```

## Task 6: Decision Draft And OntoCore Submission

**Files:**

- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.ts`
- Modify: `apps/cognitive-os/src/domain/opportunityDiscovery.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing domain and backend tests**

Cover:

```text
drafts SignalHub Decision Draft from Canvas Draft and Business Case Draft
submission writes OntoCore sync receipt and source refs
replay by idempotency key does not duplicate SignalHubDecisionDraft or OntoCoreSyncReceipt
approve_for_idea can create Idea candidate only after accepted_by_ontocore
approve_project_initiation can create ProjectInitiationPackage draft only, not DeliveryHub tasks
```

- [ ] **Step 2: Add backend command endpoints**

Endpoints:

```text
POST /api/workspaces/:workspaceId/opportunity-workspaces/:opportunityWorkspaceId/decision-drafts
POST /api/workspaces/:workspaceId/opportunity-workspaces/:opportunityWorkspaceId/decision-drafts/:decisionDraftId/submit-to-ontocore
```

Create draft body:

```json
{
  "actorId": "member-sales-owner",
  "decisionType": "approve_for_idea",
  "approvedOption": "Proceed to Idea validation",
  "rejectedOptions": ["Create project immediately"],
  "expectedOutcome": "Validate champion ROI narrative",
  "revisitDate": "2026-07-01",
  "idempotencyKey": "signalhub-decision-draft:workspace-budget-roi:approve_for_idea"
}
```

Submission body:

```json
{
  "actorId": "member-sales-owner",
  "idempotencyKey": "ontocore-submit:signalhub-decision-draft-1"
}
```

The local backend mocks OntoCore by creating an `OntoCoreSyncReceipt`; it does not create a local canonical `Decision`.

- [ ] **Step 3: Implement UI submission panel**

Show:

```text
decision owner
approvers
risk level
blockers
expected outcome
revisit date
OntoCore policy status
downstream effects
```

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm test -- src/domain/opportunityDiscovery.test.ts server/backendService.test.ts -t "Decision Draft"
npm test -- src/App.channelSuite.test.tsx -t "Decision Draft"
npm run build
git diff --check
```

Commit:

```bash
git add apps/cognitive-os/src/domain/opportunityDiscovery.ts apps/cognitive-os/src/domain/opportunityDiscovery.test.ts apps/cognitive-os/src/domain/backendApi.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/src/App.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: add signalhub decision drafts"
```

## Task 7: DeliveryHub And Outcome Interfaces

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
project package includes ontocoreOpportunityId, ontocoreDecisionId, and signalhubDecisionDraftId
DeliveryHub or external project callback updates Opportunity delivery summary projection
missing metric creates measurement gap action intent
learning proposal keeps OntoCore ownership for knowledge, memory, and ontology updates
```

- [ ] **Step 2: Extend project package traceability**

Add refs:

```text
traceability.ontocoreOpportunityId
traceability.ontocoreDecisionId
traceability.signalhubDecisionDraftId
traceability.businessCaseDraftId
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

Do not add issue editing, sprint planning, task assignment, release approval, incident ownership, or deadline mutation.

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
git commit -m "feat: link signalhub opportunities to delivery outcomes"
```

## Task 8: Final Documentation And Verification

**Files:**

- Modify: `docs/nexaos-platform-boundary-and-naming.md`
- Modify: `docs/cognitive-os-innovation-platform-product-design.md`
- Modify: `docs/cognitive-os-object-relations-and-state-machines.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/opportunity-management/*.md`

- [ ] **Step 1: Reconcile docs**

Ensure docs state the same boundaries:

```text
SignalHub owns communication, discovery state, drafts, review surfaces, handoff intent, receipts, callbacks, and learning proposal surfaces.
OntoCore owns ReviewedSignal, Opportunity, BusinessCase, Decision, ActionRequest, ontology, knowledge, memory, policy, action governance, lineage, and semantic truth.
DeliveryHub or external project systems own project, issue, cycle, assignment, due date, release, incident, execution comments, delivery status, and production feedback truth.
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
Signal Radar candidate review
Opportunity Hub workspace detail
Opportunity Canvas Draft edit
Argument Board claim draft add
Business Case Draft readiness
Decision Draft OntoCore submission
Idea creation from accepted OntoCore decision
Project package traceability with DeliveryHub/external refs
```

- [ ] **Step 4: Final commit**

Commit:

```bash
git add docs apps/cognitive-os
git commit -m "docs: finalize signalhub opportunity discovery p0"
```

## Execution Notes

- Keep each task independently shippable and verified.
- Prefer domain tests before UI wiring.
- Preserve existing user/generated changes.
- Keep ontology, knowledge, decision, action governance, and project execution work behind contracts, proposals, connector jobs, receipts, and callbacks.
- Use existing audit and resource mutation receipt patterns for every state transition.

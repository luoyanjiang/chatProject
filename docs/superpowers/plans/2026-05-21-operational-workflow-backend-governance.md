# Operational Workflow, Backend Boundary, and Governance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Upgrade Cognitive OS from a runnable prototype into an operable workflow surface with reliable outbox execution, explicit backend resource boundaries, and channel-level permission governance.

**Architecture:** Keep the current React/Vite prototype and add focused domain modules instead of restructuring the app. Workflow reliability lives in `workflowOutbox.ts`; backend API boundaries live in a new `backendResources.ts`; governance remains in `selectors.ts` and is rendered through the existing channel smart link and connector jobs views.

**Tech Stack:** TypeScript, React 19, Vite, Vitest, local mock API snapshot.

---

### Task 1: Workflow Reliability

**Files:**
- Modify: `apps/cognitive-os/src/domain/workflowOutbox.ts`
- Modify: `apps/cognitive-os/src/domain/workflowOutbox.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/cognitive-os-mock-api-contract.md`

- [x] **Step 1: Write failing tests for retry, dead-letter, idempotency, and batch audit**

Add tests asserting that exhausted failures become `dead_letter`, retryable failures receive `nextAttemptAt`, duplicate idempotency keys are blocked by the worker, and worker runs include an `auditTrail`.

- [x] **Step 2: Run targeted tests**

Run: `npm test -- src/domain/workflowOutbox.test.ts`
Expected: FAIL because `dead_letter`, `nextAttemptAt`, duplicate guards, and `auditTrail` do not exist yet.

- [x] **Step 3: Implement minimal workflow reliability fields and helpers**

Add `dead_letter` status, structured `blockedReason`, `deadLetteredAt`, `nextAttemptAt`, `isWorkflowOutboxItemRetryable()`, `checkWorkflowOutboxIdempotency()`, and batch audit entries.

- [x] **Step 4: Re-run targeted tests**

Run: `npm test -- src/domain/workflowOutbox.test.ts`
Expected: PASS.

### Task 2: Backend API Boundary

**Files:**
- Create: `apps/cognitive-os/src/domain/backendResources.ts`
- Create: `apps/cognitive-os/src/domain/backendResources.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `docs/cognitive-os-mock-api-contract.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`

- [x] **Step 1: Write failing tests for backend resource projection**

Add tests for channels, messages, actions, knowledge packets, work orders, outbox items, worker runs, and audit events being projected into explicit backend collections with REST endpoints.

- [x] **Step 2: Run targeted tests**

Run: `npm test -- src/domain/backendResources.test.ts`
Expected: FAIL because `backendResources.ts` does not exist yet.

- [x] **Step 3: Implement backend resource catalog and projection**

Create typed resource descriptors with collection names, aggregate type names, endpoint paths, entity counts, and persistence notes.

- [x] **Step 4: Re-run targeted tests**

Run: `npm test -- src/domain/backendResources.test.ts`
Expected: PASS.

### Task 3: Permission And Approval Governance

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.ts`
- Modify: `apps/cognitive-os/src/domain/selectors.test.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `docs/ai-native-org-cognitive-os-prd.md`

- [x] **Step 1: Write failing tests for governance policy details**

Add tests for channel admin/member/AI role assignments, knowledge recommendation confirmation, cross-channel reference permissions, and high-risk approval chains.

- [x] **Step 2: Run targeted tests**

Run: `npm test -- src/domain/selectors.test.ts`
Expected: FAIL because the policy fields do not exist yet.

- [x] **Step 3: Implement governance policy fields and permission evaluation**

Extend `ChannelGovernancePolicy`, add role assignments, knowledge recommendation gates, cross-channel reference policy, approval chain rules, and `recommend_cross_channel_content` permission evaluation.

- [x] **Step 4: Re-run targeted tests**

Run: `npm test -- src/domain/selectors.test.ts`
Expected: PASS.

### Task 4: UI And Documentation Integration

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `docs/cognitive-os-mock-api-contract.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/cognitive-os-workflow-command-layer.md`

- [x] **Step 1: Show operational fields in the UI**

Render dead-letter count, next retry time, blocking reason, worker audit trail, backend resource catalog, and expanded governance sections.

- [x] **Step 2: Verify all checks**

Run: `npm test && npm run lint && npm run build`
Expected: PASS.

- [x] **Step 3: Browser validate**

Run a Playwright flow on `http://127.0.0.1:4173/` covering action approval, worker execution, backend boundary visibility, and governance visibility. Capture desktop and mobile screenshots.

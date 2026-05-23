# P11 Resource Batch Replay Observability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make idempotent backend resource batch replays visible in receipts and operations summaries.

**Architecture:** Extend resource mutation receipts with optional replay metadata. The backend duplicate-idempotency branch updates the original receipt in place with replay count and last replay details, while still avoiding business-resource replay. Worker operations sums replay counts, and the operations UI displays the replay total and per-receipt replay state.

**Tech Stack:** TypeScript, Vitest, React/Vite, Node backend service.

---

### Task 1: Backend Replay Metadata

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceMutations.ts`

- [x] **Step 1: Write failing backend test**

Extend the duplicate idempotency test so the replay response and stored receipt include `replayCount: 1`, `lastReplayedAt`, `lastReplayBatchId`, and `replayedBatchIds`.

- [x] **Step 2: Run backend test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because duplicate requests currently return the existing receipt without replay metadata.

- [x] **Step 3: Implement replay receipt update**

Add optional replay fields to `BackendResourceMutationBatchReceipt`. In the backend duplicate branch, create an updated receipt with incremented replay count and current replay metadata, persist it through `backend_resource_mutation_receipts`, and return it with `idempotentReplay: true`.

- [x] **Step 4: Run backend test to verify green**

Run: `npm test -- server/backendService.test.ts`

Expected: all backend service tests pass.

### Task 2: Operations Replay Summary

**Files:**
- Modify: `apps/cognitive-os/src/domain/workerOperations.test.ts`
- Modify: `apps/cognitive-os/src/domain/workerOperations.ts`
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Write failing operations test**

Extend the resource mutation operations test so receipts with `replayCount` contribute to `resourceMutationSummary.idempotentReplays`.

- [x] **Step 2: Implement summary field**

Add `idempotentReplays` to `ResourceMutationOperationsSummary` and sum `(receipt.replayCount ?? 0)` across receipts.

- [x] **Step 3: Render replay data in operations UI**

In the "资源写入批次" panel, show total replay hits and per-receipt replay count / last replay time.

- [x] **Step 4: Run operations tests and build**

Run: `npm test -- src/domain/workerOperations.test.ts && npm run build`

Expected: tests and build pass.

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**

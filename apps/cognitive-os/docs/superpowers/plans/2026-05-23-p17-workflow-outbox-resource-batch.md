# P17 Workflow Outbox Resource Batch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the manual `/api/workflow-outbox/run-batch` endpoint from snapshot writes to normalized resource mutation batches.

**Architecture:** Keep the local snapshot path working through `SnapshotResourceRepository`, but make the endpoint read queue items and worker runs from `CognitiveOsResourceRepository`. After running `runWorkflowOutboxWorkerBatch`, persist changed outbox items and the worker run through `runBackendResourceMutationBatch`, then store its receipt in `backend_resource_mutation_receipts`.

**Tech Stack:** TypeScript, Vitest, Node backend service, workflow outbox worker, normalized resource repository.

---

### Task 1: Manual Workflow Outbox Resource Batch

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p17-workflow-outbox-resource-batch.md`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] **Step 1: Write failing backend service test**

Add a test to `apps/cognitive-os/server/backendService.test.ts` that queues a workflow outbox item only in `MemoryResourceDatabaseAdapter`, calls `/api/workflow-outbox/run-batch`, and asserts the resource outbox item, worker run, and backend resource mutation receipt are persisted while the legacy snapshot remains unchanged.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because the endpoint currently reads and writes `WorkspaceStore` directly.

- [x] **Step 3: Implement resource batch persistence**

In `apps/cognitive-os/server/backendService.ts`, add small helper steps for workflow outbox batch persistence. The endpoint should list `workflow_outbox_items`, run the worker batch, write all returned items plus the worker run via `runBackendResourceMutationBatch`, upsert the receipt, and return the original worker result with a `receipt` field.

- [x] **Step 4: Run focused tests**

Run: `npm test -- server/backendService.test.ts server/backendWorker.test.ts`

Expected: PASS.

- [x] **Step 5: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 6: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p17-workflow-outbox-resource-batch.md apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/backendService.ts
git commit -m "Persist workflow outbox batches through resources"
```

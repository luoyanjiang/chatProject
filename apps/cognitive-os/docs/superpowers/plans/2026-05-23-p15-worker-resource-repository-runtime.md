# P15 Worker Resource Repository Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make backend worker cycles read and write through the normalized resource repository when one is configured.

**Architecture:** Keep the snapshot worker algorithm as the compatibility model, but hydrate that snapshot from `CognitiveOsResourceRepository` before processing. After processing, persist worker runtime resources back through a backend resource mutation batch instead of mutating the legacy snapshot store. The snapshot store remains the fallback path when no resource repository is supplied.

**Tech Stack:** TypeScript, Vitest, Node backend worker, normalized resource repository, backend resource mutation batch receipts.

---

### Task 1: Worker Resource Repository Runtime

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p15-worker-resource-repository-runtime.md`
- Modify: `apps/cognitive-os/server/backendWorker.test.ts`
- Modify: `apps/cognitive-os/server/backendWorker.ts`
- Modify: `apps/cognitive-os/server/nodeServer.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.ts`
- Modify: `apps/cognitive-os/src/domain/backendResourceHydration.test.ts`

- [x] **Step 1: Write the failing worker test**

Add a test to `apps/cognitive-os/server/backendWorker.test.ts` that seeds `MemoryResourceDatabaseAdapter`, queues a workflow outbox item only in the resource repository, runs `runCognitiveOsBackendWorkerCycle({ resourceRepository })`, then asserts the outbox item, worker run, backend worker cycle, and resource mutation receipt are persisted to resource tables while the legacy snapshot remains unchanged.

- [x] **Step 2: Run backend worker test to verify red**

Run: `npm test -- server/backendWorker.test.ts`

Expected: FAIL because the worker ignores `resourceRepository`, reads only `WorkspaceStore`, and reports zero processed outbox items.

- [x] **Step 3: Hydrate worker snapshots from resource repository**

In `apps/cognitive-os/server/backendWorker.ts`, add `resourceRepository?: CognitiveOsResourceRepository` to options. If provided, load mutable worker inputs from resource tables and use `hydrateSnapshotWithBackendResources` before executing the existing worker logic.

- [x] **Step 4: Persist worker outputs to resource repository**

Add a repository-backed mutation API in `apps/cognitive-os/server/backendWorker.ts`. For changed workspaces, run a backend resource mutation batch that upserts `workflow_outbox_items`, `workflow_outbox_worker_runs`, `connector_requests`, `connector_jobs`, `ideas`, `audit_events`, and `backend_worker_cycles`, then upsert the returned receipt into `backend_resource_mutation_receipts`. Only fall back to `store.putSnapshot` when no `resourceRepository` is configured.

- [x] **Step 5: Wire worker callers**

Pass `resourceRepository` into scheduled worker cycles in `apps/cognitive-os/server/nodeServer.ts` and manual backend worker runs in `apps/cognitive-os/server/backendService.ts`.

- [x] **Step 6: Run focused tests**

Run: `npm test -- server/backendWorker.test.ts server/nodeServer.test.ts server/backendService.test.ts src/domain/backendResourceHydration.test.ts`

Expected: PASS.

- [x] **Step 7: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 8: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p15-worker-resource-repository-runtime.md apps/cognitive-os/server/backendWorker.test.ts apps/cognitive-os/server/backendWorker.ts apps/cognitive-os/server/nodeServer.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/src/domain/backendResourceHydration.ts apps/cognitive-os/src/domain/backendResourceHydration.test.ts
git commit -m "Persist worker cycles through resource repository"
```

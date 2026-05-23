# P14 Node Resource Database Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the Node backend start with a memory resource-database repository so normalized resource routes can run on the resource database path, not only the legacy snapshot repository.

**Architecture:** Add a small seeding repository wrapper around `MemoryResourceDatabaseAdapter`. The wrapper lazily seeds each workspace from `WorkspaceStore` before resource reads or writes, then delegates all normalized table operations to the adapter. `startCognitiveOsServer` gets a `resourceRepositoryMode` option/env switch and passes the selected repository into `createCognitiveOsBackendService`.

**Tech Stack:** TypeScript, Vitest, Node HTTP server, in-memory resource database adapter.

---

### Task 1: Node Runtime Resource Database Mode

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p14-node-resource-database-runtime.md`
- Modify: `apps/cognitive-os/server/nodeServer.test.ts`
- Modify: `apps/cognitive-os/server/resourceDatabaseAdapter.ts`
- Modify: `apps/cognitive-os/server/nodeServer.ts`

- [x] **Step 1: Write the failing node server test**

Add a test to `apps/cognitive-os/server/nodeServer.test.ts` that starts `startCognitiveOsServer({ resourceRepositoryMode: 'memory-resource-db' })`, calls `/api/workspaces/ws-resource-db/resources/channels`, runs a resource mutation batch against a channel, and verifies the follow-up resource GET returns the updated channel from the memory resource database.

- [x] **Step 2: Run node server test to verify red**

Run: `npm test -- server/nodeServer.test.ts`

Expected: FAIL because `resourceRepositoryMode` is not defined and Node startup still always uses the snapshot-backed repository.

- [x] **Step 3: Implement lazy resource database seeding**

In `apps/cognitive-os/server/resourceDatabaseAdapter.ts`, add an exported `SnapshotSeededResourceDatabaseRepository` that implements `CognitiveOsResourceRepository`, accepts `{ adapter, store }`, calls `store.getSnapshot(workspaceId)` and `adapter.seedWorkspace(workspaceId, snapshot)` when the adapter has not been seeded for that workspace, then delegates `loadDatabase`, `list`, `get`, `upsert`, and `buildDailyPartitionKey`.

- [x] **Step 4: Wire Node runtime selection**

In `apps/cognitive-os/server/nodeServer.ts`, add `resourceRepositoryMode?: 'snapshot' | 'memory-resource-db'` to options, read `RESOURCE_REPOSITORY_MODE` from env, create `SnapshotSeededResourceDatabaseRepository` with `MemoryResourceDatabaseAdapter` when mode is `memory-resource-db`, and pass it as `resourceRepository` to `createCognitiveOsBackendService`.

- [x] **Step 5: Run node server test to verify green**

Run: `npm test -- server/nodeServer.test.ts`

Expected: PASS.

- [x] **Step 6: Run focused resource tests**

Run: `npm test -- server/resourceDatabaseAdapter.test.ts server/backendService.test.ts server/nodeServer.test.ts`

Expected: PASS.

- [x] **Step 7: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 8: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p14-node-resource-database-runtime.md apps/cognitive-os/server/nodeServer.test.ts apps/cognitive-os/server/resourceDatabaseAdapter.ts apps/cognitive-os/server/nodeServer.ts
git commit -m "Add node resource database runtime mode"
```

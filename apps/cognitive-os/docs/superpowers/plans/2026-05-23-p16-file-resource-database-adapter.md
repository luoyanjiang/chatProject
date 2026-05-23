# P16 File Resource Database Adapter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist normalized resource databases to disk so resource repository mode survives backend restarts.

**Architecture:** Extend the memory resource database adapter with a file-backed adapter that loads a JSON state file on first use and writes atomically after migrations, seeding, and mutable upserts. Node server keeps `memory-resource-db` mode but can choose file-backed storage when `resourceDatabaseFile` or `RESOURCE_DATABASE_FILE` is configured.

**Tech Stack:** TypeScript, Vitest, Node `fs/promises`, normalized resource database adapter, Node HTTP backend.

---

### Task 1: Durable Resource Database Adapter

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p16-file-resource-database-adapter.md`
- Modify: `apps/cognitive-os/server/resourceDatabaseAdapter.test.ts`
- Modify: `apps/cognitive-os/server/resourceDatabaseAdapter.ts`
- Modify: `apps/cognitive-os/server/nodeServer.test.ts`
- Modify: `apps/cognitive-os/server/nodeServer.ts`

- [x] **Step 1: Write failing adapter persistence test**

Add a test proving `FileResourceDatabaseAdapter` seeds and upserts a channel into a JSON file, then a new adapter instance reads the same workspace, migration metadata, and updated channel.

- [x] **Step 2: Write failing node restart test**

Add a Node server test that starts `memory-resource-db` mode with `resourceDatabaseFile`, mutates a channel via resource mutation batch, closes the server, starts a second server with the same file, and verifies the channel mutation is still present while the snapshot store remains unchanged.

- [x] **Step 3: Run tests to verify red**

Run: `npm test -- server/resourceDatabaseAdapter.test.ts server/nodeServer.test.ts`

Expected: FAIL because `FileResourceDatabaseAdapter` and `resourceDatabaseFile` are not implemented yet.

- [x] **Step 4: Implement file-backed adapter**

In `apps/cognitive-os/server/resourceDatabaseAdapter.ts`, make memory adapter state restorable by subclasses, then add `FileResourceDatabaseAdapter` with `filePath`, lazy JSON loading, atomic writes, and persistence after `migrate`, `seedWorkspace`, and `upsert`.

- [x] **Step 5: Wire Node file option**

In `apps/cognitive-os/server/nodeServer.ts`, add `resourceDatabaseFile?: string`, read `RESOURCE_DATABASE_FILE`, and use `FileResourceDatabaseAdapter` when `memory-resource-db` mode has a file path and no explicit adapter/repository override.

- [x] **Step 6: Run focused tests**

Run: `npm test -- server/resourceDatabaseAdapter.test.ts server/nodeServer.test.ts server/backendWorker.test.ts`

Expected: PASS.

- [x] **Step 7: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 8: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p16-file-resource-database-adapter.md apps/cognitive-os/server/resourceDatabaseAdapter.test.ts apps/cognitive-os/server/resourceDatabaseAdapter.ts apps/cognitive-os/server/nodeServer.test.ts apps/cognitive-os/server/nodeServer.ts
git commit -m "Persist resource databases to file"
```

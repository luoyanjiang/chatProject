# P13 Memory Resource Database Repository Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `MemoryResourceDatabaseAdapter` a full `CognitiveOsResourceRepository` implementation that can back normalized backend resource routes.

**Architecture:** Keep snapshot projection as the seed path, but let the memory database adapter own normalized table reads and writes after seeding. Mutable resource tables support `upsert`, generated read-model tables remain read-only, and the backend service can use this adapter through the P12 repository port.

**Tech Stack:** TypeScript, Vitest, Node backend service, in-memory normalized resource database.

---

### Task 1: Adapter Repository Port

**Files:**
- Modify: `apps/cognitive-os/server/resourceDatabaseAdapter.test.ts`
- Modify: `apps/cognitive-os/server/resourceDatabaseAdapter.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`

- [x] **Step 1: Write failing adapter test**

Add a test assigning `MemoryResourceDatabaseAdapter` to `CognitiveOsResourceRepository`, then verify `loadDatabase`, `upsert`, `get`, `list`, and `buildDailyPartitionKey`. The test should also assert generated read-model tables reject writes.

- [x] **Step 2: Run adapter test to verify red**

Run: `npm test -- server/resourceDatabaseAdapter.test.ts`

Expected: FAIL because the adapter currently lacks `loadDatabase`, `upsert`, and `buildDailyPartitionKey`.

- [x] **Step 3: Implement adapter repository methods**

Export shared resource row id / mutable table helpers from `resourceRepository.ts`. Implement the missing port methods in `MemoryResourceDatabaseAdapter`, update database `updatedAt` after writes, preserve order on update, prepend new mutable rows, and reject read-only tables.

- [x] **Step 4: Run adapter test to verify green**

Run: `npm test -- server/resourceDatabaseAdapter.test.ts`

Expected: all adapter tests pass.

### Task 2: Backend Service Uses Memory Database Adapter

**Files:**
- Modify: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write failing backend integration test**

Seed a `MemoryResourceDatabaseAdapter`, inject it into `createCognitiveOsBackendService`, call `/channels`, then run a resource mutation batch and assert the adapter table changed.

- [x] **Step 2: Run backend service test**

Run: `npm test -- server/backendService.test.ts`

Expected: PASS after Task 1; if it fails, fix only the adapter/port integration.

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**

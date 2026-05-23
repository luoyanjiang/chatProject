# P4 Backend Persistence Boundary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop backend mode from overwriting normalized resource writes with full snapshot autosaves.

**Architecture:** Keep full snapshot autosave in local mode. In backend mode, only persist UI state via `patchSnapshot`; domain data is persisted through resource APIs and command APIs.

**Tech Stack:** TypeScript, Vitest, React/Vite.

---

### Task 1: Persistence Strategy

**Files:**
- Create: `apps/cognitive-os/src/domain/workspacePersistence.ts`
- Test: `apps/cognitive-os/src/domain/workspacePersistence.test.ts`

- [x] **Step 1: Write failing tests**

Local mode should call `saveSnapshot`. Backend mode should call `patchSnapshot({ uiState })` and must not call `saveSnapshot`.

- [x] **Step 2: Implement persistence helper**

Add `persistWorkspaceSnapshot(api, apiMode, snapshot)`.

- [x] **Step 3: Run persistence tests**

Run: `npm test -- src/domain/workspacePersistence.test.ts`

### Task 2: App Autosave Boundary

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] **Step 1: Replace direct autosave**

Replace `cognitiveOsApi.saveSnapshot(snapshot)` with `persistWorkspaceSnapshot(cognitiveOsApi, cognitiveOsApiMode, snapshot)`.

- [x] **Step 2: Run targeted build**

Run: `npm test -- src/domain/workspacePersistence.test.ts && npm run build`

### Task 3: Verification And Commit

- [x] **Step 1: Run full tests**
- [x] **Step 2: Run lint**
- [x] **Step 3: Run build**
- [x] **Step 4: Commit**

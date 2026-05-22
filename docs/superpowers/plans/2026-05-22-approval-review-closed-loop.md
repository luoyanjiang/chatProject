# Approval Review Closed Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn project approval and post-launch review from backend-only capabilities into visible, operable product flows.

**Architecture:** Add a small approval workflow helper for selecting the channel administrator that can mint a scoped token, extend the backend client to request tokens, and wire project approval to use that token in backend mode. Add a refresh action in the review view that loads the post-launch review bundle from the backend and overlays it on the local projection.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, fetch-style backend API client.

---

### Task 1: Approval Token Client and Selector

**Files:**
- Create: `apps/cognitive-os/src/domain/projectApprovalFlow.ts`
- Test: `apps/cognitive-os/src/domain/projectApprovalFlow.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Test: `apps/cognitive-os/src/domain/backendApi.test.ts`

- [x] Add failing tests for selecting a channel admin approval actor and minting an admin approval token through the backend API.
- [x] Implement the selector and client method.
- [x] Verify targeted tests pass.

### Task 2: Project Package Approval UI

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add approval grant state for the selected idea/channel.
- [x] Add a PackageView action to mint a channel-admin project approval token.
- [x] Use the minted token when approving in backend mode; keep local fallback working.

### Task 3: Backend Post-launch Review Refresh

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Add backend post-launch review bundle state keyed by idea and target system.
- [x] Add a LearningLoopView action to refresh from `GET /post-launch-reviews/:ideaId`.
- [x] Render the refreshed analysis/session/intake bundle when available.

### Task 4: Verification and Commit

**Files:**
- Modify this plan as tasks complete.

- [x] Run `npm test`.
- [x] Run `npm run lint`.
- [x] Run `npm run build`.
- [x] Run browser smoke validation for project approval and review refresh controls.
- [x] Commit the completed batch.

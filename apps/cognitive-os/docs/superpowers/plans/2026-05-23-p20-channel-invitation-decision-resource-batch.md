# P20 Channel Invitation Decision Resource Batch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move channel invitation accept/reject/revoke decisions onto normalized resource reads and resource mutation batch writes.

**Architecture:** Reuse the P19 resource-hydrated channel participant snapshot for invitation decisions. Run `decideChannelMemberInvitation`, then persist the updated member, decision message, audit event, and mutation receipt through the resource repository. This completes the direct invitation lifecycle started by P19.

**Tech Stack:** TypeScript, Vitest, Node backend service, channel participant domain logic, normalized resource repository.

---

### Task 1: Invitation Decision Resource Batch

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p20-channel-invitation-decision-resource-batch.md`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] **Step 1: Write failing backend service test**

Add a test to `apps/cognitive-os/server/backendService.test.ts` that uses `MemoryResourceDatabaseAdapter`, creates a direct invitation through the invitation endpoint, accepts it through the invitation decision endpoint, and asserts the accepted member, decision message, audit event, and mutation receipt are persisted in resource tables while the legacy snapshot remains unchanged.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because the invitation decision endpoint currently reads and writes `WorkspaceStore`.

- [x] **Step 3: Implement resource-backed invitation decision persistence**

In `apps/cognitive-os/server/backendService.ts`, hydrate the invitation decision endpoint from resource tables, run `decideChannelMemberInvitation`, persist changed resources through `runBackendResourceMutationBatch`, upsert the receipt, and return the existing response shape plus `receipt`.

- [x] **Step 4: Run focused tests**

Run: `npm test -- server/backendService.test.ts src/domain/channelParticipants.test.ts`

Expected: PASS.

- [x] **Step 5: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 6: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p20-channel-invitation-decision-resource-batch.md apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/backendService.ts
git commit -m "Persist channel invitation decisions through resources"
```

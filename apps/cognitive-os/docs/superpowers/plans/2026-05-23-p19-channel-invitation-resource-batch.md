# P19 Channel Invitation Resource Batch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move direct channel member invitations onto normalized resource reads and resource mutation batch writes.

**Architecture:** Hydrate the invitation endpoint from resource tables for channels, members, messages, and audit events. Reuse `inviteHumanMemberToChannel`, then persist the changed channel, invited member, action message, audit event, and mutation receipt through the resource repository. The `SnapshotResourceRepository` fallback keeps existing snapshot-based tests compatible.

**Tech Stack:** TypeScript, Vitest, Node backend service, channel participant domain logic, normalized resource repository.

---

### Task 1: Direct Channel Invitation Resource Batch

**Files:**
- Create/modify: `apps/cognitive-os/docs/superpowers/plans/2026-05-23-p19-channel-invitation-resource-batch.md`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`

- [x] **Step 1: Write failing backend service test**

Add a test to `apps/cognitive-os/server/backendService.test.ts` that configures `MemoryResourceDatabaseAdapter`, calls the channel invitation endpoint as a channel admin, and asserts the invited member, action message, audit event, channel member count, and mutation receipt are persisted in resource tables while the legacy snapshot remains unchanged.

- [x] **Step 2: Run backend service test to verify red**

Run: `npm test -- server/backendService.test.ts`

Expected: FAIL because the endpoint currently persists direct invitations through `WorkspaceStore`.

- [x] **Step 3: Implement resource-backed invitation persistence**

In `apps/cognitive-os/server/backendService.ts`, hydrate the invitation snapshot from resource tables, run `inviteHumanMemberToChannel`, persist changed resources through `runBackendResourceMutationBatch`, upsert the receipt, and return the existing response shape plus `receipt`.

- [x] **Step 4: Run focused tests**

Run: `npm test -- server/backendService.test.ts src/domain/channelParticipants.test.ts`

Expected: PASS.

- [x] **Step 5: Run final verification**

Run: `npm test && npm run lint && npm run build`

Expected: PASS; Vite may still emit the existing chunk-size warning.

- [x] **Step 6: Commit**

Run:

```bash
git add apps/cognitive-os/docs/superpowers/plans/2026-05-23-p19-channel-invitation-resource-batch.md apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/server/backendService.ts
git commit -m "Persist channel invitations through resources"
```

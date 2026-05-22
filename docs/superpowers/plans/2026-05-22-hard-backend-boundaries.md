# Hard Backend Boundaries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the next three hard areas into real backend-owned boundaries: normalized resource writes, channel invitation lifecycle, and durable Agent Runtime run records.

**Architecture:** Extend the existing React/Vite + TypeScript backend service instead of introducing a parallel API. Keep snapshot-backed persistence for now, but expose resource-shaped write endpoints and append-only run/audit records so the later database adapter can persist the same contracts.

**Tech Stack:** TypeScript, Vitest, Node `Request`/`Response`, snapshot-backed `WorkspaceStore`, normalized `SnapshotResourceRepository`.

---

### Task 1: Resource Write API Boundary

**Files:**
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/apiContract.ts`

- [x] Write a failing backend service test for `PATCH /api/workspaces/:workspaceId/resources/channels/:channelId`.
- [x] Implement shallow patch and full upsert for native mutable resource tables.
- [x] Reject read-model/generated resource writes with a clear HTTP error.
- [x] Update API contract endpoints for generic resource create/update.

### Task 2: Channel Invitation Lifecycle

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/channelParticipants.ts`
- Modify: `apps/cognitive-os/src/domain/channelParticipants.test.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/apiContract.ts`

- [x] Add invitation status metadata to human channel members.
- [x] Write failing tests for backend invite and accept flows.
- [x] Persist invited members, action-card messages, and audit events through backend commands.
- [x] Add accept/reject decision handling for pending invitations.

### Task 3: Agent Runtime Run Records

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendResources.ts`
- Modify: `apps/cognitive-os/server/resourceRepository.ts`
- Modify: `apps/cognitive-os/server/agentRuntime.ts`
- Modify: `apps/cognitive-os/server/agentRuntime.test.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/server/apiContract.ts`

- [x] Add `AgentRuntimeRun` as an append-only backend resource.
- [x] Write failing tests that expect each successful agent task to create a run record.
- [x] Record task kind, actor, channel/idea scope, input refs, output refs, audit event id, timestamps, and status.
- [x] Expose run records through normalized resources and the agent runtime backend response.

### Verification

- [ ] `npm test -- server/backendService.test.ts server/agentRuntime.test.ts src/domain/channelParticipants.test.ts`
- [ ] `npm test`
- [ ] `npm run lint`
- [ ] `npm run build`

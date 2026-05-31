# Channel Command Execution Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the next channel command execution slice for `/idea` and `/research`, extract reusable execution helpers, and add a backend command boundary for channel slash commands.

**Architecture:** Keep command parsing in `channelWorkflowCommands.ts`, move pure local command composition into a new domain module, and keep React responsible for state application and navigation. Backend mode should prefer a single channel command endpoint so frontend command semantics do not fork from server behavior.

**Tech Stack:** TypeScript, React, Vitest, Vite, localStorage snapshot state, Node backend service.

---

### Task 1: Add `/idea` Local Execution

**Files:**
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`
- Create: `apps/cognitive-os/src/domain/channelWorkflowCommandExecutions.ts`
- Test: `apps/cognitive-os/src/domain/channelWorkflowCommandExecutions.test.ts`

- [x] Write a failing UI test that submits `/idea ROI 证据助手` and expects a channel message plus an accepted-for-research Idea row.
- [x] Write a failing domain test for building a command message and an Idea promotion patch from a payload.
- [x] Implement minimal domain helpers and wire App state updates to create the message, Idea, knowledge candidate, audit event, and Idea detail navigation.
- [x] Run `npm test -- src/App.channelSuite.test.tsx -t "executes /idea|executes /research"` and `npm test -- src/domain/channelWorkflowCommandExecutions.test.ts`.

### Task 2: Add `/research` Local Execution

**Files:**
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/domain/channelWorkflowCommandExecutions.ts`
- Test: `apps/cognitive-os/src/domain/channelWorkflowCommandExecutions.test.ts`

- [x] Write a failing UI test that submits `/research 预算委员会反证` and expects an Agent Runtime run or research action/outbox entry.
- [x] Write a failing domain test for choosing the active Idea and producing a research runtime command effect.
- [x] Implement minimal local execution by creating a message, focusing the active Idea, and reusing existing Research Playbook action/outbox creation.
- [x] Run `npm test -- src/App.channelSuite.test.tsx -t "executes /idea|executes /research"` and `npm test -- src/domain/channelWorkflowCommandExecutions.test.ts`.

### Task 3: Backend Channel Command Boundary

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.test.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Write failing backend API and service tests for `POST /api/workspaces/:workspaceId/channels/:channelId/commands`.
- [x] Implement command API client and backend route for `/idea` and `/research` using existing domain helpers.
- [x] Extend the unified backend route and App backend mode to cover `/signal`, `/decision`, and `/experiment` as the follow-on continuation.
- [x] Wire App backend mode to call the unified command endpoint for all registered channel slash commands before falling back to legacy message send.
- [x] Run targeted backend API, backend service, and App channel tests.

### Task 4: Docs And Verification

**Files:**
- Modify: `docs/cognitive-os-workflow-command-layer.md`
- Modify: `docs/cognitive-os-data-model-and-persistence.md`
- Modify: `docs/superpowers/plans/2026-05-30-channel-workflow-commands-implementation.md`

- [x] Update implementation status for `/idea`, `/research`, extracted local executor, and backend channel command endpoint.
- [x] Run `npm test`, `npm run build`, and `npm run lint` from `apps/cognitive-os`.
- [ ] Commit the verified slice.

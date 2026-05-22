# Channel Participant Governance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make channel member invitation and AI role addition real persisted channel mutations instead of temporary UI counters.

**Architecture:** Add a small domain service that creates channel members, channel activity messages, updated member counts, and audit events. Wire the existing channel header actions to this domain service and persist through the existing snapshot save flow.

**Tech Stack:** React 19, TypeScript, Vite, Vitest.

---

### Task 1: Channel Participant Mutation Domain

**Files:**
- Create: `apps/cognitive-os/src/domain/channelParticipants.ts`
- Test: `apps/cognitive-os/src/domain/channelParticipants.test.ts`

- [x] Add failing tests for inviting a human participant and adding an AI research role.
- [x] Implement deterministic member IDs, channel member counts, audit events, and activity messages.
- [x] Verify targeted tests pass.

### Task 2: Channel Workspace UI Integration

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`

- [x] Replace temporary invite counters in `ChannelsView` with parent-owned mutation handlers.
- [x] Append the created member and activity message to channel state.
- [x] Update channel member count and audit events so the change is persisted.

### Task 3: Verification and Commit

**Files:**
- Modify this plan as tasks complete.

- [x] Run `npm test`.
- [x] Run `npm run lint`.
- [x] Run `npm run build`.
- [x] Run browser smoke validation for inviting a member and adding an AI role.
- [x] Commit the completed batch.

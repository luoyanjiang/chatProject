# Channel Workflow Commands Implementation Plan

## Goal

Unify channel buttons and slash commands behind a small internal command registry. The registry should make `/signal`, `/idea`, `/research`, `/decision`, and `/experiment` deterministic enough for preview, audit, permission checks, approval routing, and outbox execution.

## Current Status

- Implemented: domain-level channel workflow command registry for `/signal`, `/idea`, `/research`, `/decision`, and `/experiment`.
- Implemented: deterministic parser and preview builder with command label, target, risk level, readiness, and summary.
- Implemented: channel composer preview panel for registered slash commands.
- Implemented: composer send button switches to command language when a registered slash command is recognized.
- Implemented: local `/signal` execution sends the channel message and creates the same manual `Signal` / audit outcome as the message action.
- Implemented: local `/decision` execution sends the channel message, creates a `decision_pending` discussion, and writes a decision block into Canvas.
- Implemented: local `/experiment` execution sends the channel message and writes the payload into the active validation List.
- Implemented: local `/idea` execution sends the channel message, confirms the generated Idea candidate into `Researching`, and writes the candidate knowledge item.
- Implemented: local `/research` execution sends the channel message and queues a `ResearchPlaybookTask` action with an `agent_run` outbox item.
- Implemented: backend mode can call `POST /api/workspaces/:workspaceId/channels/:channelId/commands` for `/idea` and `/research`, keeping the source message, derived workflow resources, and audit events inside one command boundary.
- Remaining: `/signal`, `/decision`, and `/experiment` migration to the unified backend command endpoint, plus broader risk-to-approval routing polish.

## Slices

### P3.1 Registry And Preview

Status: implemented.

Acceptance:

- The registry exposes only supported channel slash commands.
- Unknown slash commands are ignored rather than guessed.
- Registered commands produce deterministic previews.
- Empty command payloads show waiting summaries and cannot be submitted.
- Composer preview shows slash command, action label, payload, target, and risk level.

### P3.2 Command Execution

Status: partially implemented.

Acceptance:

- `/signal` creates the same domain outcome as the message action for marking a signal. Implemented for local snapshot mode; backend mode still needs the unified channel command endpoint.
- `/idea` creates a channel Idea candidate and keeps human confirmation.
- `/decision` creates or updates a focused discussion/decision artifact. Implemented for local snapshot mode as message -> `decision_pending` discussion -> Canvas decision block.
- `/experiment` writes to the selected validation List or opens a target List selection flow. Implemented for local snapshot mode as message -> validation List item.
- Repeated command execution is idempotent by command idempotency key.

### P3.3 Approval And Outbox Routing

Status: planned.

Acceptance:

- L2+ commands route through existing approval/outbox boundaries.
- `/research` creates an Agent Runtime task or research playbook task outbox item.
- Command execution writes audit events with source refs back to the originating channel message.
- Backend mode applies returned snapshots as authoritative state.

## Verification

Targeted checks:

```bash
npm test -- src/domain/channelWorkflowCommands.test.ts src/App.channelSuite.test.tsx
```

Before merge:

```bash
npm test
npm run build
npm run lint
git diff --check
```

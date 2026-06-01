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
- Implemented: local `/research` execution sends the channel message and queues a `ResearchPlaybookTask` action with an `agent_run` outbox item; L2/L3/L4 research tasks are marked `NeedsHuman`, emit a human approval outbox item, and keep the related Agent Run blocked until approval.
- Implemented: backend mode can call `POST /api/workspaces/:workspaceId/channels/:channelId/commands` for `/signal`, `/idea`, `/research`, `/decision`, and `/experiment`, keeping the source message, derived workflow resources, and audit events inside one command boundary.
- Implemented: backend command business audit events include `metadata.sourceRefs` back to the command, channel, and originating channel message.
- Implemented: AI event drawer surfaces audit `metadata.sourceRefs` as trace chips for command-derived events.
- Implemented: the operations approval queue now shows when an approval will release a blocked Agent Run, and approval/rejection updates the related outbox item through the same persisted mutation batch.
- Implemented: backend channel slash commands honor an explicit `idempotency-key` or derived command key, returning a replay receipt without duplicating messages or derived artifacts.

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

Status: implemented.

Acceptance:

- `/signal` creates the same domain outcome as the message action for marking a signal. Implemented for local snapshot mode and backend unified channel command mode.
- `/idea` creates a channel Idea candidate and keeps human confirmation.
- `/decision` creates or updates a focused discussion/decision artifact. Implemented for local snapshot mode as message -> `decision_pending` discussion -> Canvas decision block.
- `/experiment` writes to the selected validation List or opens a target List selection flow. Implemented for local snapshot mode as message -> validation List item.
- Repeated command execution is idempotent by command idempotency key. Implemented for backend unified channel commands through resource mutation replay receipts.

### P3.3 Approval And Outbox Routing

Status: implemented.

Acceptance:

- L2+ `/research` commands route through existing approval/outbox boundaries. Implemented for backend unified channel commands and the shared workflow command.
- `/research` creates an Agent Runtime task or research playbook task outbox item. Implemented.
- High-risk `/research` Agent Runs are blocked until human approval, then approval releases the related outbox item. Implemented for local state and backend resource mutation persistence.
- The operations approval queue distinguishes approvals that will release a blocked Agent Run. Implemented.
- Command execution writes audit events with source refs back to the originating channel message. Implemented for backend unified channel commands; the AI event drawer now surfaces those refs.
- Backend mode applies returned snapshots as authoritative state. Implemented for `/signal`, `/idea`, `/research`, `/decision`, and `/experiment`.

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

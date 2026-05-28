# Channel Canvas And Lists Implementation Plan

## Goal

Turn channel work artifacts from read-only template surfaces into actionable workspace objects. P2 should let a channel message become a structured List item, then let a decision become a Canvas block, while preserving source refs, audit, and backend resource persistence.

## Current Status

- Implemented: `ChannelCanvas`, `ChannelCanvasBlock`, `ChannelList`, and `ChannelListItem` snapshot/resource model.
- Implemented: Opportunity Discovery and Idea Validation template materialization.
- Implemented: split channel workspace navigation with `Canvas` and `Lists` in the tools area, lifecycle/workflow entries in a separate stage strip, and governance as its own entry.
- Implemented: message-to-experiment-list action from channel messages, including idempotent source refs, audit event, local state update, and backend resource mutation batch persistence.
- Product correction: `Canvas` and `Lists` have moved from mixed channel tabs into a dedicated channel tools area, while lifecycle/workflow entries stay in a separate stage strip. Requirements and interactions are documented in `docs/superpowers/specs/2026-05-28-channel-tools-and-lifecycle-interaction-design.md`.
- Remaining: decision-to-canvas action, rich text editing, dedicated Canvas/List command endpoints, and workflow command registry integration.

## Slices

### P2.1 Template And Read Surface

Status: implemented.

Acceptance:

- Idea Validation template creates one Canvas, two Canvas blocks, and experiment/decision Lists.
- Channel workspace shows Canvas and Lists tabs.
- UI state restores Canvas/List tab selection after reload.

### P2.2 Message To List

Status: implemented.

Acceptance:

- A channel message can be added to the active experiment tracker.
- The generated List item uses a stable id and source refs: `message:*`, `channel:*`, `list:*`, plus inherited template/idea refs.
- Repeated clicks do not create duplicates.
- Local mode persists the item in the snapshot.
- Backend mode writes `channel_list_items` and `audit_events` through resource mutation batch.

### P2.3 Decision To Canvas

Status: planned; it should open the Canvas tool surface created by the tool/stage IA split.

Acceptance:

- A discussion/decision can become a `decision` Canvas block.
- The Canvas block links back to source message/discussion/idea refs.
- Repeated actions are idempotent.
- Backend mode persists `channel_canvas_blocks` and audit events through the same resource mutation path.

## Verification

Targeted checks for each slice:

```bash
npm test -- src/domain/channelWorkArtifacts.test.ts src/domain/backendResourceMutations.test.ts src/App.channelSuite.test.tsx
npm run build
npm run lint
```

Before merge:

```bash
npm test
npm run build
npm run lint
git diff --check
```

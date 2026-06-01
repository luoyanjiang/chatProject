# Channel Canvas And Lists Implementation Plan

## Goal

Turn channel work artifacts from read-only template surfaces into actionable workspace objects. P2 should let a channel message become a structured List item, then let a decision become a Canvas block, while preserving source refs, audit, and backend resource persistence.

## Current Status

- Implemented: `ChannelCanvas`, `ChannelCanvasBlock`, `ChannelList`, and `ChannelListItem` snapshot/resource model.
- Implemented: Opportunity Discovery and Idea Validation template materialization.
- Implemented: split channel workspace navigation with `Canvas` and `Lists` in the tools area, lifecycle/workflow entries in a separate stage strip, and governance as its own entry.
- Implemented: message-to-List action from channel messages, including target List selection, idempotent source refs, audit event, local state update, and backend command persistence.
- Implemented: discussion-to-Canvas action through a dedicated backend command endpoint, with idempotent source refs, audit event, local state update, and backend snapshot authority.
- Implemented: lightweight Canvas block formatting toolbar for bold, italic, bullet list, and todo list Markdown shortcuts.
- Implemented: backend mode persists manual List/List item/Canvas block creation, inline List title/List item/Canvas title/Canvas block edits, and List item/Canvas block deletion through generic resource calls while keeping the local editing surface optimistic.
- Product correction: `Canvas` and `Lists` have moved from mixed channel tabs into a dedicated channel tools area, while lifecycle/workflow entries stay in a separate stage strip. Requirements and interactions are documented in `docs/superpowers/specs/2026-05-28-channel-tools-and-lifecycle-interaction-design.md`.
- Remaining: collaborative cursor/conflict handling for rich text editing.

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

- A channel message can be added to a selected channel List.
- The generated List item uses a stable id and source refs: `message:*`, `channel:*`, `list:*`, plus inherited template/idea refs.
- Repeated clicks do not create duplicates.
- Local mode persists the item in the snapshot.
- Backend mode writes `channel_list_items` and `audit_events` through `POST /channels/:channelId/lists/:listId/items/from-message`.
- Backend responses apply the returned snapshot as the authoritative state and keep the user in the Lists editing surface.

### P2.3 Decision To Canvas

Status: implemented; discussion cards can write an idempotent `decision` block into the Slack-like Canvas surface.

Acceptance:

- A discussion/decision can become a `decision` Canvas block.
- The Canvas block links back to source message/discussion/idea refs.
- Repeated actions are idempotent.
- Backend mode writes `channel_canvas_blocks` and `audit_events` through `POST /channels/:channelId/canvases/:canvasId/blocks/from-discussion`.
- Backend responses apply the returned snapshot as the authoritative state and keep the user in the Canvas editing surface.

### P2.4 Canvas Editing Polish

Status: implemented for lightweight formatting and backend resource persistence; collaborative cursor/conflict handling remains future work.

Acceptance:

- Selecting a Canvas block exposes compact formatting controls.
- Bold, italic, bullet list, and todo list controls update the block body with Markdown-compatible shortcuts.
- The toolbar stays scoped to the selected block and preserves the inline document editing surface.
- Backend mode persists Canvas/List object creation, inline edits, and Canvas block/List item deletion through `PUT`/`PATCH`/`DELETE /resources/channel_canvases|channel_canvas_blocks|channel_lists|channel_list_items/:id`.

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

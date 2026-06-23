# Channel Workbench UX Design

## Purpose

SignalHub has strong individual surfaces for discussion, Canvas documents, Lists, Workflow, Inbox, and Huddle notes, but the user experience still behaves like separate tools placed in tabs. A real Slack/Notion-style operating rhythm needs a channel home that helps users start from work intent, move across tools without losing context, and understand what needs attention next.

This design defines Channel Workbench V1: an operational channel overview and a set of end-to-end user experience cases for workflow creation/editing/publishing, document editing, List editing, discussion collaboration, and Huddle follow-up. It is intentionally scoped to SignalHub-owned projections and interaction surfaces. It does not turn SignalHub into OntoCore, DeliveryHub, AgentHub, or a canonical knowledge system.

## Benchmark Framing

The target is not to copy Slack or Notion one-to-one. The useful benchmark pattern is:

- Slack Canvas, Lists, Workflow Builder, Huddles, and Activity work because users can start from channel context and keep moving without manually reconstructing provenance.
- Notion pages and databases work because documents, structured records, comments, views, templates, and version history are all close to the work object.
- SignalHub should combine those strengths with NexaOS-specific context: source refs, Agent usage, opportunity framing, governance, and handoff intent.

Reference surfaces:

- Slack Canvas, Lists, Workflow Builder, Huddles, and channel activity patterns.
- Notion pages, databases, comments, sharing/permissions, templates, and version/history patterns.
- SignalHub boundaries in `docs/signalhub-requirements/13-slack-gap-product-plan.md`.

## Product Goal

Make a channel feel like a workbench rather than a chat room plus tabs.

The first screen for a channel should answer:

- What is happening now?
- What needs my attention?
- Which documents, Lists, workflows, and Huddle notes matter?
- What can I start from here?
- What changed since I last visited?

## Non-Goals

- Do not implement canonical ontology, official knowledge, Decision truth, or action permission truth.
- Do not own DeliveryHub project/task execution truth.
- Do not own Agent runtime, registry, model routing, credentials, or evaluation truth.
- Do not implement scanner crawling internals.
- Do not build a standalone Notion clone or a separate workflow product.

## Primary Personas

### Channel Owner

Owns channel health, common workflows, source quality, member participation, and follow-up routing.

Needs:

- See important work without opening every tab.
- Keep channel docs, Lists, workflows, and Huddle outputs organized.
- Publish and update workflows safely.
- Spot unresolved comments, blocked runs, stale Lists, and missing evidence.

### Workflow Builder

Creates repeatable processes from discussion, documents, Lists, and Huddle notes.

Needs:

- Start from context instead of a blank builder.
- Edit steps visually and safely.
- Test before publishing.
- Understand permissions, approvals, external actions, and source refs.

### Contributor

Uses workflows, edits documents, updates List items, joins discussions, and attends Huddles.

Needs:

- Find what to do next quickly.
- Submit workflow forms and see status.
- Edit docs and Lists without losing source context.
- See where decisions and follow-ups landed.

## V1 Product Shape

### 1. Channel Workbench Overview

Add a channel overview surface that appears before or alongside existing tabs. It should not replace Discussion, Canvas, Lists, Workflow, or Huddle views. It should route into them.

Core regions:

- **Attention Strip:** unresolved comments, pending workflow approvals, waiting external receipts, failed runs, high-risk governance findings, and pending Huddle follow-ups.
- **Work Starters:** create Canvas, create List, create workflow from template, start Huddle note, run common workflow.
- **Recent Work:** recently updated Canvas documents, active Lists, recent workflow runs, recent Huddle notes.
- **Pinned Operating Objects:** pinned docs, pinned Lists, critical workflows, channel governance links.
- **Context Health:** source coverage, reused sources, external/Agent/knowledge context cues, stale work, missing owners.

Layout principles:

- Dense but scannable.
- No marketing hero.
- Cards are for individual work objects, not page sections.
- Every object has a clear primary action and a provenance/status line.
- The overview should show enough to decide where to go, not replace the underlying tool.

### 2. Workflow Builder Experience

Workflow Builder should support two modes:

- **Guided mode:** template-first creation from channel context.
- **Layout mode:** visual editing for order, branches, checkpoints, and external actions.

Required V1 improvements:

- Start workflow from message/thread/List item/document/Huddle note.
- Preserve source refs from the starting object.
- Show a source context card in the builder.
- Show publish checklist: trigger, steps, test run, permissions, approval, external actions, source refs.
- Support edit-as-draft for published workflows.
- Show version summary before publishing updates.
- Show run status chain after use.

Drag/drop expectations for later implementation:

- Drag steps to reorder.
- Drag a step onto a branch lane.
- Prevent invalid drops with inline explanation.
- Show variable dependency impact when moving or deleting a step.
- Keep keyboard-accessible alternatives for all drag actions.

### 3. Document Editing Experience

Canvas documents should feel closer to a Notion page and Slack Canvas hybrid.

Required V1 improvements:

- Make document actions visible from the overview: open, continue editing, review comments, inspect sources.
- Keep source summary compact in document chrome, but avoid adding more micro-cues unless tied to action.
- Improve block operations around real workflows: drag blocks, multi-select, insert List view, write Agent output, comment, restore version.
- Route Huddle notes and workflow outputs into document blocks with clear source refs.
- Keep document sharing and permissions close to the document header.

### 4. List Editing Experience

Lists should feel like lightweight channel databases, not only tables.

Required V1 improvements:

- Show active Lists in the overview with row counts, open items, due items, comments, and saved view summary.
- Make List item detail a first-class collaboration object: fields, comments, source refs, related docs, workflow entry.
- Improve field/view editing around real use cases: add field, reorder columns, save view, switch table/board, filter, sort.
- Support moving from a List item into workflow creation.

Drag/drop expectations for later implementation:

- Reorder columns.
- Reorder rows where ordering is meaningful.
- Drag board cards between statuses when board view exists.
- Keep all drag operations reversible or confirm destructive state changes.

### 5. Discussion And Huddle Experience

Discussion remains the raw signal layer. The overview should show what discussion generated, not replace the conversation.

Required V1 improvements:

- Let users create documents, List items, workflow drafts, and Huddle notes from messages/threads.
- Show thread follow-ups and unresolved decisions in attention.
- After a Huddle, generate a follow-up card with notes, decisions, tasks, source refs, and conversion actions.
- Route Huddle outputs into Canvas/List/Workflow without manual copy-paste.

## End-To-End UX Cases

### Case A: Create And Publish A Workflow From Discussion

User goal: turn a recurring ROI evidence request into an approved channel workflow.

Steps:

1. User opens channel overview and sees a recent risk thread.
2. User opens the thread and chooses "Create workflow from thread".
3. Builder opens with thread source context preserved.
4. User chooses a template: collect form, generate document section, request approval, send reminder.
5. User edits trigger to List item status change.
6. User adds form questions.
7. User adds Agent draft step.
8. User adds document write step.
9. User adds approval checkpoint.
10. User runs test.
11. User reviews publish checklist.
12. User publishes.

Expected UX:

- User never manually copies thread links.
- Builder shows where outputs will be written.
- Publish checklist makes risk visible before commit.
- Published workflow appears in overview common workflows.

Bad UX signals:

- User must leave the channel and reconstruct context.
- Builder opens blank without source refs.
- Test run result is not visible before publish.
- Approval or external action state is hidden.

### Case B: Edit A Published Workflow With Drag Layout

User goal: change a published workflow into a branched flow.

Steps:

1. User opens overview workflow card.
2. User selects "Edit draft copy".
3. User drags Agent summary step before approval.
4. User creates a high-risk branch.
5. User drags approval checkpoint into the high-risk lane.
6. User deletes an old reminder step.
7. Builder shows affected variables and downstream outputs.
8. User runs test.
9. User reviews version diff.
10. User publishes update.

Expected UX:

- Published version stays stable until update is published.
- Drag actions show legal drop targets.
- Invalid drops are blocked with a short reason.
- Version summary explains behavioral changes.

Bad UX signals:

- Dragging silently changes semantics.
- Deleting a step breaks variables without explanation.
- User cannot compare current published version and draft update.

### Case C: Use A Published Workflow As A Contributor

User goal: submit a structured request and follow the result.

Steps:

1. User opens overview and sees common workflow "Submit ROI evidence request".
2. User starts it from the card.
3. User fills form.
4. User submits.
5. Channel receives a compact run receipt.
6. Inbox shows the user's pending follow-up if one exists.
7. Workflow writes a draft block to a Canvas document after approval.
8. User opens the created document block.

Expected UX:

- User sees run status immediately.
- Follow-up action is linked to document/List output.
- Errors route to Inbox/attention with a repair path.

Bad UX signals:

- Submit disappears without a status.
- User cannot tell who is blocking approval.
- Generated output is hard to find.

### Case D: Build A Validation Document

User goal: assemble a validation document from discussion, List items, Agent output, and Huddle notes.

Steps:

1. User opens overview recent documents.
2. User opens validation Canvas.
3. User inserts a List view block.
4. User drags sections into a new order.
5. User asks Agent to draft a risk section.
6. User accepts Agent output into the document.
7. User comments on a paragraph and mentions teammate.
8. User checks version history.
9. User restores a previous version if needed.
10. User shares read-only externally.

Expected UX:

- Document editing keeps source context visible but not noisy.
- Block operations are discoverable.
- Comments and discussion are connected.
- Version restore is visible and reversible.

Bad UX signals:

- User cannot drag/move blocks confidently.
- List embed is just a static link.
- Comments are hidden behind too many panels.

### Case E: Operate A Channel List Like A Database

User goal: manage opportunity evidence through structured views.

Steps:

1. User opens overview active List.
2. User adds fields: stage, risk, owner, due date, tags.
3. User reorders columns.
4. User filters high-risk items.
5. User saves a view.
6. User switches to board view.
7. User drags item to a new status.
8. User opens item detail.
9. User adds comment and source refs.
10. User creates workflow from item.

Expected UX:

- Field and view operations feel local to the List.
- Saved view state is clear.
- Detail panel preserves collaboration context.
- Workflow creation inherits the item source context.

Bad UX signals:

- Field editing requires heavy modal flow for simple changes.
- Saved views are invisible or hard to reset.
- Item comments feel disconnected from channel discussion.

### Case F: Huddle To Follow-Up Work

User goal: turn a quick discussion into durable follow-up.

Steps:

1. User starts Huddle from a thread.
2. Huddle note captures summary, decisions, risks, and tasks.
3. User ends Huddle.
4. Overview shows a Huddle follow-up card.
5. User converts decisions to document blocks.
6. User converts tasks to List items.
7. User creates workflow draft for recurring follow-up.
8. User checks the follow-up card is resolved.

Expected UX:

- Huddle output lands in the channel workbench.
- Conversion actions preserve source refs.
- User can clear the follow-up once artifacts are created.

Bad UX signals:

- Notes become an isolated artifact.
- User must manually recreate tasks and decisions.
- There is no record connecting meeting to work outputs.

## Information Architecture

V1 should add or repurpose a channel tab for overview. Preferred label: `工作台`.

Recommended tab order:

1. 工作台
2. 讨论
3. 文档
4. Lists
5. 每日洞察
6. Idea 池
7. 频道治理

The overview should route into existing surfaces instead of duplicating their full UI.

## Component Boundaries

New or changed modules should stay focused:

- `ChannelWorkbenchOverview.tsx`: page composition for overview sections.
- `channelWorkbenchModel.ts`: pure selectors for attention items, recent work, common workflows, and work starters.
- `ChannelWorkbenchOverview.test.tsx`: component behavior and routing assertions.
- `channelWorkbenchModel.test.ts`: pure model tests.
- Existing `ChannelsView.tsx`: route overview tab to the new component with narrow props.
- Existing `workspaceNavigation.ts`: add or rename tab metadata for `工作台`.

Avoid putting the overview model directly into `ChannelsView.tsx`.

## Data Flow

Inputs should come from existing channel workspace state:

- Channel messages and threads.
- Canvas documents and blocks.
- Lists and List items.
- Workflow drafts, runs, templates, and outbox items.
- Huddle notes or huddle-derived source refs if already present in local state.
- Audit events and Inbox model outputs where available.

V1 should not add persistence schema unless a user action needs it. Most overview cards are projections.

## UX Improvement Backlog

### P0: First Implementation Batch

- Add channel `工作台` tab and overview route.
- Show attention strip with unresolved comments, pending approvals, failed/waiting workflow runs, and Huddle follow-ups when available.
- Show work starters: create Canvas, create List, create workflow, start Huddle note.
- Show recent documents and active Lists with counts/status.
- Show common workflows and recent runs.
- Route every overview card into the existing detailed surface.

### P1: Workflow Builder Experience

- Start workflow from message/thread/List item/document/Huddle note.
- Show source context card in Builder.
- Add publish checklist with test run, permissions, approvals, external actions, and source refs.
- Add edit-as-draft flow for published workflows.
- Add visual drag layout for steps and branches.

### P1: Document And List Editing

- Improve document block drag/multi-select/slash insertion.
- Embed List views in documents as live views.
- Improve List field and saved-view editing.
- Add board drag interactions for List status fields.
- Add "create workflow from List item" entry.

### P1: Huddle Follow-Up

- Add Huddle follow-up card in overview.
- Convert Huddle decisions to document blocks.
- Convert Huddle tasks to List items.
- Generate workflow draft from Huddle recurring action.

## Acceptance Criteria For P0

- Channel has a visible `工作台` overview entry.
- Opening a channel lands on or can easily reach the workbench.
- Overview shows at least four sections: attention, work starters, recent documents/Lists, workflow status.
- Clicking a document card opens Canvas.
- Clicking a List card opens Lists.
- Clicking a workflow card opens workflow dashboard or builder.
- Work starters call existing create actions.
- Existing Discussion, Canvas, Lists, Workflow, Inbox behavior remains intact.
- Overview model is covered by pure unit tests.
- Overview UI is covered by integration/component tests.
- The implementation does not touch unrelated source-summary micro-cues unless routing needs them.

## Testing Strategy

Use TDD when implementation begins.

Focused tests:

- `channelWorkbenchModel.test.ts`: selectors for attention, recent docs, Lists, workflow status, huddle follow-ups.
- `ChannelWorkbenchOverview.test.tsx`: renders sections, empty states, action buttons, routing callbacks.
- `App.slackCanvasListIntegration.test.tsx` or channel suite test: tab routing from workbench into Canvas/List/Workflow.
- Existing workflow, document, and List tests should remain green.

Full verification before commit:

```bash
git diff --check
npm run build
npm run lint
npm test
```

## Open Design Decisions

The implementation plan should make these choices explicitly:

- Whether `工作台` replaces the current default `讨论` tab or is added before it while preserving existing default behavior.
- Whether workflow cards route to the existing dashboard, the builder, or a compact run detail first.
- Whether Huddle follow-up cards are derived from existing huddle notes or introduced as a new projection.

For V1, prefer projection-only and route to existing surfaces rather than adding new durable objects.

## Spec Self-Review

- Placeholder scan: no placeholders remain.
- Internal consistency: V1 is an overview/routing/projection layer; P1 covers deeper editor changes.
- Scope check: this is large but decomposed into a P0 implementation batch plus follow-up phases.
- Ambiguity check: P0 avoids new persistence and focuses on SignalHub-owned projections and existing create/open actions.

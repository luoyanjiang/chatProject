# SignalHub Top Vendor Gap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the highest-value SignalHub gaps against Slack, Notion, Microsoft Teams/Loop, Glean, and Confluence while preserving SignalHub's ownership boundaries in NexaOS.

**Architecture:** SignalHub remains the collaboration and context projection surface. It owns user-facing queues, channel conversations, document/List collaboration, workflow authoring, Agent usage surfaces, local receipts, and audit trails; OntoCore, DeliveryHub, AgentHub, and external scanners keep canonical semantic, delivery, runtime, and crawler truth. Work proceeds in narrow, tested batches that improve one interaction surface or backend contract at a time.

**Tech Stack:** Vite, React, TypeScript, Vitest, Node backend, Postgres resource repository, Redis optional webhook idempotency, Jira/Generic connector adapters, AgentHub/OntoCore contracts.

---

## Benchmark Sources

- Slack official help: Canvas, Lists, Workflow Builder, AI search, huddles, channel management, data management for Canvas/Lists, retention, audit and discovery.
- Notion official help and Academy: pages, databases, comments, inbox/notifications, forms, automations, wikis/verified pages, Enterprise Search, AI connectors, custom agents.
- Microsoft official support: Teams channels/chat/meetings and Loop components/workspaces.
- Glean docs: connectors, permissions, knowledge graph, enterprise search, Assistant, agent routing.
- Atlassian docs: Confluence pages, whiteboards, databases, smart links, analytics, AI, permissions.

## SignalHub Scope

SignalHub should implement:

- Low-noise collaboration UI: channel-first navigation, right-side panels, tabs, folded detail, queue badges based on unresolved work.
- Collaboration objects: messages, threads, Canvas documents, Lists, comments, versions, local receipts, source refs, and audit events.
- Context hub projections: topic/domain/opportunity views that connect SignalHub records with external references without copying external truth.
- Embedded Agent surfaces: invoke AgentHub from messages, threads, documents, Lists, and workflow steps; render replies, citations, actions, HITL cards, and feedback.
- Workflow authoring and operations: templates, test runs, managers, version diff, activity log, retry, connector receipts.
- Enterprise readiness surfaces: retention policy projection, audit export, DLP/discovery findings, external member boundaries, operator health.

SignalHub must not implement:

- OntoCore canonical ontology, official knowledge, memory, Opportunity/Decision truth, or action policy truth.
- DeliveryHub project/task/release/incident execution truth.
- AgentHub canonical runtime, model routing, tool credentials, agent lifecycle, or evaluation truth.
- Scanner crawling/extraction service internals.
- NotebookLM-style source-grounded research notebook. SignalHub should provide embedded invocation and collaboration surfaces; deep research belongs in AgentHub.

## File Structure For Planned Work

- `docs/signalhub-requirements/13-slack-gap-product-plan.md`: product baseline and current capability roadmap.
- `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`: this executable plan.
- `docs/nexaos-triad-docker-service-dependencies.md`: triad integration shared Docker/service dependency guide.
- `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`: channel document shell, side panels, Canvas/Lists controls.
- `apps/cognitive-os/src/components/ChannelCanvasDocumentComments.tsx`: document comment queue rendering and actions.
- `apps/cognitive-os/src/components/ChannelListsSurface.tsx`, `ChannelListTable.tsx`, `ChannelListDialogs.tsx`: List object and table interaction surfaces.
- `apps/cognitive-os/src/components/SignalHubSearchView.tsx`, `apps/cognitive-os/src/domain/signalHubSearch.ts`: search and answer trace surface.
- `apps/cognitive-os/src/components/SignalHubInboxView.tsx`, `signalHubInboxModel.ts`: activity queue and notification triage.
- `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`, `SignalHubWorkflowDashboard.tsx`: workflow authoring and operations.
- `apps/cognitive-os/src/components/AgentMarketplaceView.tsx`, `AgentManagementView.tsx`, `ChannelMessageBubble.tsx`: embedded Agent usage, feedback, and card surfaces.
- `apps/cognitive-os/server/*`: backend API, Postgres repository, workers, connectors, webhook handlers.

## Batch Roadmap

| Batch | Priority | Outcome | Primary Tests |
| --- | --- | --- | --- |
| B1 Document attention and queue polish | P0 | Comments/annotations behave like a task queue, not a noisy archive | `src/App.slackCanvasListIntegration.test.tsx`, `src/components/ChannelCanvasDocumentComments.test.tsx` |
| B2 List item detail and discussion depth | P0 | Lists become collaboration objects with detail drawer, comments, source refs, and saved views | `src/components/ChannelList*.test.tsx`, `src/App.channelSuite.test.tsx` |
| B3 Search and answer trust trace | P0 | Search answers expose source quality, missing sources, permissions, and action follow-ups | `src/domain/signalHubSearch.test.ts`, `src/components/SignalHubSearchView.test.tsx` |
| B4 Inbox and low-noise activity routing | P0 | Mentions, thread replies, document comments, List assignments, Agent/HITL requests and connector failures converge into one triage queue | `src/components/signalHubInboxModel.test.ts`, `src/App.slackAssistantPopoverIntegration.test.tsx` |
| B5 Workflow templates, test run, managers, version diff | P1 | Workflow authoring approaches Slack Workflow Builder maturity without hiding execution risk | `src/App.slackWorkflowHuddleIntegration.test.tsx`, domain workflow draft tests |
| B6 Embedded AgentHub usage and feedback | P1 | Agents are used in-channel and in-document with citations, HITL, follow-up, and SignalHub-local feedback | `src/App.channelSuite.test.tsx`, Agent usage domain tests |
| B7 Governance and enterprise controls | P0/P1 | Audit/export, retention, DLP/discovery findings, external member boundaries, and operator health are visible and actionable | `src/domain/channelWorkArtifactGovernance.test.ts`, `src/App.channelSuite.test.tsx`, backend tests |
| B8 Meeting/huddle sedimentation | P1 | Meeting notes, decisions, action items, source refs, and follow-up drafts are produced without owning audio/video transport | `src/App.slackWorkflowHuddleIntegration.test.tsx`, huddle domain tests |

## Task 1: Document Attention Badge Completion

**Status:** Completed on `main` before this plan was written. Keep this task as the documented baseline for B1 document attention behavior.

**Goal:** The document side-panel comments tab should represent unresolved work only. Resolved comment archives remain accessible inside the comment drawer but do not inflate top-level attention.

**Files:**
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`
- Modify: `docs/signalhub-requirements/13-slack-gap-product-plan.md`

- [x] **Step 1: Write the failing integration test**

Add an assertion after resolving a document comment while one block comment remains unresolved:

```tsx
const documentAssistantPanel = screen.getByRole('complementary', { name: '文档辅助栏' });
expect(within(documentAssistantPanel).getByRole('tab', { name: /评论\s*1/ })).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because the tab still exposes total comments as `评论2`.

- [x] **Step 3: Implement the minimal UI change**

In `ChannelCanvasSurface.tsx`, derive the unresolved count:

```tsx
const activeCanvasOpenCommentCount = activeCanvasComments.filter((comment) => comment.status !== 'resolved').length;
```

Render the side panel comments badge with that count:

```tsx
评论
<span>{activeCanvasOpenCommentCount}</span>
```

- [x] **Step 4: Update product doc**

In `docs/signalhub-requirements/13-slack-gap-product-plan.md`, state that the auxiliary comments entry displays unresolved count only, while resolved/all archives remain inside the comment drawer.

- [x] **Step 5: Verify GREEN and commit**

Run:

```bash
npm test -- --run src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasSurface.tsx docs/signalhub-requirements/13-slack-gap-product-plan.md
git commit -m "feat: show open document comment count"
```

## Task 2: List Item Detail Drawer And Comments

**Goal:** Lists should move closer to Slack Lists and Notion databases by making each item a collaboration object with detail, comments, source refs, and assignment state.

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelListsSurface.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelListTable.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelListDialogs.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: existing or new `apps/cognitive-os/src/components/ChannelListTable.test.tsx`

- [x] **Step 1: Write failing tests**

Cover these behaviors:

```tsx
it('opens a compact List item detail drawer with source refs and comments', async () => {
  // render a channel list with one item that has sourceRefs
  // click the item title
  // expect a detail drawer/region named /List item detail/
  // expect the source ref preview, comment composer, and field values
});

it('adds a List item comment without replacing field editing', async () => {
  // open detail drawer
  // type a comment
  // submit
  // expect the comment to appear and fields to stay editable
});
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/ChannelListTable.test.tsx
```

Expected: FAIL because there is no item detail drawer/comment composer.

- [x] **Step 3: Implement minimal domain shape**

Add optional comments to the List item type:

```ts
comments?: Array<{
  id: string;
  authorLabel?: string;
  createdAt: string;
  text: string;
}>;
```

- [x] **Step 4: Implement detail drawer**

Open the drawer from the item title, show title, source refs, fields, comments, and a compact composer. Keep the drawer as a side panel or modal, not an inline expansion that makes the table jump.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm test -- --run src/components/ChannelListTable.test.tsx
npm run build
npm run lint
```

Commit:

```bash
git add apps/cognitive-os/src/components/ChannelListsSurface.tsx apps/cognitive-os/src/components/ChannelListTable.tsx apps/cognitive-os/src/components/ChannelListDialogs.tsx apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/components/ChannelListTable.test.tsx
git commit -m "feat: add list item detail comments"
```

## Task 3: Saved List Views And Low-Noise Filters

**Goal:** Lists should support saved table views so users can switch between active work, review queue, owners, dates, and archived states without rebuilding filters.

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelListsSurface.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelListTable.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/src/components/ChannelListTable.test.tsx`

- [x] **Step 1: Write failing tests**

```tsx
it('switches between saved List views without losing field edits', async () => {
  // create two saved views: Active and Review
  // select Review
  // edit a field
  // return to Active
  // expect field state to persist
});
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/ChannelListTable.test.tsx
```

- [x] **Step 3: Add saved view type**

Add a `views` array and `activeViewId` to the List model with filter metadata held locally in SignalHub.

- [x] **Step 4: Render compact view tabs**

Use segmented tabs above the table. Do not create nested cards or marketing-style panels.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm test -- --run src/components/ChannelListTable.test.tsx
npm run build
npm run lint
```

Commit:

```bash
git add apps/cognitive-os/src/components/ChannelListsSurface.tsx apps/cognitive-os/src/components/ChannelListTable.tsx apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/components/ChannelListTable.test.tsx
git commit -m "feat: add saved list views"
```

## Task 4: Search Answer Trust Trace Upgrade

**Goal:** Search answers should match Glean/Notion/Slack AI trust patterns: citations, permission scope, omitted visible candidates, missing source reasons, and recommended next actions.

**Files:**
- Modify: `apps/cognitive-os/src/domain/signalHubSearch.ts`
- Modify: `apps/cognitive-os/src/domain/signalHubSearch.test.ts`
- Modify: `apps/cognitive-os/src/components/SignalHubSearchView.tsx`

- [x] **Step 1: Write failing domain tests**

```ts
it('summarizes cited, omitted, and missing search evidence in the answer trace', () => {
  // build visible records with mixed citation quality
  // call answer builder
  // expect cited count, omitted visible count, permission scope, and missing-source reason labels
});
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/signalHubSearch.test.ts
```

- [x] **Step 3: Extend trace model**

Add fields for `omittedVisibleCandidateCount`, `missingSourceReasons`, `permissionScopeSummary`, and `citationQuality`.

- [x] **Step 4: Render compact trace disclosure**

Render summary by default and full trace inside a collapsible panel. Keep actions as semantic buttons: insert into document, create List item, create opportunity draft.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm test -- --run src/domain/signalHubSearch.test.ts
npm run build
npm run lint
```

Commit:

```bash
git add apps/cognitive-os/src/domain/signalHubSearch.ts apps/cognitive-os/src/domain/signalHubSearch.test.ts apps/cognitive-os/src/components/SignalHubSearchView.tsx
git commit -m "feat: show search answer trust trace"
```

## Task 5: Unified Activity Queue Deepening

**Goal:** SignalHub Inbox should become the low-noise activity surface for mentions, thread replies, document comments, List assignments, Agent HITL requests, connector failures, and governance findings.

**Files:**
- Modify: `apps/cognitive-os/src/components/signalHubInboxModel.ts`
- Modify: `apps/cognitive-os/src/components/signalHubInboxModel.test.ts`
- Modify: `apps/cognitive-os/src/components/SignalHubInboxView.tsx`

- [x] **Step 1: Write failing model tests**

```ts
it('prioritizes unresolved document comments and Agent HITL requests over archive events', () => {
  // provide inbox source objects with resolved and unresolved items
  // expect only unresolved or waiting-user-action entries in default queue
});
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/signalHubInboxModel.test.ts
```

- [x] **Step 3: Implement source adapters**

Add source-specific adapters for document comments, List assignments, Agent HITL, and connector failures. Keep resolved/archived objects available in filters, not the default queue.

- [x] **Step 4: Render compact source/action rows**

Rows should show source, status, risk, primary action, and a short receipt. Use filters and collapsible detail for secondary metadata.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm test -- --run src/components/signalHubInboxModel.test.ts
npm run build
npm run lint
```

Commit:

```bash
git add apps/cognitive-os/src/components/signalHubInboxModel.ts apps/cognitive-os/src/components/signalHubInboxModel.test.ts apps/cognitive-os/src/components/SignalHubInboxView.tsx
git commit -m "feat: deepen signalhub activity queue"
```

## Task 6: Workflow Template And Test Run Maturity

**Goal:** Workflow Builder should approach Slack Workflow Builder maturity with templates, test run sandbox, manager visibility, and version change review.

**Files:**
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
- Modify: `apps/cognitive-os/src/domain/channelWorkflowDrafts.ts`
- Modify: `apps/cognitive-os/src/domain/channelWorkflowDrafts.test.ts`
- Test: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`

- [x] **Step 1: Write failing tests**

Cover template selection, test-run dry result, manager-only publish action, and version summary.

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/App.slackWorkflowHuddleIntegration.test.tsx
npm test -- --run src/domain/channelWorkflowDrafts.test.ts
```

- [x] **Step 3: Implement template metadata and test run state**

Store template id, owner, manager ids, version summary, and dry-run results on SignalHub-local workflow drafts/runs.

- [x] **Step 4: Render compact controls**

Use tabs, segmented controls, and drawers. Avoid permanent side-by-side panels that overload the workspace.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm run build
npm run lint
npm test
```

Commit:

```bash
git add apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx apps/cognitive-os/src/domain/channelWorkflowDrafts.ts apps/cognitive-os/src/domain/channelWorkflowDrafts.test.ts apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx
git commit -m "feat: mature workflow templates and test runs"
```

## Task 7: Embedded AgentHub Usage And Feedback

**Goal:** AgentHub should be experienced inside SignalHub conversation/document/List contexts through trigger cards, cited replies, HITL actions, follow-ups, and SignalHub-local feedback.

**Files:**
- Modify: `docs/contracts/agenthub-conversation-loop-v1.md`
- Modify: `apps/cognitive-os/src/components/ChannelMessageBubble.tsx`
- Modify: `apps/cognitive-os/src/components/AgentMarketplaceView.tsx`
- Modify: `apps/cognitive-os/src/domain/agentUsage.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] **Slice 1: Channel AgentHub reply feedback projection**

Channel Agent output cards now record SignalHub-local feedback and recommendation projections alongside audit events. The card keeps the feedback controls folded by default, shows inline receipt states after evaluate/recommend/improvement actions, and preserves source refs including channel, message, and AgentHub execution refs when present.

- [x] **Slice 2: Document and List context Agent feedback receipts**

Document Agent output cards now show in-card feedback/recommendation/improvement receipts after user action. List item detail drawers expose a quiet `Ask Agent` entry that opens a compact Agent card only on demand, carries `list:*`, `list-item:*`, and inherited source refs, and keeps feedback controls folded until requested.

- [x] **Slice 3: AgentHub reply actions and persisted feedback projections**

Spec:

- `execution.replied.data.actions[]` stays a neutral machine schema from AgentHub, but SignalHub renders those actions inside the Agent output card's compact suggested-action row so the reply behaves like one collaboration card, not a detached transport receipt.
- The same reply may still expose thread follow-up and HITL controls around the card when `sourceRefs` or `human_input` workflow actions require them.
- Feedback, recommendation, and improvement actions remain SignalHub-local projections. In backend mode they must call SignalHub's local feedback/recommendation command endpoints and persist audit events; they must not mutate AgentHub registry, runtime, model routing, or evaluation truth.

AgentHub reply workflow actions now render inside the compact Agent output card and dispatch supported SignalHub-local actions from that card. Channel Agent feedback, recommendation, and improvement flows now call the backend command API in backend mode while preserving local optimistic projections and audit events.

- [x] **Step 1: Write failing integration tests**

Cover message shortcut trigger, Agent reply card with citations/actions, HITL decision button, follow-up reply, and local feedback capture.

Added an App channel-suite integration test for an AgentHub reply card that keeps citations/source refs visible, writes the reply into a channel document from the in-card action, and records SignalHub-local feedback/recommendation projections. Existing targeted tests cover selected-message trigger, HITL decision submission, and AgentHub follow-up reply mode.

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/App.channelSuite.test.tsx -t "AgentHub|agent"
```

- [x] **Step 3: Implement SignalHub-owned UI state**

Persist only local projection, trigger request, feedback, recommendation, and receipt records. Do not write AgentHub runtime truth directly.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/contracts/agenthub-conversation-loop-v1.md apps/cognitive-os/src/components/ChannelMessageBubble.tsx apps/cognitive-os/src/components/AgentMarketplaceView.tsx apps/cognitive-os/src/domain/agentUsage.ts apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "feat: deepen embedded agenthub usage"
```

Verified with `npm test -- --run src/App.channelSuite.test.tsx -t "AgentHub|agent"`, `npm run build`, `npm run lint`, and full `npm test` after preserving AgentHub/citation refs through message-derived document and List artifacts.

## Task 8: Enterprise Governance And Export Hardening

**Goal:** Governance should move beyond local findings into operator-ready retention, legal hold, audit export, DLP/discovery triage, and external member boundary views.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelWorkArtifactGovernance.ts`
- Modify: `apps/cognitive-os/src/domain/workerGovernanceOperations.ts`
- Modify: `apps/cognitive-os/src/components/SettingsAuditPanel.tsx`
- Modify: `apps/cognitive-os/src/components/GovernanceAuditTracePanel.tsx`
- Test: `apps/cognitive-os/src/domain/channelWorkArtifactGovernance.test.ts`

- [x] **Step 1: Write failing governance tests**

Cover retention category, legal hold flag, DLP/discovery severity, export eligibility, and recommended action.

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelWorkArtifactGovernance.test.ts
```

- [x] **Step 3: Add governance metadata**

Keep metadata as SignalHub-local operator projection. Do not claim canonical legal hold or enterprise DLP ownership unless an external system returns a receipt.

- [x] **Step 4: Render operator triage**

Use compact tables, filters, and drawers. Show counts by severity and action; keep raw metadata folded.

- [x] **Step 5: Verify and commit**

Run:

```bash
npm run build
npm run lint
npm test
```

Commit:

```bash
git add apps/cognitive-os/src/domain/channelWorkArtifactGovernance.ts apps/cognitive-os/src/domain/workerGovernanceOperations.ts apps/cognitive-os/src/components/SettingsAuditPanel.tsx apps/cognitive-os/src/components/GovernanceAuditTracePanel.tsx apps/cognitive-os/src/domain/channelWorkArtifactGovernance.test.ts
git commit -m "feat: harden governance export triage"
```

Slice 1 adds SignalHub-local governance metadata for `retentionCategory`, `legalHoldRecommended`, and `exportEligibility`; propagates it into worker operations summaries; and renders compact operator triage in `GovernanceAuditTracePanel` without repeating raw metadata JSON in the generic audit list.

Verified with `npm test -- --run src/domain/channelWorkArtifactGovernance.test.ts src/domain/workerOperations.test.ts src/components/GovernanceAuditTracePanel.test.tsx`, `npm run build`, `npm run lint`, and full `npm test`.

Slice 2 adds Settings audit export filters for work artifact governance `exportEligibility` and `legalHoldRecommended`, so operators can narrow Canvas/List governance export previews before exporting audit JSON.

Verified with `npm test -- --run src/domain/channelWorkArtifactGovernance.test.ts src/domain/workerOperations.test.ts src/components/GovernanceAuditTracePanel.test.tsx src/components/SettingsAuditPanel.test.tsx`.

## Task 9: Huddle Sedimentation Tabs And Source Trace

**Goal:** Huddle notes should behave like Slack/Teams meeting follow-up sediment rather than a dense note dump. SignalHub owns the post-meeting collaboration surface only: summary, decisions, follow-up actions, source refs, and conversion receipts. Audio/video transport and canonical meeting recordings remain outside SignalHub.

**Interaction spec:**
- Keep the Huddle note card compact: summary is always visible; detail groups move into in-card tabs.
- Default tab is `跟进`: action recommendations, todos, and risks for immediate work.
- Secondary tab is `决策`: agenda, decisions, and opportunity leads.
- Source tab is `来源`: folded message/channel refs, shown only when the user asks for trace.
- CTAs remain semantic and local: generate List items or opportunity drafts from the visible note; no raw transport controls.

**Files:**
- Modify: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`
- Test: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.test.tsx`

- [x] **Step 1: Write failing component test**

Cover the default low-noise tab state and source trace expansion:

```tsx
expect(screen.getByRole('tab', { name: /跟进/ })).toHaveAttribute('aria-selected', 'true');
expect(screen.queryByText('message:message-1')).toBeNull();
await userEvent.click(screen.getByRole('tab', { name: /来源/ }));
expect(screen.getByText('message:message-1')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/SignalHubHuddleNotesView.test.tsx
```

- [x] **Step 3: Implement compact in-card tabs**

Use a small tablist per Huddle note. Keep summary and conversion CTAs outside the tabpanel; move action/decision/source groups into tabpanels.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/components/SignalHubHuddleNotesView.test.tsx
npm test -- --run src/App.channelSuite.test.tsx src/App.slackHuddlesWorkspaceIntegration.test.tsx src/App.slackHeaderHuddleIntegration.test.tsx src/App.slackWorkflowHuddleIntegration.test.tsx -t "Huddle|huddle|会议记录"
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/App.css apps/cognitive-os/src/App.channelSuite.test.tsx apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx apps/cognitive-os/src/components/SignalHubHuddleNotesView.test.tsx
git commit -m "Improve huddle note sedimentation tabs"
```

Slice 1 adds compact in-card Huddle note tabs: `跟进` remains the default for action recommendations, todos, and risks; `决策` unfolds agenda, decisions, and opportunity leads; `来源` shows channel/message refs only on demand.

Verified with `npm test -- --run src/components/SignalHubHuddleNotesView.test.tsx`, `npm test -- --run src/App.channelSuite.test.tsx src/App.slackHuddlesWorkspaceIntegration.test.tsx src/App.slackHeaderHuddleIntegration.test.tsx src/App.slackWorkflowHuddleIntegration.test.tsx -t "Huddle|huddle|会议记录"`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.

## Task 10: Huddle Follow-Up Draft Preview

**Goal:** Huddle notes should produce a compact follow-up draft that can be reviewed before a human posts it back to the channel. This keeps SignalHub aligned with Slack/Teams meeting recap workflows while avoiding automatic message sends or ownership of meeting transport.

**Interaction spec:**
- Add a semantic `生成跟进草稿` CTA on each Huddle note card.
- Draft content is SignalHub-local and derived from the note summary, first decision, first action recommendation or todo, and folded source refs.
- Render the draft as a compact preview/receipt inside the card, not a modal and not a new full-page editor.
- Do not persist or send the draft in this slice; future slices can route it through channel composer or approval.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelHuddleNotes.ts`
- Modify: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`
- Test: `apps/cognitive-os/src/domain/channelHuddleNotes.test.ts`
- Test: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.test.tsx`

- [x] **Step 1: Write failing domain and component tests**

Cover deterministic draft construction and the in-card preview:

```tsx
await userEvent.click(screen.getByRole('button', { name: '生成跟进草稿' }));
expect(screen.getByText('跟进草稿')).toBeTruthy();
expect(screen.getByText(/下一步/)).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelHuddleNotes.test.ts src/components/SignalHubHuddleNotesView.test.tsx
```

- [x] **Step 3: Implement draft builder and compact preview**

Add a pure builder in the Huddle domain module and keep component state local to generated previews. Show source count rather than expanding refs by default.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelHuddleNotes.test.ts src/components/SignalHubHuddleNotesView.test.tsx
npm test -- --run src/App.channelSuite.test.tsx -t "creates Huddle meeting notes"
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelHuddleNotes.ts apps/cognitive-os/src/domain/channelHuddleNotes.test.ts apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx apps/cognitive-os/src/components/SignalHubHuddleNotesView.test.tsx apps/cognitive-os/src/App.css
git commit -m "Add huddle follow-up draft preview"
```

Slice 1 adds a SignalHub-local Huddle follow-up draft builder and in-card preview. The preview is derived from summary, decision, next step, and folded source refs; it is not sent or persisted in this slice.

Verified with `npm test -- --run src/domain/channelHuddleNotes.test.ts src/components/SignalHubHuddleNotesView.test.tsx`, `npm test -- --run src/App.channelSuite.test.tsx -t "creates Huddle meeting notes"`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.

## Task 11: Huddle Follow-Up Draft To Channel Composer

**Goal:** Huddle follow-up drafts should be reusable in the channel conversation without automatic sending. SignalHub owns the collaboration handoff: a human can review a generated recap draft in Huddles, insert it into the channel composer, edit it, and then decide whether to send.

**Interaction spec:**
- After `生成跟进草稿`, show a secondary CTA `插入频道输入框`.
- Clicking it switches to the current channel discussion and fills the composer with the draft body.
- The draft remains editable and is not sent until the user clicks `发送`.
- The handoff is transient UI state, not a persisted message or audit event in this slice.

**Files:**
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
- Modify: `apps/cognitive-os/src/app/AppSignalHubRoutes.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubHuddlesView.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`
- Test: `apps/cognitive-os/src/App.slackHuddlesWorkspaceIntegration.test.tsx`

- [x] **Step 1: Write failing integration test**

Cover the Huddles workspace path:

```tsx
await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '生成跟进草稿' }));
await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '插入频道输入框' }));
const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
expect(composer).toHaveTextContent('下一步：');
expect(screen.queryByText(/已发送/)).toBeNull();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx
```

- [x] **Step 3: Implement transient composer draft bridge**

Use a narrow pending-draft object in `App`. Huddles creates the pending draft and navigates to channel discussion. `ChannelsView` consumes it once into the internal rich-text composer and acknowledges consumption.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx
npm test -- --run src/App.channelSuite.test.tsx -t "creates Huddle meeting notes"
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/App.tsx apps/cognitive-os/src/app/AppChannelsRoute.tsx apps/cognitive-os/src/app/AppSignalHubRoutes.tsx apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/components/SignalHubHuddlesView.tsx apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx apps/cognitive-os/src/App.slackHuddlesWorkspaceIntegration.test.tsx
git commit -m "Insert huddle follow-up drafts into channel composer"
```

Slice 2 adds a transient Huddle follow-up draft handoff from the generated draft preview into the channel composer. It switches to the channel discussion, fills the editable rich-text input, and does not send or persist a message until the human clicks `发送`.

Verified with `npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx`, `npm test -- --run src/App.channelSuite.test.tsx -t "creates Huddle meeting notes"`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.

## Task 12: Huddle Follow-Up Message Source Refs

**Goal:** When a human sends an inserted Huddle follow-up draft, the resulting channel message should keep a compact provenance trail. This makes Huddle sedimentation searchable and auditable without auto-sending or creating a separate official knowledge record.

**Interaction spec:**
- The draft still lands in the normal editable channel composer.
- When the user clicks `发送`, the message is a normal human channel message.
- The message carries `sourceRefs` from the Huddle follow-up draft, including `huddle-note:<noteId>` and the original channel/message refs.
- Source refs stay machine-readable metadata; the composer UI does not add visible technical source text.

**Files:**
- Modify: `apps/cognitive-os/src/App.slackHuddlesWorkspaceIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/domain/channelWorkspaceSelectors.ts`
- Test: `apps/cognitive-os/src/domain/selectors.test.ts`
- Modify: `apps/cognitive-os/src/app/appChannelMessageSendActions.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Test: `apps/cognitive-os/server/backendService.test.ts`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubHuddlesView.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`

- [x] **Step 1: Write failing integration test**

Cover the generated Huddle draft path:

```tsx
await userEvent.click(within(huddlesWorkspace).getByRole('button', { name: '插入频道输入框' }));
await userEvent.click(within(screen.getByRole('group', { name: '消息发送控制' })).getByRole('button', { name: /发送/ }));
expect(savedMessage.sourceRefs).toEqual(expect.arrayContaining([expect.stringMatching(/^huddle-note:/)]));
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx
```

- [x] **Step 3: Implement source-ref handoff**

Extend the pending composer draft with source refs. Keep the refs in component state until submit, pass them through `onSendMessage`, and persist them through local compose and backend resource create paths.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx
npm test -- --run src/domain/selectors.test.ts -t "composeChannelMessage"
npm test -- --run server/backendService.test.ts -t "persists channel messages through the backend command boundary"
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/App.slackHuddlesWorkspaceIntegration.test.tsx apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/domain/channelWorkspaceSelectors.ts apps/cognitive-os/src/domain/selectors.test.ts apps/cognitive-os/src/app/appChannelMessageSendActions.ts apps/cognitive-os/src/domain/backendApi.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/backendService.test.ts apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/components/SignalHubHuddlesView.tsx apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx
git commit -m "Preserve huddle follow-up source refs on send"
```

Slice 3 preserves Huddle follow-up source refs when an inserted draft is sent as a normal human channel message. The metadata remains machine-readable on `ChannelMessage.sourceRefs` and flows through both local compose and backend resource create paths.

Verified with `npm test -- --run src/App.slackHuddlesWorkspaceIntegration.test.tsx`, `npm test -- --run src/domain/selectors.test.ts -t "composeChannelMessage"`, `npm test -- --run server/backendService.test.ts -t "persists channel messages through the backend command boundary"`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.

## Task 13: Document Backlinks Compact Trace

**Goal:** Close a Notion/Confluence document-context gap by showing where the current SignalHub document is referenced from other channel documents. SignalHub owns this as collaboration/source projection metadata; it does not promote the document into OntoCore official knowledge.

**Interaction spec:**
- When another document block has `sourceRefs` containing `canvas:<activeCanvasId>`, the active document header shows a compact `被引用` section.
- The section lists source document title, block title, and a short preview of the referring block.
- Clicking an item opens the referring document tab and focuses the exact referring block.
- If there are no backlinks, no empty panel is shown.
- Technical `sourceRefs` stay hidden unless the user opens evidence/source tooling.

**Files:**
- Add: `apps/cognitive-os/src/domain/channelCanvasBacklinks.ts`
- Test: `apps/cognitive-os/src/domain/channelCanvasBacklinks.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(buildChannelCanvasBacklinks({ canvasId, canvases, blocks })).toEqual([
  expect.objectContaining({ canvasTitle: '竞品分析', blockTitle: '引用验证文档' }),
]);
```

Integration:

```tsx
expect(await screen.findByRole('region', { name: 'Idea 验证文档 反向链接' })).toBeTruthy();
await userEvent.click(within(backlinks).getByRole('button', { name: /竞品分析/ }));
expect(await within(canvasAction).findByText('已定位引用块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasBacklinks.test.ts src/App.slackCanvasListIntegration.test.tsx
```

- [x] **Step 3: Implement backlink projection and compact UI**

Add a pure backlink projection helper. Render the result inside `ChannelCanvasDocumentArticle`, pass a semantic `onOpenBacklink` callback from `ChannelCanvasSurface`, and use existing block focus behavior after switching tabs.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasBacklinks.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasBacklinks.ts apps/cognitive-os/src/domain/channelCanvasBacklinks.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx apps/cognitive-os/src/components/ChannelCanvasSurface.tsx apps/cognitive-os/src/App.css
git commit -m "Add compact document backlinks"
```

## Task 14: Workflow Dashboard Filter Summary

**Goal:** Continue B5 Workflow Builder maturity by making saved workflow filters behave like Slack activity filters: visible when active, compact, resettable, and low-noise. This only changes SignalHub dashboard presentation; workflow runtime, triggers, managers, and execution contracts stay unchanged.

**Interaction spec:**
- When any saved-workflow dashboard filter is active (`负责人`, `触发器`, `状态`, `可见范围`), show a compact `筛选中` summary above the saved workflow list.
- The summary lists only active filters using human labels and shows matched count versus total saved workflows.
- The summary includes `清空工作流筛选`, which resets all four filters, clears stale selection if needed, and returns the list to all saved workflows.
- If active filters produce zero saved workflows, the empty state points to the same visible clear action so the user does not need to hunt through four selects.
- No runtime data, workflow run status, or external receipt semantics change.

**Files:**
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing component test**

Component:

```tsx
expect(screen.queryByRole('status', { name: '工作流筛选摘要' })).toBeNull();
await userEvent.selectOptions(within(dashboard).getByLabelText('负责人'), 'member-sales-owner');
expect(await screen.findByRole('status', { name: '工作流筛选摘要' })).toHaveTextContent('筛选中');
await userEvent.click(screen.getByRole('button', { name: '清空工作流筛选' }));
expect(screen.queryByRole('status', { name: '工作流筛选摘要' })).toBeNull();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
```

- [x] **Step 3: Implement compact summary and reset action**

Add derived labels for active owner/trigger/status/visibility filters, a reset helper, and one compact status row reused by the zero-result state.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx apps/cognitive-os/src/App.css
git commit -m "Add workflow dashboard filter summary"
```

## Task 15: Workflow Version Details Disclosure

**Goal:** Continue B5 Workflow Builder maturity by turning the existing version summary into a low-noise review affordance. The Dashboard should keep version history compact by default, but let managers inspect changed fields, step/source deltas, trigger change, and previous save time before editing or duplicating a workflow. This remains a SignalHub-local review surface; rollback and canonical workflow history are not added in this slice.

**Interaction spec:**
- The Workflow Dashboard operator panel continues to show only `版本摘要` by default.
- If `versionSummary` exists, the version card includes a compact `查看版本变化` toggle.
- Opening it reveals a small details region for the selected workflow with changed field labels, step delta, source-ref delta, trigger change state, and previous version timestamp.
- Closing it collapses details without changing workflow selection, runtime state, or draft data.
- Raw internal field names are translated into user-facing labels where known.

**Files:**
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing component test**

Component:

```tsx
expect(within(details).queryByRole('region', { name: '每日销售摘要 版本变化' })).toBeNull();
await userEvent.click(within(details).getByRole('button', { name: '查看版本变化' }));
expect(within(details).getByRole('region', { name: '每日销售摘要 版本变化' })).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
```

- [x] **Step 3: Implement disclosure and readable field labels**

Add local disclosure state to `SignalHubWorkflowDashboard`, translate known `versionSummary.changedFields`, and render compact details inside the version card only after the user opens it.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx apps/cognitive-os/src/App.css
git commit -m "Add workflow version detail disclosure"
```

## Task 16: Workflow Manager Action Guard

**Goal:** Continue B5 Workflow Builder maturity by making manager-only actions explicit. Today non-managers can read the manager reason, but the destructive management action disappears. The Dashboard should show a disabled, compact action with the permission reason so users understand the workflow is governed by managers without gaining any new capability.

**Interaction spec:**
- For active workflows, managers still see enabled `禁用工作流`.
- For active workflows where the current actor is not allowed by `buildChannelWorkflowManagerDecision`, show disabled `禁用工作流（无权限）`.
- Keep the existing manager reason visible in the operator panel.
- Do not call `onDisableWorkflow` from the disabled action.
- Do not change domain permission decisions, draft status, runtime execution, or approval semantics.

**Files:**
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx`
- Modify: `apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing component test**

Component:

```tsx
const disabledAction = within(details).getByRole('button', { name: '禁用工作流（无权限）' });
expect(disabledAction).toBeDisabled();
expect(within(details).getByText('只能由创建者或频道管理员管理此工作流。')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
```

- [x] **Step 3: Implement disabled manager action**

Render the disabled action only for active, not locally disabled workflows where the manager decision denies management. Keep enabled manager behavior unchanged.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/components/SignalHubWorkflowDashboard.test.tsx apps/cognitive-os/src/components/SignalHubWorkflowDashboard.tsx
git commit -m "Show workflow manager action guard"
```

## Task 17: Document Source Summary Disclosure

**Goal:** Continue B9 document context parity by showing a compact, on-demand summary of what the current SignalHub document cites. Notion and Confluence make page context easy to inspect without exposing raw ids; SignalHub should do the same for document block `sourceRefs` while keeping source truth external and avoiding NotebookLM-style research notebook scope.

**Interaction spec:**
- If the active document's blocks contain `sourceRefs`, show a compact collapsed disclosure above the blocks.
- The disclosure summary reads `引用来源 N`, where `N` is the number of unique source refs across active document blocks.
- Expanding the disclosure shows grouped source categories such as `消息`, `文档`, `Agent`, `List`, `频道`, `知识`, `外部`, and `其他`.
- Each group shows count and the first block title that cites that category, without rendering raw `sourceRefs`.
- Hide the disclosure when no block-level sources exist.
- Do not change source persistence, OntoCore knowledge ownership, search ranking, evidence workbench behavior, or document editing semantics.

**Files:**
- Add: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Test: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(buildChannelCanvasSourceSummary({ blocks })).toEqual(
  expect.objectContaining({
    totalRefs: 4,
    groups: expect.arrayContaining([
      expect.objectContaining({ label: '消息', count: 1 }),
      expect.objectContaining({ label: 'Agent', count: 1 }),
    ]),
  }),
);
```

Integration:

```tsx
const sources = await screen.findByRole('group', { name: 'Idea 验证文档 引用来源' });
expect(within(sources).getByText('引用来源 3')).toBeTruthy();
await userEvent.click(within(sources).getByText('引用来源 3'));
expect(within(sources).getByText('消息')).toBeTruthy();
expect(within(sources).queryByText('message:message-sales-source-summary')).toBeNull();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

- [x] **Step 3: Implement source summary projection and disclosure UI**

Add a pure source-summary helper that dedupes refs by exact value, groups refs by stable prefix, and carries only group labels, counts, and citing block titles to the UI. Render a compact native disclosure in `ChannelCanvasDocumentArticle` and pass the active document block summary from `ChannelCanvasSurface`.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx apps/cognitive-os/src/components/ChannelCanvasSurface.tsx apps/cognitive-os/src/App.css
git commit -m "Show document source summary disclosure"
```

## Task 18: Document Source Summary Focus Action

**Goal:** Continue B9 document context parity by making the compact source summary actionable. Users should be able to expand `引用来源`, click a source category, and jump to the first document block that cites that category without exposing raw `sourceRefs` or changing evidence persistence.

**Interaction spec:**
- Source summary group cards render as compact buttons only when an `onFocusSourceGroup` callback is available.
- Clicking a group focuses the first block that cites that source category and shows `已定位引用来源块`.
- Cards remain visually compact and grouped inside the existing collapsed disclosure.
- If a group has no focusable block id, it remains a non-interactive summary card.
- Do not change source grouping semantics, source persistence, evidence workbench behavior, or OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.groups.find((group) => group.kind === 'message')?.blockIds).toEqual(['block-message-agent']);
```

Integration:

```tsx
await userEvent.click(within(sources).getByRole('button', { name: /消息.*验证假设/ }));
expect(await within(canvasAction).findByText('已定位引用来源块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

- [x] **Step 3: Implement source group focus action**

Extend source summary groups with ordered `blockIds`, render interactive cards as buttons when focus is available, and call existing Canvas block focus behavior with a source-specific status message.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx apps/cognitive-os/src/components/ChannelCanvasSurface.tsx apps/cognitive-os/src/App.css
git commit -m "Focus document blocks from source summary"
```

## Task 19: Document Source Health Cue

**Goal:** Continue B9 document context parity by surfacing whether a sourced document still has blocks with no source refs. This mirrors Notion/Confluence-style page context confidence without turning SignalHub into canonical knowledge or a research notebook.

**Interaction spec:**
- Extend the source summary domain projection with `blockCount`, `unsourcedBlockCount`, and compact unsourced block titles.
- When a document already has source refs and also has unsourced blocks, show a small `待补来源 N` cue inside the existing `引用来源` disclosure summary.
- Expanding the disclosure shows a compact non-interactive card for `待补来源` with the first unsourced block titles.
- If there are no source refs at all, preserve the existing hidden disclosure behavior to avoid noisy empty-state warnings.
- Do not change source persistence, evidence workbench behavior, block editing, search ranking, or OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.unsourcedBlockCount).toBe(1);
expect(summary.unsourcedBlockTitles).toEqual(['待补来源']);
```

Integration:

```tsx
expect(within(sources).getByText('待补来源 1')).toBeTruthy();
await userEvent.click(within(sources).getByText('引用来源 2'));
expect(within(sources).getByText('引用块：待补来源')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

- [x] **Step 3: Implement source health cue**

Add unsourced block summary fields to the source-summary projection and render the cue only when `totalRefs > 0 && unsourcedBlockCount > 0`.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx apps/cognitive-os/src/App.css
git commit -m "Show document source health cue"
```

## Task 20: Document Unsourced Block Focus Action

**Goal:** Continue B9 document context parity by making the `待补来源` health cue actionable. Users should be able to jump from the source-health card to the first unsourced block, preserving the compact disclosure pattern and avoiding automatic source creation.

**Interaction spec:**
- Extend the source summary domain projection with ordered `unsourcedBlockIds`.
- Render the `待补来源` card as a compact button only when a focus callback and at least one unsourced block id exist.
- Clicking it focuses the first unsourced block and shows `已定位待补来源块`.
- Keep the card non-interactive when no focusable unsourced block id is available.
- Do not change evidence persistence, source generation, evidence workbench behavior, search ranking, or OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasSurface.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.unsourcedBlockIds).toEqual(['block-unsourced']);
```

Integration:

```tsx
await userEvent.click(within(sources).getByRole('button', { name: /待补来源.*待补来源/ }));
expect(await within(canvasAction).findByText('已定位待补来源块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

- [x] **Step 3: Implement unsourced block focus action**

Carry unsourced block ids through the domain projection, render the pending-source card as a button when focus is available, and call existing Canvas block focus behavior with a pending-source-specific status.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx apps/cognitive-os/src/components/ChannelCanvasSurface.tsx
git commit -m "Focus unsourced document blocks from source health"
```

## Task 21: Document Source Coverage Cue

**Goal:** Continue B9 document context parity by showing how many document blocks already carry source references. The cue should help users judge source coverage at a glance without creating sources, changing evidence persistence, or claiming OntoCore knowledge ownership.

**Interaction spec:**
- Extend the source summary domain projection with `sourcedBlockCount`.
- When a document has at least one source ref, show a compact `覆盖 X/Y 块` cue inside the existing `引用来源` disclosure summary.
- Count each block at most once, even if it has multiple source refs.
- Preserve the existing hidden disclosure behavior for documents with no source refs.
- Do not change source persistence, evidence workbench behavior, block editing, search ranking, or OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.sourcedBlockCount).toBe(3);
```

Integration:

```tsx
expect(within(sources).getByText('覆盖 2/3 块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because `sourcedBlockCount` and the compact coverage cue do not exist yet.

- [x] **Step 3: Implement source coverage cue**

Count source-backed blocks in `buildChannelCanvasSourceSummary` when a block has at least one non-empty source ref, return `sourcedBlockCount`, and render `覆盖 X/Y 块` inside the source-summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source coverage cue"
```

## Task 22: Document Source Summary Overflow Cue

**Goal:** Continue B9 document context parity by making compact source-summary cards honest when more citing or unsourced blocks exist than the card title preview can show.

**Interaction spec:**
- Extend each source summary group with `blockOverflowCount`.
- Extend the pending-source summary with `unsourcedBlockOverflowCount`.
- Count overflow against the same `blockTitleLimit` used for compact previews.
- Render a compact `另 N 个块` cue in source group cards and the `待补来源` card when overflow exists.
- Keep the source summary disclosure hidden when the document has no source refs.
- Do not render raw `sourceRefs`, create evidence, change block editing, or claim OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.groups.find((group) => group.kind === 'message')?.blockOverflowCount).toBe(1);
expect(summary.unsourcedBlockOverflowCount).toBe(1);
```

Integration:

```tsx
expect(within(sources).getByText('另 1 个块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because overflow counts and compact overflow cue rendering do not exist yet.

- [x] **Step 3: Implement overflow cues**

Calculate overflow counts after applying `blockTitleLimit`, return them from the domain projection, and render `另 N 个块` only when the corresponding overflow count is greater than zero.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source summary overflow"
```

## Task 23: Document Complete Source Coverage Cue

**Goal:** Continue B9 document context parity by making the compact source summary show when all visible document blocks already have source references.

**Interaction spec:**
- Extend the source summary domain projection with `sourceCoverageStatus: 'empty' | 'partial' | 'complete'`.
- Mark coverage as `complete` only when the document has at least one block and every block has at least one non-empty source ref.
- Keep the existing hidden disclosure behavior for `empty` source coverage.
- Render a compact `来源完整` cue inside the existing `引用来源` summary when coverage is complete.
- Continue showing `待补来源 N` instead of `来源完整` for partial coverage.
- Do not create evidence, alter source persistence, render raw `sourceRefs`, or claim OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.sourceCoverageStatus).toBe('complete');
```

Integration:

```tsx
expect(within(sources).getByText('来源完整')).toBeTruthy();
expect(within(sources).queryByText(/待补来源/)).toBeNull();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because coverage status and complete coverage cue do not exist yet.

- [x] **Step 3: Implement complete coverage cue**

Return `sourceCoverageStatus` from `buildChannelCanvasSourceSummary` and render `来源完整` only when the status is `complete`.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show complete document source coverage"
```

## Task 24: Document Source Context Count Cue

**Goal:** Continue B9 document context parity by exposing how many source context categories are represented while the source summary remains collapsed.

**Interaction spec:**
- Extend the source summary domain projection with `sourceContextCount`.
- Count source context categories from rendered source summary groups, not raw ref count.
- Render a compact `上下文 N 类` cue inside the existing `引用来源` summary when source refs exist.
- Keep grouped source cards as the expanded detail and continue hiding raw `sourceRefs`.
- Do not create evidence, alter source persistence, change search ranking, or claim OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.sourceContextCount).toBe(5);
```

Integration:

```tsx
expect(within(sources).getByText('上下文 3 类')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because `sourceContextCount` and the compact context-count cue do not exist yet.

- [x] **Step 3: Implement source context count cue**

Return `sourceContextCount` from `buildChannelCanvasSourceSummary` using the final grouped source contexts and render `上下文 N 类` in the collapsed summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source context count"
```

## Task 25: Document Source Context Label Preview

**Goal:** Continue B9 document context parity by previewing which source context categories are represented before the user expands the source summary.

**Interaction spec:**
- Extend the source summary domain projection with compact `sourceContextLabels` and `sourceContextOverflowCount`.
- Derive labels from the ordered source summary groups, not raw source refs.
- Show up to 3 context labels in the collapsed summary, for example `消息、文档、Agent`.
- If more context labels exist than the compact preview shows, append `等 N 类`.
- Keep expanded grouped source cards as the detailed view.
- Do not render raw `sourceRefs`, create evidence, alter source persistence, or claim OntoCore knowledge ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.sourceContextLabels).toEqual(['消息', '文档', 'List']);
expect(summary.sourceContextOverflowCount).toBe(2);
```

Integration:

```tsx
expect(within(sources).getByText('消息、文档、Agent')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because context labels and compact label preview do not exist yet.

- [x] **Step 3: Implement source context label preview**

Return `sourceContextLabels` and `sourceContextOverflowCount` from the final grouped context list, and render the labels in the collapsed source-summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Preview document source context labels"
```

## Task 26: Agent Source Context Cue

**Goal:** Continue B9 document context parity by making Agent-derived document sources visible in the compact source summary without exposing raw runtime refs.

**Interaction spec:**
- Extend the source summary domain projection with `hasAgentSourceContext`.
- Derive the flag from ordered source summary groups, not from UI string matching.
- Render `含 Agent 输出` in the collapsed source summary when Agent source context exists.
- Keep expanded cards grouped by source context and continue hiding raw `sourceRefs`.
- Do not alter AgentHub runtime truth, feedback records, source persistence, or OntoCore ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.hasAgentSourceContext).toBe(true);
```

Integration:

```tsx
expect(within(sources).getByText('含 Agent 输出')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because the Agent context flag and compact cue do not exist yet.

- [x] **Step 3: Implement Agent source cue**

Return `hasAgentSourceContext` from the grouped source context kinds and render `含 Agent 输出` in the collapsed source-summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source governance cues"
```

## Task 27: External Source Context Cue

**Goal:** Continue B9 document context parity by surfacing when a document includes external scanner/file/url-derived context.

**Interaction spec:**
- Extend the source summary domain projection with `hasExternalSourceContext`.
- Derive the flag from grouped source contexts, including external scanner digest refs.
- Render `含外部来源` in the collapsed source summary when external context exists.
- Keep external source identifiers hidden unless the user opens governed details elsewhere.
- Do not implement scanner internals, change legal review flow, or copy external truth into SignalHub.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.hasExternalSourceContext).toBe(true);
```

Integration:

```tsx
expect(within(sources).getByText('含外部来源')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because the external context flag and compact cue do not exist yet.

- [x] **Step 3: Implement external source cue**

Return `hasExternalSourceContext` from the grouped source context kinds and render `含外部来源` in the collapsed source-summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source governance cues"
```

## Task 28: Knowledge Source Context Cue

**Goal:** Continue B9 document context parity by surfacing knowledge/OntoCore reference context without implying SignalHub owns official knowledge truth.

**Interaction spec:**
- Extend the source summary domain projection with `hasKnowledgeSourceContext`.
- Derive the flag from grouped source contexts for `knowledge:`, `ontology:`, and `ontocore:` refs.
- Render `含知识引用` in the collapsed source summary when knowledge context exists.
- Keep raw refs hidden and keep the cue framed as a document source-context hint.
- Do not promote document content into official knowledge or change OntoCore ownership boundaries.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain and integration tests**

Domain:

```ts
expect(summary.hasKnowledgeSourceContext).toBe(true);
```

Integration:

```tsx
expect(within(sources).getByText('含知识引用')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because the knowledge context flag and compact cue do not exist yet.

- [x] **Step 3: Implement knowledge source cue**

Return `hasKnowledgeSourceContext` from the grouped source context kinds and render `含知识引用` in the collapsed source-summary metadata.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source governance cues"
```

## Task 29: Source Group Block Count Projection

**Goal:** Continue B9 document context parity by making each grouped source context report how many document blocks cite that context.

**Interaction spec:**
- Extend each source summary group with `blockCount`.
- Derive `blockCount` from the full grouped citing block set before preview truncation.
- Keep `count` as unique source-ref count and keep `blockIds` / `blockTitles` as compact previews.
- Do not render raw `sourceRefs`, change source persistence, or create evidence records.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.groups.find((group) => group.kind === 'message')?.blockCount).toBe(3);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because source summary groups do not expose `blockCount` yet.

- [x] **Step 3: Implement source group block count**

Return `blockCount` from the full grouped citing block set while keeping preview truncation unchanged.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source block coverage"
```

## Task 30: Duplicate Source Ref Block Coverage

**Goal:** Preserve block-level source coverage when multiple document blocks cite the same source ref.

**Interaction spec:**
- Continue deduping `totalRefs` and group `count` by exact source ref value.
- Add every citing block to the matching group even when its source ref was already seen.
- Keep duplicate refs inside the same block from inflating source count or block previews.
- Do not change raw source-ref storage or source grouping labels.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.totalRefs).toBe(1);
expect(messageGroup.blockTitles).toEqual(['客户证据 A', '客户证据 B']);
expect(messageGroup.blockOverflowCount).toBe(1);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because duplicate refs in later blocks are skipped before the group sees their citing block.

- [x] **Step 3: Implement duplicate-ref block coverage**

Create or update the source group for every non-empty ref, but increment unique source count and `totalRefs` only the first time that exact ref appears.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source block coverage"
```

## Task 31: Multi-Block Source Group Cue

**Goal:** Make expanded source cards show when a source context is cited across multiple document blocks.

**Interaction spec:**
- Render `跨 N 个块` inside expanded source group cards when `blockCount > 1`.
- Keep single-block source cards unchanged to preserve compact density.
- Continue hiding raw source refs and keep source cards focused on context labels, counts, and citing block titles.
- Do not add new actions, change focus behavior, or alter evidence persistence.

**Files:**
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing integration test**

Integration:

```tsx
await userEvent.click(within(sources).getByText('引用来源 1'));
expect(within(sources).getByText('跨 2 个块')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because expanded source cards do not show multi-block coverage yet.

- [x] **Step 3: Implement multi-block source cue**

Render `跨 N 个块` for source groups whose full citing block count is greater than one.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show document source block coverage"
```

## Task 32: Cross-Block Source Context Count

**Goal:** Continue B9 document context parity by reporting how many source context groups are cited across multiple document blocks.

**Interaction spec:**
- Extend the source summary projection with `multiBlockSourceContextCount`.
- Count groups whose full `blockCount` is greater than 1.
- Keep this as a grouped-context count, not a raw source-ref count.
- Do not render raw `sourceRefs`, create evidence, or change source persistence.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.multiBlockSourceContextCount).toBe(1);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because the summary does not expose cross-block context count yet.

- [x] **Step 3: Implement cross-block context count**

Derive `multiBlockSourceContextCount` from final ordered source groups where `blockCount > 1`.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show cross-block source contexts"
```

## Task 33: Cross-Block Source Context Label Preview

**Goal:** Let compact summaries name which source context categories support multiple document blocks.

**Interaction spec:**
- Extend the source summary projection with `multiBlockSourceContextLabels` and `multiBlockSourceContextOverflowCount`.
- Derive labels from final ordered source groups with `blockCount > 1`.
- Reuse the compact label limit behavior so previews remain dense.
- Do not expose raw source identifiers or change expanded source-card behavior.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.multiBlockSourceContextLabels).toEqual(['消息']);
expect(summary.multiBlockSourceContextOverflowCount).toBe(0);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because cross-block context label previews do not exist yet.

- [x] **Step 3: Implement cross-block label preview**

Return compact labels and overflow count for multi-block source context groups using the ordered source groups.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show cross-block source contexts"
```

## Task 34: Collapsed Cross-Block Source Cue

**Goal:** Show cross-block source context in the collapsed source summary so users can judge repeated support without expanding details.

**Interaction spec:**
- Render `跨块：<labels>` when `multiBlockSourceContextLabels` is non-empty.
- Append `等 N 类` when hidden cross-block context labels exceed the preview limit.
- Keep expanded source cards and focus behavior unchanged.
- Do not show this cue for single-block source contexts.

**Files:**
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing integration test**

Integration:

```tsx
expect(within(sources).getByText('跨块：消息')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because collapsed summaries do not render cross-block source labels yet.

- [x] **Step 3: Implement collapsed cross-block cue**

Render a compact `跨块：...` metadata chip in the existing source summary metadata when cross-block source context exists.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show cross-block source contexts"
```

## Task 35: Reused Exact Source Count

**Goal:** Continue B9 document context parity by identifying when the same exact source ref supports multiple document blocks, without rendering that ref.

**Interaction spec:**
- Extend the source summary projection with `reusedSourceRefCount`.
- Count exact normalized source refs cited by more than one distinct document block.
- Ignore duplicate refs repeated inside the same block.
- Keep `totalRefs` deduped by exact ref and keep raw `sourceRefs` hidden.
- Do not change source persistence, evidence creation, or OntoCore ownership.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.reusedSourceRefCount).toBe(1);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because reused exact source refs are not projected yet.

- [x] **Step 3: Implement reused exact source count**

Track distinct citing block ids per normalized source ref and count refs with more than one citing block.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show reused document sources"
```

## Task 36: Reused Source Context Label Preview

**Goal:** Let compact summaries name which source context categories contain reused exact sources.

**Interaction spec:**
- Extend the source summary projection with `reusedSourceContextLabels` and `reusedSourceContextOverflowCount`.
- Derive labels from source group kinds that contain at least one exact ref cited by multiple blocks.
- Reuse the compact source context label limit to avoid wide metadata rows.
- Do not expose exact source identifiers.

**Files:**
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts`
- Modify: `apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing domain test**

Domain:

```ts
expect(summary.reusedSourceContextLabels).toEqual(['消息']);
expect(summary.reusedSourceContextOverflowCount).toBe(0);
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because reused-source context labels do not exist yet.

- [x] **Step 3: Implement reused source context labels**

Return ordered labels and overflow count from source group kinds containing reused exact refs.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show reused document sources"
```

## Task 37: Collapsed Reused Source Cue

**Goal:** Show exact source reuse in the collapsed source summary without exposing raw refs.

**Interaction spec:**
- Render `复用来源 N` when `reusedSourceRefCount > 0`.
- Render `复用：<labels>` when reused source context labels exist.
- Keep expanded cards, source focus actions, and cross-block cues unchanged.
- Do not show this cue when source contexts span multiple blocks only because different refs share the same group.

**Files:**
- Modify: `apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx`
- Modify: `docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md`

- [x] **Step 1: Write failing integration test**

Integration:

```tsx
expect(within(sources).getByText('复用来源 1')).toBeTruthy();
expect(within(sources).getByText('复用：消息')).toBeTruthy();
```

- [x] **Step 2: Verify RED**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
```

Expected: FAIL because collapsed summaries do not render exact source reuse cues yet.

- [x] **Step 3: Implement collapsed reused source cue**

Render compact reuse metadata in the existing source summary metadata only when exact source reuse exists.

- [x] **Step 4: Verify and commit**

Run:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Verified on feature branch:

```bash
npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx
git diff --check
npm run build
npm run lint
npm test
```

Commit:

```bash
git add docs/superpowers/plans/2026-06-20-signalhub-top-vendor-gap-implementation.md apps/cognitive-os/src/domain/channelCanvasSourceSummary.ts apps/cognitive-os/src/domain/channelCanvasSourceSummary.test.ts apps/cognitive-os/src/App.slackCanvasListIntegration.test.tsx apps/cognitive-os/src/components/ChannelCanvasDocumentChrome.tsx
git commit -m "Show reused document sources"
```

## Verification Rules

Before merging each task branch:

```bash
git diff --check
npm run build
npm run lint
npm test
```

After merging back to `main`, run the same commands again and push only after `main` is green.

## Current Status

- B1 has implementation through document comment queue work: unresolved default queue, resolved archive tab, compact reply composer, block location action, and unresolved comment badge.
- B2 detail drawer/comments implementation exists: List items can open a compact detail panel with fields, source refs, comments, and a comment composer while keeping table editing available.
- B2 saved List views implementation exists: Lists can store saved view metadata, switch compact view tabs, apply saved filters/sort, and keep field edits stable across view switches.
- B3 search answer trust trace implementation exists: AI answers expose omitted visible candidates, permission scope summary, missing source reasons, citation quality, and audit metadata in the trace panel.
- B4 unified activity routing implementation exists: unresolved document comments, AgentHub HITL events, connector failures, governance findings, and pending outbox approvals route into one low-noise Inbox model, while source refs are folded behind compact row metadata.
- B5 Workflow template/test-run maturity implementation exists: drafts persist template metadata, dry-run readiness, version deltas, audit metadata, manager summaries, and Dashboard/Builder compact projections.
- B6 slice 1 implementation exists: channel Agent output feedback/recommendation/improvement actions now write SignalHub-local projection records and show compact in-card receipts without changing AgentHub runtime truth.
- B6 implementation exists through channel, document, and List AgentHub feedback/recommendation projections plus reply-action coverage for citations, write-to-document action, and local feedback records.
- B7 governance/export hardening exists: work artifact governance metadata flows into operator triage, and Settings audit export can filter by severity, export eligibility, and legal hold recommendation.
- B8 Huddle sedimentation exists through compact note tabs, SignalHub-local follow-up draft previews, and transient insertion into the channel composer; notes keep summaries visible, default to follow-up work, fold decisions/source refs, and can generate editable drafts without auto-sending messages.
- B9 document context parity is starting with compact backlinks from document block `sourceRefs`, so SignalHub documents can show where they are referenced without becoming official knowledge.
- Slice 4 implements compact document backlinks with source-document/block preview and click-to-focus navigation. Verified with `npm test -- --run src/domain/channelCanvasBacklinks.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 5 implements compact Workflow Dashboard filter summaries and reset behavior for saved workflow filters. Verified with `npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 6 implements a compact Workflow version-details disclosure so managers can inspect changed fields, step/source deltas, trigger change state, and previous save time without expanding the Dashboard by default. Verified with `npm test -- --run src/components/SignalHubWorkflowDashboard.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 7 implements compact document source-summary disclosure so active Canvas documents can show grouped block-level citations without rendering raw `sourceRefs` or claiming OntoCore knowledge ownership. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 8 makes document source-summary groups actionable: expanded source cards can focus the first citing block with a source-specific status while keeping raw `sourceRefs` hidden. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 9 adds a compact document source-health cue: sourced documents now show `待补来源` counts and unsourced block titles inside the existing source disclosure without changing evidence persistence or OntoCore ownership. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 10 makes the `待补来源` source-health card actionable: clicking it focuses the first unsourced block with a pending-source-specific status while avoiding automatic source generation. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 11 adds a compact document source-coverage cue: sourced documents now show `覆盖 X/Y 块` in the existing source disclosure so users can judge block-level evidence coverage without creating sources or changing OntoCore ownership. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 12 adds compact source-summary overflow cues: source cards and pending-source cards now show `另 N 个块` when previewed block titles are truncated, preserving compact disclosure without hiding that more evidence work remains. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 13 adds a complete source-coverage cue: fully sourced documents now show `来源完整` in the compact source disclosure, while partial documents continue to show pending-source counts. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 14 adds a compact source context-count cue: collapsed source summaries now show `上下文 N 类` so users can judge source diversity before expanding grouped cards. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 15 adds compact source context label previews: collapsed source summaries now show ordered labels such as `消息、文档、Agent` without exposing raw source refs. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 16 adds compact Agent source-context governance cues: collapsed source summaries now show `含 Agent 输出` when grouped source context includes Agent output, without exposing AgentHub refs or changing runtime truth. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 17 adds compact external source-context governance cues: collapsed source summaries now show `含外部来源` for external scanner/file/url contexts while keeping raw external refs hidden. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 18 adds compact knowledge source-context governance cues: collapsed source summaries now show `含知识引用` for knowledge/OntoCore contexts without implying SignalHub owns official knowledge truth. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 19 adds source group block-count projection: grouped source contexts now retain full citing-block count separately from compact previews and unique source-ref count. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 20 preserves duplicate source-ref block coverage: the same source ref can be deduped for `totalRefs` while every citing block still appears in the matching source context group. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 21 adds multi-block source group cues: expanded source cards show `跨 N 个块` when one source context is cited by multiple document blocks, while raw refs remain hidden. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 22 adds cross-block source context count: source summaries now report how many ordered context groups support multiple document blocks, separately from raw source refs. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 23 adds cross-block source context label previews: compact summaries can name the source context categories that span multiple blocks while preserving preview limits. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 24 adds a collapsed cross-block source cue: source summaries now show `跨块：消息` style metadata when repeated source context supports multiple blocks, without exposing raw refs. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 25 adds reused exact source counting: source summaries can distinguish one exact source reused across blocks from merely having multiple refs in the same context group. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 26 adds reused source context label previews: compact summaries now name which context categories contain reused exact sources while keeping raw refs hidden. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Slice 27 adds collapsed reused source cues: source summaries now show `复用来源 N` and `复用：消息` style metadata when exact source refs support multiple blocks. Verified with `npm test -- --run src/domain/channelCanvasSourceSummary.test.ts src/App.slackCanvasListIntegration.test.tsx`, `git diff --check`, `npm run build`, `npm run lint`, and full `npm test`.
- Triad live integration remains deferred until shared services and endpoint ownership are agreed.

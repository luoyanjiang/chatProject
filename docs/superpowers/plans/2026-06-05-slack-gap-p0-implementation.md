# Slack Gap P0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Slack gap product plan into working SignalHub P0 increments, starting with an Activity-style 收件箱 and then extending messages, search, docs, and Lists.

**Architecture:** Keep SignalHub as the collaboration surface. Add focused UI modules and selectors around existing channel, document, List, Agent, opportunity, and audit records; do not move OntoCore or DeliveryHub truth into SignalHub. Each task is test-first and creates one user-visible slice.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, existing local snapshot persistence.

---

## File Structure

- `docs/signalhub-requirements/13-slack-gap-product-plan.md`: product requirement baseline for Slack gap closure.
- `docs/superpowers/plans/2026-06-05-slack-gap-p0-implementation.md`: implementation breakdown.
- `apps/cognitive-os/src/domain/workspaceNavigation.ts`: add new primary navigation and view routing.
- `apps/cognitive-os/src/components/SignalHubInboxView.tsx`: new 收件箱 / Activity view component.
- `apps/cognitive-os/src/App.tsx`: derive inbox items from existing state, render the new view, and support read/handled state.
- `apps/cognitive-os/src/App.css`: Activity view layout and compact list styling.
- `apps/cognitive-os/src/App.channelSuite.test.tsx`: user-facing tests for navigation, filtering, and marking items handled.

## Task 1: 收件箱 / Activity P0

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubInboxView.tsx`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] **Step 1: Write the failing test**

Add a test named `opens a SignalHub inbox that aggregates mentions, document comments, list work, agent requests, opportunities, and system approvals`.

Expected assertions:

```typescript
await renderChannelSuiteShell();
await userEvent.click(screen.getByRole('button', { name: '收件箱' }));

const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
expect(within(inbox).getByRole('heading', { name: '收件箱' })).toBeTruthy();
expect(within(inbox).getAllByText('提及我').length).toBeGreaterThan(0);
expect(within(inbox).getAllByText('文档批注').length).toBeGreaterThan(0);
expect(within(inbox).getAllByText('List 分配').length).toBeGreaterThan(0);
expect(within(inbox).getAllByText('Agent 请求').length).toBeGreaterThan(0);
expect(within(inbox).getAllByText('机会待处理').length).toBeGreaterThan(0);
expect(within(inbox).getAllByText('系统审批').length).toBeGreaterThan(0);

await userEvent.click(within(inbox).getByRole('button', { name: 'Agent' }));
expect(within(inbox).getByText('写入文档前需要确认')).toBeTruthy();

await userEvent.click(within(inbox).getByRole('button', { name: /标记已处理/ }));
expect(within(inbox).getAllByText('已清理 1').length).toBeGreaterThan(0);
```

- [x] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "SignalHub inbox"
```

Expected: FAIL because the 收件箱 navigation and region do not exist yet.

- [x] **Step 3: Add workspace navigation support**

Update `WorkspaceViewKey` to include `inbox`, update `PrimaryWorkspaceKey` to include `inbox`, add a `primaryWorkspaceItems` entry labelled `收件箱`, and return `inbox` from `resolvePrimaryWorkspaceFromView`.

- [x] **Step 4: Create `SignalHubInboxView`**

Create a typed component that accepts inbox items, active filter, filter setter, and handled callback. It renders summary cards, filter buttons, and compact rows with source, title, summary, time, priority, and primary action.

- [x] **Step 5: Wire derived inbox records in `App.tsx`**

Derive initial P0 items from existing data classes:

```text
mention -> selected channel message
document_comment -> active channel document/comment context
list_assignment -> active channel List item
agent_request -> AI event / document agent confirmation context
opportunity -> opportunity radar selected or signal inbox row
system -> governance approval / connector remediation / cross-channel approval
```

Track handled IDs in component state so “标记已处理” moves items out of default queue.

- [x] **Step 6: Style the view**

Add compact, dense styling for inbox summary cards, filter bar, item rows, metadata chips, and empty states. Keep it aligned with current SignalHub operational UI rather than a marketing page.

- [x] **Step 7: Run targeted test**

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "SignalHub inbox"
```

Expected: PASS.

## Task 2: Message Threads, Mentions, Saved, And Later

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx` if already split, otherwise the channel discussion component in `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add user-facing tests for replying in a thread, seeing thread unread in 收件箱, saving a message, and marking a message for later.
- [ ] Extend message state with `mentions`, `savedBy`, `laterBy`, `threadUnreadBy`, and `reactionSummary`.
- [ ] Render message quick actions: 回复线程、表情、保存、稍后、加入 List、转为机会、引用到文档。
- [ ] Add a right-side thread drawer with root message, replies, source refs, and linked artifacts.
- [ ] Run `npm test -- src/App.channelSuite.test.tsx -t "thread|mention|later|saved"`.

## Task 3: Global Search And Cited AI Answers

**Files:**
- Create: `apps/cognitive-os/src/domain/signalHubSearch.ts`
- Create: `apps/cognitive-os/src/domain/signalHubSearch.test.ts`
- Create: `apps/cognitive-os/src/components/SignalHubSearch.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [ ] Add pure selector tests for indexing messages, document blocks, list items, opportunities, files, and agent outputs.
- [ ] Add UI tests for global search results and AI answer citations.
- [ ] Implement permission-aware local prototype search against current snapshot records.
- [ ] Render grouped results and allow “插入文档 / 创建 List item / 创建机会”.
- [ ] Run `npm test -- src/domain/signalHubSearch.test.ts src/App.channelSuite.test.tsx -t "search|AI answer"`.

## Task 4: Message-To-Docs-And-Lists Deep Linking

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelWorkArtifacts.tsx`
- Modify: `apps/cognitive-os/src/domain/channelWorkArtifacts.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add tests for selecting target document/List when converting a message or thread.
- [ ] Preserve `sourceRefs` and show compact source chips.
- [ ] Add target picker when multiple channel documents or Lists exist.
- [ ] Run `npm test -- src/App.channelSuite.test.tsx -t "message.*document|message.*List"`.

## Task 5: Agent Group Collaboration Actions

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelWorkArtifacts.tsx`
- Modify: `apps/cognitive-os/src/components/AgentManagementView.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add tests for Agent group messages becoming actionable proposals.
- [ ] Add action cards for 写入文档、创建 List item、提出机会、请求 OntoCore 查询 and DeliveryHub handoff intent.
- [ ] Require user confirmation for every cross-system intent.
- [ ] Run `npm test -- src/App.channelSuite.test.tsx -t "Agent.*action|Agent.*proposal"`.

## Task 6: Workflow Template Entry

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubWorkflowTemplates.tsx`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add workflow template tests for daily insight, opportunity intake, and delivery callback review.
- [ ] Render template gallery from the channel Workflows tab or secondary nav.
- [ ] Queue workflow intents with audit and idempotency keys.
- [ ] Run `npm test -- src/domain/workflowCommands.test.ts src/App.channelSuite.test.tsx -t "workflow template"`.

## Task 7: Huddle Notes Contract Surface

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add tests for generating a meeting notes document with attendees, agenda, decisions, todos, risks, and opportunity leads.
- [ ] Add prototype Huddle notes creation UI without implementing audio/video transport.
- [ ] Allow notes to generate List items or opportunity drafts.
- [ ] Run `npm test -- src/App.channelSuite.test.tsx -t "Huddle|meeting notes"`.

## Task 8: External Collaboration And Governance Enhancements

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelManagementView.tsx`
- Modify: `apps/cognitive-os/src/components/SettingsView.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] Add tests for creating an external collaboration channel with limited visibility.
- [ ] Add sharing permission summary for documents and Lists.
- [ ] Add audit rows for external member changes and cross-channel evidence approvals.
- [ ] Run `npm test -- src/App.channelSuite.test.tsx -t "external collaboration|cross-channel approval"`.

## Final Verification

- [ ] Run `npm test -- src/App.channelSuite.test.tsx`.
- [ ] Run `npm test`.
- [ ] Run `npm run build`.
- [ ] Run `npm run lint`.

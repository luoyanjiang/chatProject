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

- [x] Add user-facing tests for saving a message, marking a message for later, and routing `@` member mentions into 收件箱.
- [x] Add user-facing tests for replying in a thread and seeing thread unread in 收件箱.
- [x] Extend message state with `mentionedUserIds`, `savedByUserIds`, and `laterByUserIds`.
- [x] Use `ChannelThread.unreadByUserIds` for thread unread state and 收件箱 aggregation.
- [x] Extend message state with `reactionSummary`.
- [x] Render message quick actions for 保存 and 稍后 while preserving existing 回复线程、加入 List、转为机会 and 引用到文档 actions.
- [x] Render message quick actions for 表情 with a first `赞` reaction toggle.
- [x] Add a right-side thread drawer with root message, replies, source refs, unread clearing, and reply composer.
- [x] Run `npm test -- src/App.channelSuite.test.tsx`, `npm test`, `npm run build`, and `npm run lint` after the mentions/saved/later slice.

## Task 3: Global Search And Cited AI Answers

**Files:**
- Create: `apps/cognitive-os/src/domain/signalHubSearch.ts`
- Create: `apps/cognitive-os/src/domain/signalHubSearch.test.ts`
- Create: `apps/cognitive-os/src/components/SignalHubSearchView.tsx`
- Modify: `apps/cognitive-os/src/App.tsx`
- Modify: `apps/cognitive-os/src/App.css`

- [x] Add pure selector tests for indexing visible messages, document blocks, Lists, opportunities, and cited answers.
- [x] Add UI tests for global search results and AI answer citations.
- [x] Implement permission-aware local prototype search against current snapshot records.
- [x] Add stable primary navigation entry for 搜索 and render grouped results.
- [x] Add file and attachment records to the search index once attachment metadata is formalized.
- [x] Add result actions for “插入文档 / 创建 List item / 创建机会”.
- [x] Run targeted search/navigation/channel tests, `npm test`, `npm run build`, and `npm run lint`.

## Task 4: Message-To-Docs-And-Lists Deep Linking

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelWorkArtifacts.tsx`
- Modify: `apps/cognitive-os/src/domain/channelWorkArtifacts.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Add tests for selecting target document/List when converting a message or thread.
- [x] Preserve `sourceRefs` and show compact source chips.
- [x] Add target picker when multiple channel documents or Lists exist.
- [x] Run `npm test -- src/App.channelSuite.test.tsx` after the message-to-document target picker slice.

## Task 5: Agent Group Collaboration Actions

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelWorkArtifacts.tsx`
- Modify: `apps/cognitive-os/src/components/AgentManagementView.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Add tests for Agent group messages becoming actionable proposals.
- [x] Add action cards for 写入文档、创建 List item、提出机会、请求 OntoCore 查询 and DeliveryHub handoff intent.
- [x] Require user confirmation for every cross-system intent.
- [x] Run `npm test -- src/App.channelSuite.test.tsx` after the Agent action proposal slice.

## Task 6: Workflow Template Entry

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubWorkflowTemplates.tsx`
- Modify: `apps/cognitive-os/src/domain/workflowCommands.ts`
- Test: `apps/cognitive-os/src/domain/workflowCommands.test.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Add workflow template tests for daily insight, opportunity intake, and delivery callback review.
- [x] Render template gallery from the channel Workflows tab or secondary nav.
- [x] Queue workflow intents with audit and idempotency keys.
- [x] Run `npm test -- src/domain/workflowCommands.test.ts -t "workflow template intents"` and `npm test -- src/App.channelSuite.test.tsx -t "workflow templates"`.

## Task 7: Huddle Notes Contract Surface

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubHuddleNotesView.tsx`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Add tests for generating a meeting notes document with attendees, AI summary, action recommendations, agenda, decisions, todos, and risks; opportunity draft generation remains a separate human-confirmed action.
- [x] Add prototype Huddle notes creation UI without implementing audio/video transport.
- [x] Allow notes to generate List items or opportunity drafts.
- [x] Run `npm test -- src/App.channelSuite.test.tsx -t "Huddle|meeting notes"`.

## Task 8: External Collaboration And Governance Enhancements

**Files:**
- Modify: `apps/cognitive-os/src/components/ChannelManagementView.tsx`
- Modify: `apps/cognitive-os/src/components/SettingsView.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] Add tests for creating an external collaboration channel with limited visibility.
- [x] Add sharing permission summary for documents and Lists.
- [x] Add audit rows for external member changes and cross-channel evidence approvals.
- [x] Run `npm test -- src/App.channelSuite.test.tsx -t "external collaboration|cross-channel approval"`.

## Final Verification

- [x] Run `npm test -- src/App.channelSuite.test.tsx`.
- [x] Run `npm test`.
- [x] Run `npm run build`.
- [x] Run `npm run lint`.

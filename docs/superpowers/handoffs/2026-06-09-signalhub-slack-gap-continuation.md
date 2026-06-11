# SignalHub Slack Gap Continuation Handoff

Date: 2026-06-09

Branch: `codex/channel-work-artifacts-p2`

Workspace: `/Users/luowd/Documents/chatProject`

App directory: `/Users/luowd/Documents/chatProject/apps/cognitive-os`

## 1. Product Context

This repo is the SignalHub prototype in NexaOS. Some package paths and older docs still say `Cognitive OS` or `apps/cognitive-os`; treat those as continuity names until a dedicated rename migration.

Product-facing naming:

```text
NexaOS
  - SignalHub
  - OntoCore
  - DeliveryHub
```

SignalHub owns the collaboration surface: channels, discussions, threads, docs, Lists, agent collaboration, inbox/activity, search, workflow entrances, opportunity collaboration drafts, external collaboration UI, and cross-system receipt views.

Boundary reminders:

- OntoCore owns stable ontology, official knowledge, reviewed signals, official opportunities, decisions, action governance, durable memory, and policy truth.
- DeliveryHub or external project systems own projects, tasks, issues, cycles, releases, incidents, delivery status, and execution truth.
- SignalHub can prepare handoff intent, connector payloads, source refs, draft workspaces, audit records, and delivery feedback views, but must not silently become the system of record for OntoCore or DeliveryHub objects.

## 2. New Session Start Checklist

Run these first:

```bash
cd /Users/luowd/Documents/chatProject
git status --short --branch
git log --oneline -12
sed -n '1,220p' AGENTS.md
sed -n '1,220p' docs/signalhub-requirements/13-slack-gap-product-plan.md
sed -n '1,220p' docs/superpowers/plans/2026-06-05-slack-gap-p0-implementation.md
```

Then work from `/Users/luowd/Documents/chatProject/apps/cognitive-os` for app commands:

```bash
npm run dev
npm test
npm run build
npm run lint
```

Port note: the most recent browser work used Vite on `127.0.0.1:5174`, and another Vite listener had also existed on `127.0.0.1:5173`. Re-check with `lsof -iTCP -sTCP:LISTEN -n -P | rg '5173|5174|vite'` because ports can drift between sessions.

Working preference from the user:

- Do not use subagents unless the user explicitly reverses that instruction.
- Commit after each completed development increment.
- Keep the UI operational and Slack-like: dense, channel-first, stable left navigation, with tools and workflow stages visually distinguished.

## 3. Current Branch Focus

Historical branch focus was Slack gap closure for SignalHub channels. The June 11 Context Hub plan remains valid, but the latest product direction has moved the immediate branch focus back to Slack parity closure, especially Workflow Builder + Agent orchestration.

```text
docs/signalhub-requirements/13-slack-gap-product-plan.md
docs/contracts/channel-workflow-agent-orchestration-v1.md
```

The next development lane is Slack-like Workflow Builder completion: Agent orchestration nodes, human checkpoints, output routing, external action receipts, Agent evaluation collection, Huddle/Composer polish, and floating/standalone interactions that match Slack's product patterns. Agent node draft persistence, backend Agent run execution, backend checkpoint decisions, and backend Agent evaluation capture are now implemented; continue with approved output routing and external receipt handling before resuming the Context Hub / Agent Evolution plan.

Recent commits on the branch:

```text
4f5fded Expose workflow form variables
471a1e4 Continue workflow form message steps
a0541e0 Plan SignalHub context hub and agent evolution work
8f42c70 Wire workflow form responses
d1de5d6 Document SignalHub context hub and agent evolution goals
df21857 Complete workflow form responses
d84220d Close message menus on outside click
73476f9 Collect secondary message actions in menu
3b45bcd Keep thread replies out of channel stream
1bf342c Show channel thread reply summaries
d70b626 Add channel message reaction picker
49a41f1 Add confirmed channel message deletion
37f6fbc Add inline channel message editing
e7f1327 Highlight linked channel messages
975b55e Add channel message permalink copy action
edf6867 Add SignalHub direct messages workspace
bf68c74 Extract channel canvas table metadata hook
204c056 Extract channel canvas table operations
```

## 4. Scope Completed In This Continuation

### Direct Messages

- Added a SignalHub direct messages workspace.
- Kept the main left navigation stable, in line with the user's earlier correction that left navigation should not change unexpectedly between feature areas.

### Message Link And Highlight

- Added message permalink copy action.
- Added linked-message highlight so copied message links can orient the user after navigation.

### Message Edit And Delete

- Added inline channel message editing.
- Added confirmed message deletion to avoid accidental destructive operations.

### Reactions

- Added a message reaction picker, moving beyond a single hard-coded reaction.

### Threads

- Added thread reply summaries on the parent/root message.
- Changed the main channel stream so replies that belong to an existing `ChannelThread` are not duplicated as normal main-stream messages.
- Preserved ordinary quoted replies in the main stream when they are not part of a `ChannelThread`.

### Message Action Menu

- Kept high-frequency actions visible near each message: quote/reply, create thread, create discussion, write to document, add to List, and reaction.
- Moved secondary actions into a more menu:
  - pin
  - copy link
  - edit
  - save / unsave
  - later / cancel later
  - mark as signal / unmark
  - delete
- Added outside-click closing for the message menu.

### Workflow Builder Backend And UI Parity

- Persisted structured send-message and collect-form Workflow Builder step details.
- Workflow runs with form steps now enter `awaiting_user_action` instead of falsely completing.
- Activity log exposes a floating form-response modal that submits through the backend command boundary.
- Form submissions write the response into the run, channel message stream, and audit trail with draft/run/step source refs.
- Follow-up `send_message` steps after a form response execute through the backend and can use form response variables.
- Send-message configuration now exposes form question variables, form submitter, form title, and form response summary as UI insert buttons.
- Huddle notes remain general meeting records with AI summary and action suggestions; opportunity drafts require human confirmation.

## 5. Key Files For The Latest Channel Work

Start in these files for the next channel-message slice:

```text
apps/cognitive-os/src/components/ChannelMessageBubble.tsx
apps/cognitive-os/src/components/ChannelsView.tsx
apps/cognitive-os/src/app/appChannelMessageQuickActions.ts
apps/cognitive-os/src/app/AppChannelsRoute.tsx
apps/cognitive-os/src/domain/types.ts
apps/cognitive-os/src/App.channelSuite.test.tsx
apps/cognitive-os/src/App.channelSignal.test.tsx
apps/cognitive-os/src/App.css
```

Useful baseline docs:

```text
AGENTS.md
docs/nexaos-platform-boundary-and-naming.md
docs/signalhub-requirements/13-slack-gap-product-plan.md
docs/superpowers/plans/2026-06-05-slack-gap-p0-implementation.md
```

## 6. Verification Snapshot

Known latest full verification from the current branch work before this update:

```text
npm test: passed, 148 files, 945 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
```

Browser smoke from the same channel-message work:

- In-app browser on `127.0.0.1:5174`.
- Channel discussion page rendered.
- Message more menu opened.
- Clicking outside closed the message menu.

For this handoff update itself, no app code changed. Re-run `git diff --check` before committing the document. Full app tests are not necessary for the document-only commit unless new code changes are added after it.

## 7. Recommended Next Development Slice

The best next development slice is no longer Context Fabric. Start from the Slack Workflow Builder + Agent orchestration lane:

```text
docs/contracts/channel-workflow-agent-orchestration-v1.md
```

Recommended next slice: Workflow Agent output routing and receipts.

Suggested TDD entry:

1. Add failing tests in `apps/cognitive-os/server/backendService.test.ts` for approving a checkpoint with selected action suggestions and routing approved output into SignalHub-local channel messages, Canvas blocks, List items, and opportunity draft projections without mutating OntoCore or DeliveryHub truth.
2. Add failing tests for `external_action_request` receipt recording: the backend should create a receipt/audit fact and keep the workflow run in progress while waiting, rather than pretending the external system has accepted the state change.
3. Implement route execution behind the existing `channel.write` enterprise permission check and preserve `sourceRefs`, `permissionScope`, `riskLevel`, `agentRunId`, `workflowRunId`, and idempotency metadata on every local write.
4. Run `npm test -- server/backendService.test.ts -t "workflow Agent output routing|external action receipts"` plus the existing workflow Agent tests.
5. Commit the completed increment as `Route workflow agent outputs`.

Acceptance target:

- Approved local routes write SignalHub-local artifacts with source refs and audit, while rejected or needs-changes checkpoint decisions do not write downstream artifacts.
- External routes create explicit action intent/receipt records only; they do not mutate OntoCore, DeliveryHub, external project tools, or Agent management truth directly.
- Agent output routing works as a floating/workflow activity interaction and does not replace the current channel UI.

## 8. Other Near-Term Slack Gap Work

### Thread Polish

- Follow/unfollow thread.
- Thread unread badges and thread inbox filtering.
- AI thread summary with citations.
- Link a thread to docs, Lists, and opportunity drafts without duplicating thread replies in the main stream.

### Message More Menu Polish

- `Esc` closes the menu.
- Focus returns to the triggering button after close.
- Keyboard navigation works inside the menu.
- Consider turning the trigger into a compact icon-only button with a tooltip if visual density becomes too high.

### Search And Activity Follow-Up

- Context Hub Task 3 should add context topic/signal/snapshot and agent output records to the search index.
- Add file mentions, document comments, List item assignment, and agent requests to the Activity/Inbox event model.
- Keep search and Activity permission-filtered.

### External Collaboration And Governance

- Permission-visible external member/channel states.
- Explicit sharing surfaces for docs and Lists.
- Audit rows for external member changes and cross-channel evidence reuse.

### Docs And Lists Continuity

Earlier work had already pushed docs and Lists toward Slack Canvas, Notion-like document editing, multi-list channels, dynamic fields, version management, comments, images, attachments, and table editing. Do not lose those constraints while improving channel messages:

- Docs are channel-scoped working documents, not the official knowledge base.
- Lists are channel-scoped lightweight work tables, not project execution truth.
- Agent interactions should behave like Notion-style dialogue that proposes concrete actions, with the user confirming writes.

## 9. Implementation Guardrails

- Use `rg` for file discovery and text search.
- Use `apply_patch` for manual edits.
- Prefer focused components/selectors/hooks over growing `App.tsx` or domain mega-files.
- Keep low coupling and high cohesion:
  - UI components render and collect user intent.
  - domain selectors compute derived state.
  - app route modules orchestrate state transitions.
  - persistence and integration boundaries stay explicit.
- Avoid broad abstractions unless they remove real duplication or match an established local pattern.
- Do not revert user or generated changes that are unrelated to the task.
- If code changes are made, run targeted tests during development and full verification before the final commit.

## 10. Attachment Slice Update

Completed in the next continuation:

- Added `ChannelMessageAttachment` metadata for channel messages.
- Added channel composer upload support for image/file attachments.
- Rendered inline image attachment cards and compact non-image file cards in message bubbles.
- Preserved message source refs and uploader metadata on attachments.
- Indexed message attachment metadata as `file` search records so filenames and related message text are searchable.
- Kept local compose and backend compose paths on a shared attachment normalization helper.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "channel message attachments": passed
npm test -- src/domain/signalHubSearch.test.ts: passed
npm test -- src/App.channelSuite.test.tsx: passed, 105 tests
npm test: passed, 119 files, 846 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
Playwright smoke on http://127.0.0.1:5180/: passed for upload -> attachment card -> search result
```

Best next Slack-gap slice:

- AI thread summary with citations.
- Link a thread to docs, Lists, and opportunity drafts without duplicating thread replies in the main stream.

## 11. Thread Follow And Unread Slice Update

Completed in the next continuation:

- Added a dedicated `线程` filter in SignalHub 收件箱 for unread thread reply items.
- Added unread wording to message row thread reply summaries.
- Added follow/unfollow controls inside the thread drawer.
- Persisted thread follower changes through `ChannelThread.followerIds`.
- Kept opening a thread as the read action that clears the current user's unread state.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "filters unread thread": passed
npm test -- src/domain/channelThreads.test.ts: passed
npm test -- src/App.channelSuite.test.tsx: passed, 106 tests
npm test: passed, 119 files, 848 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
Playwright smoke on http://127.0.0.1:5180/: passed for create thread -> follow toggle -> inbox thread filter
```

## 12. Message More Menu Keyboard Slice Update

Completed in the next continuation:

- Added keyboard navigation for message `更多操作` menus.
- `ArrowDown` / `ArrowUp` cycle through enabled menu items from the trigger or current menu focus.
- `Home` / `End` jump to the first and last enabled menu items.
- `Esc` closes the menu and returns focus to the `更多操作` trigger.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "supports keyboard navigation and focus return in a message more menu": passed
npm test -- src/App.channelSuite.test.tsx: passed, 107 tests
npm test: passed, 119 files, 849 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
Browser smoke on http://127.0.0.1:5180/: passed for more menu ArrowUp -> ArrowDown -> Esc focus return
```

Remaining next Slack-gap slices:

- Link a thread to docs, Lists, and opportunity drafts without duplicating thread replies in the main stream.

## 13. AI Thread Summary Citation Slice Update

Completed in the next continuation:

- Added an on-demand `生成 AI 线程摘要` action inside the thread drawer.
- Generated summaries from the visible root message plus thread replies only.
- Classified output into `直接来源`, `AI 推断`, and `缺口提示`.
- Rendered explicit `message:*` citations for every source message used in the summary.
- Kept the summary as a SignalHub collaboration aid, not OntoCore official truth.

Verification from this slice:

```text
npm test -- src/domain/channelThreads.test.ts -t "builds an AI-style thread summary": passed
npm test -- src/App.channelSuite.test.tsx -t "generates an AI thread summary": passed
npm test -- src/domain/channelThreads.test.ts: passed, 4 tests
npm test -- src/App.channelSuite.test.tsx: passed, 108 tests
npm test: passed, 119 files, 851 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
Local Playwright smoke on http://127.0.0.1:5180/: passed for create thread reply -> generate AI summary -> inspect citations
```

## 14. Thread Work Artifact Link Slice Update

Completed in the next continuation:

- Added thread source refs that preserve `thread:*`, root `message:*`, and visible reply `message:*` evidence.
- Added idempotent thread-to-document evidence blocks for channel Canvases.
- Added idempotent thread-to-List items for channel Lists.
- Added manually marked `channel_thread` Signal records with thread evidence refs and target-admin confirmation.
- Added thread drawer actions for `写入文档`, `加入 List`, and `标记为机会`.
- Kept thread replies out of the main message stream while preserving them as source messages for traceability.

Verification from this slice:

```text
npm test -- src/domain/channelThreads.test.ts -t "builds thread source refs": passed
npm test -- src/domain/channelWorkArtifacts.test.ts -t "turns a thread into idempotent": passed
npm test -- src/domain/opportunitySignals.test.ts -t "turns manually marked channel threads": passed
npm test -- src/App.channelSuite.test.tsx -t "links a thread to documents": passed
npm test: passed, 119 files, 855 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
Local Playwright smoke on http://127.0.0.1:5180/: passed for create thread reply -> write document -> add List -> mark opportunity
```

## 15. Thread Related Artifact Focus Slice Update

Completed in the next continuation:

- Added a `线程相关沉淀` section inside the thread drawer after a thread is written to docs, Lists, or opportunity signals.
- Shows related document, List, and `channel_thread` Signal summaries from existing source refs instead of duplicating thread replies.
- Added `打开文档` and `打开 List` affordances that route to the correct channel tool and set the existing focus target.
- Kept the implementation at the SignalHub collaboration surface: no new OntoCore or DeliveryHub ownership was introduced.
- Backend command endpoint decision: no new command endpoint was added in this slice. The existing resource mutation path already persists the created Canvas/List resources; a dedicated backend command for thread artifact linking can wait until backend command APIs support thread-source target selection uniformly.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "shows linked thread artifacts": passed
npm test -- src/App.channelSuite.test.tsx: passed, 110 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
npm test: passed, 119 files, 856 tests
git diff --check: passed
Local Playwright smoke on http://127.0.0.1:5180/: passed for create thread reply -> related artifacts -> open focused document
```

## 16. Thread Related Search Visibility Slice Update

Completed in the next continuation:

- Enhanced SignalHub global search thread records with related artifact context derived from existing `thread:*` source refs.
- Thread search records now include linked document titles, List titles, and `channel_thread` opportunity signal titles in their summary/searchable text.
- Searching for a related artifact such as `项目任务表` can surface the originating thread, not only the List item itself.
- Kept the implementation in the pure search index layer so the search UI, cited answers, and search-result actions reuse the same traceable record.
- Preserved system boundaries: this is SignalHub search visibility only, not OntoCore official knowledge or DeliveryHub project truth.

Verification from this slice:

```text
npm test -- src/domain/signalHubSearch.test.ts -t "adds linked documents": passed
npm test -- src/domain/signalHubSearch.test.ts: passed, 5 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
npm test: passed, 119 files, 857 tests
git diff --check: passed
Local Playwright smoke on http://127.0.0.1:5180/: passed for create thread reply -> related artifacts -> search project task list -> thread result
```

## 17. Thread Artifact Inbox Activity Slice Update

Completed in the next continuation:

- Added a `thread_artifact` SignalHub Inbox/Activity kind for threads that have already been沉淀 into work artifacts.
- Aggregates related channel document titles, List titles, and `channel_thread` opportunity signal titles through existing `thread:*` source refs.
- Shows thread artifact activity under the `线程` Inbox filter without marking it as a blocking action.
- Routed `signalRows` into the Inbox model so manually marked thread opportunity signals appear alongside docs and Lists.
- Kept the implementation at the SignalHub collaboration surface: it improves operational visibility without claiming OntoCore official knowledge or DeliveryHub execution truth.

Verification from this slice:

```text
npm test -- signalHubInboxModel.test.ts: passed, 2 tests
npm test: passed, 119 files, 858 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
```

## 18. External Sharing Governance Surface Slice Update

Completed in the next continuation:

- Added explicit `文档共享治理` and `List 共享治理` surfaces inside channel document and List workspaces.
- The surfaces show channel visibility, external organization refs, AI memory mode, room mode, and source-ref counts next to the active document/List.
- Added visible `共享文档` and `共享 List` actions as the user-facing sharing entry points before any external exposure.
- External collaboration channels now show metadata-only AI memory and external org context directly where users work with docs/Lists, not only in Settings.
- Preserved system boundaries: SignalHub displays channel-scoped sharing governance and does not become the company-level policy engine; OntoCore remains the long-term permission/policy authority.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "explicit document and List sharing governance": passed
npm test -- src/App.channelSuite.test.tsx: passed, 111 tests
npm test: passed, 119 files, 859 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
```

## 19. External Member Visibility Slice Update

Completed in the next continuation:

- Added `externalOrgRef` to `ChannelMember` so external collaboration invitees carry the source organization context.
- External channel invitations now inherit the first channel `externalOrgRefs` value into the invited member record.
- Channel directory rows now show external organization refs, external guest counts, pending external invitations, and the relevant `channel.member_invited` audit cue.
- The participant panel now shows an external member governance summary, an external filter, per-member external organization labels, and `外部 Guest` badges.
- Kept the implementation SignalHub-scoped: it exposes collaboration visibility and audit cues without turning SignalHub into the company-level permission/policy engine.

Verification from this slice:

```text
npm test -- src/domain/channelParticipants.test.ts -t "external collaboration invitees|summarizes and filters": passed, 2 tests
npm test -- src/App.channelSuite.test.tsx -t "external guest counts": passed
npm test -- src/domain/channelParticipants.test.ts: passed, 13 tests
npm test -- src/App.channelSuite.test.tsx: passed, 112 tests
npm test: passed, 119 files, 861 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
```

## 20. External Audit Visibility Slice Update

Completed in the next continuation:

- Added a Settings audit governance region labeled `外部与跨频道审计` inside the existing audit export panel.
- Added `buildGovernanceAuditSummary` to classify recent audit rows for external member changes and cross-channel evidence approvals from existing `AuditEvent` records.
- The Settings surface now shows counts for `外部成员变更` and `跨频道证据审批`, plus recent audit rows with action, summary, actor, timestamp, and target ref.
- Cross-channel evidence approval rows reuse the existing `governance.approval_approved` event contract and make the source/target channel admin confirmation rule visible.
- Kept the implementation SignalHub-scoped: this is audit visibility and collaboration governance only; OntoCore remains the long-term policy/action authority.

Verification from this slice:

```text
npm test -- App.settingsConnectors.test.tsx -t "surfaces external member": passed
npm test -- App.settingsConnectors.test.tsx: passed, 9 tests
npm test -- App.backendDiscussion.test.tsx App.sharedPost.test.tsx: passed, 2 tests
npm test: passed on rerun, 119 files, 862 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
```

Note: the first full `npm test` run hit two unrelated 5s jsdom timeouts in `App.backendDiscussion.test.tsx` and `App.sharedPost.test.tsx`; both files passed in isolation, and the full suite passed on rerun.

## 21. External Retention And Sensitive Cue Slice Update

Completed in the next continuation:

- External collaboration channels created from Channel Management now carry `retention-external-metadata-only` as their default `retentionPolicyId` ref.
- Added `buildExternalCollaborationGovernanceSummary` for Settings to summarize external channel retention coverage, export scope, and sensitive-info guard cues from existing channel metadata.
- Settings `共享权限摘要` now shows `外部数据保留`, `外部导出`, and `敏感信息提示` cues alongside the existing external channel, document/List sharing, and cross-channel evidence boundaries.
- The external export cue stays SignalHub-scoped: explicit shared docs/Lists, channel audit, and authorized messages; it does not turn SignalHub into the enterprise policy authority.
- Preserved the platform boundary: SignalHub stores and displays the policy ref, while OntoCore remains the long-term policy/action authority.

Verification from this slice:

```text
npm test -- App.channelSuite.test.tsx -t "external collaboration channel": passed, 2 matching tests
npm test -- src/domain/channelCreation.test.ts src/domain/backendResourceMutations.test.ts: passed, 14 tests
npm test -- App.channelSuite.test.tsx: passed, 112 tests
npm test: passed, 119 files, 862 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
```

## 22. External Search Leakage Guard Slice Update

Completed in the next continuation:

- Added an external-collaboration search guard test that proves internal private channel messages and their channel-scoped audit events cannot be found from an external channel search context.
- `buildSignalHubSearchIndex` now receives `selectedChannelId`, marks records from external channels with an external collaboration access scope, and adds a permission notice used by AI cited answers.
- Audit search records are now resolved back to their channel target when possible (`Channel`, `ChannelMessage`, `ChannelMember`, document block, List item, huddle note, `Signal`, `Opportunity`) and filtered against the visible channel set.
- In an external collaboration context, unresolved audit events are omitted from the search index to avoid leaking internal operations metadata.
- AI cited answers built from external collaboration results now say the answer is scoped to visible channels and does not reference internal private channel content.
- Kept the implementation in the SignalHub search/answer model layer; OntoCore remains the formal long-term permission and policy authority.

Verification from this slice:

```text
npm test -- src/domain/signalHubSearch.test.ts -t "guards external collaboration": passed
npm test -- src/domain/signalHubSearch.test.ts: passed, 6 tests
npm test -- src/domain/signalHubSearchActions.test.ts: passed, 3 tests
npm test -- App.channelSuite.test.tsx -t "global search|search results": passed, 2 matching tests
npm test: first run hit an unrelated 5s jsdom timeout in App.sharedPost.test.tsx; the file passed in isolation, and full suite passed on rerun, 119 files, 863 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
```

Remaining next Slack-gap slice:

- Continue external collaboration and governance polish: make search-result actions from external or cross-channel contexts show approval/audit intent before inserting into docs, Lists, or opportunities.

## 23. Slack-Style Channel Tools And Slash Shortcuts Slice Update

Completed in the next continuation:

- Replaced the disabled channel tab `+` placeholder with a Slack-style `添加到此频道` menu.
- Added channel-level menu actions:
  - `创建画板`: creates a SignalHub channel document, switches to the document workspace, and focuses the new document.
  - `创建列表`: creates a SignalHub List, switches to Lists, and focuses the new List.
  - `添加文件夹`: routes to the document workspace as the current SignalHub-owned folder/document organizing surface.
  - `添加工作流程`: routes back to discussion where workflow templates and composer commands are available.
- Added composer `/` and Chinese IME `、` shortcut menu with Slack-captured actions:
  - `创建画板`
  - `创建列表`
  - `运行工作流程`
  - `提醒`
  - `投票`
- Shortcut selection now inserts a draft and shows a component preview above the composer controls.
- `运行工作流程` maps to the existing SignalHub `/research ` command path, preserving the existing workflow command preview and execution contract.
- Kept existing SignalHub abilities intact: channel documents, Lists, document slash blocks, image/attachment blocks, embedded List/table interactions, message attachments, threads, search, governance, and workflow templates.
- Added a lightweight `pendingChannelListFocusListId` focus channel so externally created Lists can become active without changing existing List item focus behavior.

Verification from this slice:

```text
npm test -- src/App.channelSuite.test.tsx -t "Slack-style": passed, 2 matching tests
npm test -- src/App.channelSuite.test.tsx: passed, 114 tests
npm test: passed, 119 files, 865 tests
npm run build: passed, with the existing Vite chunk warning
npm run lint: passed
git diff --check: passed
Browser smoke on http://127.0.0.1:5181/: passed
  - page identity and nonblank SignalHub shell verified
  - no framework overlay
  - console error/warn logs empty
  - `添加工具` menu rendered all four actions without visible overflow
  - composer `/` shortcut selected `运行工作流程`, inserted `/research `, and showed both shortcut preview and workflow command preview
```

Remaining next Slack-gap slice:

- Continue from the Slack research artifacts into deeper unique Slack surfaces:
  - Workflow Builder shell, trigger picker, trigger detail layers, step picker, variable insertion, and dirty-close confirmations.
  - Huddle and clip composer affordances as safe local-only previews without calling real audio/video/screen APIs.
  - Channel-level folder/file organizing affordances that reuse existing SignalHub document/List/file source refs instead of inventing a separate system of record.
- Keep the current rule: add Slack-unique affordances first, preserve existing SignalHub-advanced document/List/table interactions, and integrate/refine the unified product model afterward.

## 24. Suggested Prompt For The Next Session

```text
继续 /Users/luowd/Documents/chatProject 的 SignalHub Slack gap 开发。
先阅读 AGENTS.md、docs/signalhub-requirements/13-slack-gap-product-plan.md、
docs/superpowers/plans/2026-06-05-slack-gap-p0-implementation.md、
docs/superpowers/handoffs/2026-06-09-signalhub-slack-gap-continuation.md。
当前 main 已包含频道消息附件、线程关注/未读、消息更多菜单键盘 polish、AI thread summary with citations、
线程到文档/List/机会信号的来源引用沉淀、线程抽屉内相关沉淀导航、搜索中通过相关沉淀反查线程，
Inbox/Activity 中的线程沉淀提示、文档/List 工作区里的显式共享治理入口，
频道目录/参与人面板里的外部 guest 状态与审计提示、Settings 审计导出面板里的外部成员变更/跨频道证据审批审计行，
Settings 共享权限摘要里的外部数据保留/导出/敏感信息提示，外部协作搜索/AI 引用回答的内部私有频道防泄露过滤，
以及 Slack-style 频道 `+` 添加菜单和 composer `/` / `、` 快捷组件入口。
不要使用 subagent。每完成一个开发增量就提交并合回 main。
下一步继续 Slack-gap polish：优先从 slackStyle 的 Workflow Builder / Huddle / clip composer 采集文档中补 Slack 独有交互，
先做可安全本地预览的 UI 和状态流，不调用真实发布、邀请、音视频或屏幕录制 API；同时保留 SignalHub 现有文档、Lists、表格交互和治理边界。
```

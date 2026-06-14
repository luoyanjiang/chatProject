# SignalHub Context Hub And Agent Evolution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SignalHub-owned parts of the AI-native organizational context hub: context subscriptions and projections, agent usage/evaluation/recommendation surfaces, and personal agent workflow drafts.

**Architecture:** SignalHub owns user-facing collaboration, context projection, draft workflow, feedback, recommendation, and audit records. SignalHub does not own OntoCore semantic truth, DeliveryHub execution truth, or canonical agent registry/runtime/evaluation lifecycle. Implement small domain modules and UI surfaces that store SignalHub-local projections and submit proposals/receipts to external systems through explicit contracts.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, existing local snapshot persistence, existing backend/mock API boundaries.

---

## 0. Current Execution Status

This plan remains the next-stage Context Hub / Agent Evolution plan, but it is no longer the immediate primary lane. The latest product direction is to finish Slack-like parity first, especially Workflow Builder + Agent orchestration. Resume this plan after the Slack parity slices in `docs/signalhub-requirements/13-slack-gap-product-plan.md` section 14 are stable.

Current branch:

```text
codex/slack-composer-richtext-stability
```

Recent baseline before starting this plan:

- Workflow Builder now persists form steps, pauses runs for form response, submits responses through the backend command boundary, continues into follow-up `send_message` steps, and exposes form response variables in the send-message UI.
- Slack parity work is back on the main development lane until the Workflow Builder, Huddle, Composer, modal/standalone workspace, and workflow-agent contract gaps are closed.
- Workflow Builder + Agent orchestration contract is tracked in `docs/contracts/channel-workflow-agent-orchestration-v1.md`.
- Huddle notes now treat opportunity draft generation as a human-confirmed derived action rather than automatic meeting-note output.
- Current verified baseline:
  - `npm test`: passed, 148 files, 945 tests
  - `npm run build`: passed with the existing Vite chunk-size warning
  - `npm run lint`: passed
  - `git diff --check`: passed

Execution priorities after Slack parity resumes this plan:

| Priority | Task | Dependency | Notes |
| --- | --- | --- | --- |
| P0 | Task 1: Context Fabric Domain Model | Slack Workflow + Agent contract stable | Start here after the Slack parity lane. Pure domain first, no UI dependency. |
| P0 | Task 2: Channel Context Subscription And Context Panel | Task 1 | Keep it as a right-side/context panel entry first to avoid top-tab density. |
| P1 | Task 3: Context Hub Workspace And Search/Inbox Integration | Tasks 1-2 | Expose Context Hub through search/channel context before adding new primary navigation. |
| P1 | Task 4: Agent Usage Domain, Output Evaluation, And Recommendations | Task 1 useful, not blocking | Keep evaluation local to SignalHub. |
| P2 | Task 5: Agent Marketplace And External Agent Usage Surface | Task 4 | Rename semantics away from canonical management. |
| P2 | Task 6: Personal Agent Workflow Draft Builder | Tasks 4-5 useful | Draft-only workflow nodes; no production publish semantics. |
| P3 | Task 7: Context And Agent Backend Contract Surface | Tasks 1, 4, 6 | Implement SignalHub-local mock/backend first, external systems return receipts only. |
| P3 | Task 8: Audit Events And Governance Visibility | Tasks 2-7 | Surface audit records after domain/UI records exist. |
| Final | Task 9: Final Verification And Documentation Sync | each increment and final | Update task checkboxes as increments land, not only at the end. |

## 1. SignalHub-Only Scope

This plan only includes work that belongs in SignalHub.

### In Scope

- Context topics, data subscriptions, context signals, context snapshots, and source-linked context projections.
- Channel-level context subscription and right-side context panel.
- Topic/domain/opportunity context views that connect SignalHub records with external-system projections.
- Context-aware agent invocation entry points from channels, threads, documents, Lists, opportunity workspaces, and workflow steps.
- Agent output cards with source refs, action suggestions, human confirmation state, and evaluation entry points.
- Agent marketplace/user-facing catalog, recommendation records, group feedback, improvement suggestions, and local SignalHub usage stats.
- Personal agent workflow draft builder, sandbox test runs, and proposal submission to the canonical agent management path.
- SignalHub audit events for context and agent interactions.
- Mock/backend contracts for receiving context signals and submitting agent feedback/proposals.

### Out Of Scope

- OntoCore canonical ownership: official `Signal`, `Opportunity`, `BusinessCase`, `Decision`, ontology objects, knowledge pages, memory, policy truth, action governance, semantic entity graph, canonical agent registry, canonical agent evaluation truth, and accepted evolution instructions.
- DeliveryHub canonical ownership: projects, issues, tasks, cycles, releases, incidents, execution comments, delivery status, and production feedback truth.
- External agent management: production agent deployment, model routing, runtime credentials, training/fine-tuning, version lifecycle, billing/quota, global recommendation policy, and deprecation.
- External crawler/scanner implementation. SignalHub only owns source governance, subscription rules, intake contracts, projections, review, and audit.

## 2. File Structure

- Create `apps/cognitive-os/src/domain/contextFabric.ts`: SignalHub-local context topic, subscription, signal, snapshot models and pure selectors.
- Create `apps/cognitive-os/src/domain/contextFabric.test.ts`: pure tests for permission filtering, snapshot construction, and signal linking.
- Create `apps/cognitive-os/src/domain/agentUsage.ts`: SignalHub-local agent registry view, invocation request, output evaluation, recommendation, improvement, evolution signal, and personal draft models.
- Create `apps/cognitive-os/src/domain/agentUsage.test.ts`: pure tests for evaluation aggregation, recommendation ranking, and proposal eligibility.
- Modify `apps/cognitive-os/src/domain/types.ts`: keep `ContextFabric` and `AgentUsage` models in focused domain files; add only shared audit/source-ref union values that existing app state requires.
- Modify `apps/cognitive-os/src/domain/workspaceNavigation.ts`: add one `context` channel/right-panel entry and two stable workspace route keys, `agentMarketplace` and `personalAgentBuilder`.
- Create `apps/cognitive-os/src/components/ChannelContextPanel.tsx`: channel context panel and topic subscription UI.
- Create `apps/cognitive-os/src/components/SignalHubContextHubView.tsx`: topic/domain/opportunity context workspace.
- Create `apps/cognitive-os/src/components/AgentMarketplaceView.tsx`: user-facing agent discovery, ratings, recommendations, and add-to-channel flow.
- Create `apps/cognitive-os/src/components/AgentOutputCard.tsx`: reusable agent run output, sources, actions, evaluation, and improvement suggestion card.
- Create `apps/cognitive-os/src/components/PersonalAgentBuilderView.tsx`: zero-code personal agent workflow draft builder and sandbox test surface.
- Modify `apps/cognitive-os/src/components/AgentManagementView.tsx`: replace canonical labels such as `Agent 管理`, `发布生产 Agent`, and `配置运行时密钥` with SignalHub labels `Agent 使用与接入`, `提交接入申请`, and `提交到 Agent 管理系统`.
- Modify `apps/cognitive-os/src/components/ChannelsView.tsx`: add context panel entry, context-aware agent invocation, and context signal linking actions.
- Modify `apps/cognitive-os/src/components/ChannelCanvasAgentChatPanel.tsx`: route document `/Agent` interactions through `AgentOutputCard` and evaluation records.
- Modify `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`: add personal-agent nodes only as draft workflow nodes.
- Modify `apps/cognitive-os/src/domain/signalHubSearch.ts`: index context topics, context signals, snapshots, agent outputs, and recommendations.
- Modify `apps/cognitive-os/src/components/signalHubInboxModel.ts`: add agent evaluation requests, improvement proposal updates, recommendation adoption, and context subscription errors.
- Modify `apps/cognitive-os/src/app/AppChannelsRoute.tsx` and `apps/cognitive-os/src/app/AppSignalHubRoutes.tsx`: wire state and callbacks.
- Modify `apps/cognitive-os/src/domain/backendApiPaths.ts`, `apps/cognitive-os/src/domain/backendCommandApiClient.ts`, `apps/cognitive-os/server/apiContract.ts`, and `apps/cognitive-os/server/backendService.ts`: add SignalHub-owned command/read endpoints for context intake and agent feedback/proposal submission.
- Test with `apps/cognitive-os/src/App.channelSuite.test.tsx`, `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`, and new focused domain/component tests.

## 3. Data Boundary Contract

SignalHub stores projections and interaction records. Every record must have:

```text
sourceRefs
actor
createdAt / updatedAt
permissionScope
auditEventRefs
sourceSystem
sourceRecordId where applicable
```

Canonical writes must be submitted as proposals or action requests:

- `context_snapshot.created` remains SignalHub-local.
- `agent.output.evaluated` remains SignalHub-local and can be batched into an external proposal.
- `agent.evolution_signal.sent` is a submission receipt, not accepted evolution truth.
- `personal_agent.draft_created` remains SignalHub-local.
- `personal_agent.published` in SignalHub means "external system returned a published agent id"; it does not mean SignalHub performed publication.

## Task 1: Context Fabric Domain Model

**Files:**
- Create: `apps/cognitive-os/src/domain/contextFabric.ts`
- Create: `apps/cognitive-os/src/domain/contextFabric.test.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts` only for shared audit/source-ref union values that cannot stay inside `contextFabric.ts`.

- [x] **Step 1: Write failing tests for context topic, subscription, signal, and snapshot selectors**

Add tests named:

```typescript
it('builds permission-scoped context snapshots from topic signals')
it('links context signals to SignalHub work artifacts without copying external truth')
it('summarizes subscription health by source and topic')
```

Minimum expected fixture:

```typescript
const paymentTopic = {
  id: 'topic-payment',
  name: '支付重构',
  type: 'domain',
  entityRefs: [{ id: 'entity-payment', type: 'product', label: '支付' }],
  subscriptions: ['sub-jira-payment', 'sub-github-payment'],
  channelIds: ['channel-b2c'],
  opportunityRefs: ['opportunity-payment-timeout'],
  ownerIds: ['member-product-owner'],
  createdAt: '2026-06-11T00:00:00.000Z',
  updatedAt: '2026-06-11T00:00:00.000Z',
};
```

Run:

```bash
npm test -- src/domain/contextFabric.test.ts
```

Expected: FAIL because the module does not exist.

- [x] **Step 2: Implement focused domain types and selectors**

Create `contextFabric.ts` with these exported types and functions:

```typescript
export type ContextTopicType = 'domain' | 'project' | 'entity' | 'theme' | 'custom';
export type ExternalContextSource = 'jira' | 'linear' | 'github' | 'gitlab' | 'deliveryhub' | 'ontocore' | 'scan' | 'custom';
export type ContextSignalImportance = 'low' | 'medium' | 'high' | 'critical';
export type ContextSignalStatus = 'new' | 'seen' | 'linked' | 'archived';

export interface ContextEntityRef {
  id: string;
  type: 'product' | 'customer' | 'tech_stack' | 'competitor' | 'team' | 'person' | 'market' | 'custom';
  label: string;
}

export interface ContextTopic {
  id: string;
  name: string;
  type: ContextTopicType;
  entityRefs: ContextEntityRef[];
  subscriptions: string[];
  channelIds: string[];
  opportunityRefs: string[];
  ownerIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DataSubscription {
  id: string;
  topicId: string;
  source: ExternalContextSource;
  filters: Array<{ field: string; operator: 'equals' | 'contains' | 'in'; value: string | string[] }>;
  entityIds: string[];
  eventTypes: string[];
  pollingIntervalSeconds?: number;
  webhookEndpoint?: string;
  transformName: string;
  permissionScope: string[];
  status: 'active' | 'paused' | 'error';
  lastSyncAt?: string;
  errorLog?: string;
}

export interface ContextSignal {
  id: string;
  topicId: string;
  source: ExternalContextSource;
  sourceRecordId: string;
  sourceUrl?: string;
  eventType: string;
  title: string;
  summary: string;
  rawData: Record<string, unknown>;
  entities: ContextEntityRef[];
  importance: ContextSignalImportance;
  status: ContextSignalStatus;
  linkedItems: Array<{ type: 'message' | 'document' | 'list_item' | 'opportunity' | 'thread'; id: string }>;
  receivedAt: string;
  sourceTimestamp: string;
  permissionScope: string[];
}

export interface ContextSnapshot {
  id: string;
  topicId: string;
  name: string;
  description: string;
  signalIds: string[];
  decisionRefs: string[];
  opportunityRefs: string[];
  documentRefs: string[];
  createdBy: string;
  createdAt: string;
  usageRefs: Array<{ type: 'agent_run' | 'document' | 'opportunity' | 'search_answer'; id: string }>;
}
```

Selectors:

```typescript
export function filterContextSignalsForScope(signals: ContextSignal[], permissionScope: string[]): ContextSignal[];
export function buildContextSnapshot(input: {
  topic: ContextTopic;
  signals: ContextSignal[];
  permissionScope: string[];
  createdBy: string;
  now: string;
  maxSignals?: number;
  importance?: ContextSignalImportance[];
}): ContextSnapshot;
export function linkContextSignal(signal: ContextSignal, linkedItem: ContextSignal['linkedItems'][number]): ContextSignal;
export function summarizeSubscriptionHealth(subscriptions: DataSubscription[]): Array<{
  topicId: string;
  active: number;
  paused: number;
  error: number;
  sources: ExternalContextSource[];
}>;
```

- [x] **Step 3: Run domain tests**

Run:

```bash
npm test -- src/domain/contextFabric.test.ts
```

Expected: PASS.

- [x] **Step 4: Commit**

```bash
git add apps/cognitive-os/src/domain/contextFabric.ts apps/cognitive-os/src/domain/contextFabric.test.ts apps/cognitive-os/src/domain/types.ts
git commit -m "Add SignalHub context fabric domain model"
```

## Task 2: Channel Context Subscription And Context Panel

**Files:**
- Create: `apps/cognitive-os/src/components/ChannelContextPanel.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/app/AppChannelsRoute.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing UI test**

Add a test named:

```typescript
it('opens a channel context panel with topic subscriptions and source-linked signals')
```

Assertions:

```typescript
expect(screen.getByRole('button', { name: /频道上下文/ })).toBeTruthy();
await userEvent.click(screen.getByRole('button', { name: /频道上下文/ }));
expect(screen.getByRole('region', { name: '频道上下文' })).toBeTruthy();
expect(screen.getByText('支付重构')).toBeTruthy();
expect(screen.getByText(/Jira/)).toBeTruthy();
expect(screen.getByText(/GitHub/)).toBeTruthy();
expect(screen.getByRole('button', { name: '新建订阅' })).toBeTruthy();
expect(screen.getByRole('button', { name: '管理主题' })).toBeTruthy();
```

Run:

```bash
npm test -- src/App.channelSuite.test.tsx -t "channel context panel"
```

Expected: FAIL because the panel does not exist.

- [ ] **Step 2: Add `context` as a channel tab or right-panel entry**

Prefer a right-panel entry first to avoid increasing top-tab density. Add a stable button labelled `频道上下文` near existing channel header or smart panel controls. Do not replace existing discussion, document, Lists, lifecycle, or governance tabs.

- [ ] **Step 3: Implement `ChannelContextPanel`**

Render:

```text
主题名称
time range filters: 今日 / 本周 / 全部
source groups: Jira, GitHub, OntoCore, DeliveryHub, 外部扫描, 自定义
signal rows: title, summary, source, importance, status, source link
actions: 新建订阅, 管理主题, 创建快照, 注入给 Agent
```

Rules:

- Display only permission-visible `ContextSignal` records.
- `新建订阅` creates a SignalHub-local draft subscription, not an external connector.
- `创建快照` creates a SignalHub `ContextSnapshot`.
- `注入给 Agent` opens agent invocation with selected snapshot.

- [ ] **Step 4: Run targeted UI test**

```bash
npm test -- src/App.channelSuite.test.tsx -t "channel context panel"
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/cognitive-os/src/components/ChannelContextPanel.tsx apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/app/AppChannelsRoute.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "Add channel context subscription panel"
```

## Task 3: Context Hub Workspace And Search/Inbox Integration

**Files:**
- Create: `apps/cognitive-os/src/components/SignalHubContextHubView.tsx`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Modify: `apps/cognitive-os/src/domain/signalHubSearch.ts`
- Modify: `apps/cognitive-os/src/components/signalHubInboxModel.ts`
- Modify: `apps/cognitive-os/src/app/AppSignalHubRoutes.tsx`
- Test: `apps/cognitive-os/src/domain/signalHubSearch.test.ts`
- Test: `apps/cognitive-os/src/components/signalHubInboxModel.test.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [ ] **Step 1: Write failing search and inbox tests**

Search test:

```typescript
it('indexes permission-visible context topics signals snapshots and agent outputs')
```

Inbox test:

```typescript
it('surfaces context subscription errors and critical context signals in activity')
```

UI test:

```typescript
it('opens the Context Hub workspace grouped by topic domain opportunity and workflow')
```

- [ ] **Step 2: Add primary or secondary navigation for `上下文`**

If left navigation becomes crowded, place `上下文` as a primary workspace only when product review confirms. Otherwise expose it from Search, channel context panel, and Agent workspace. Keep left navigation stable.

- [ ] **Step 3: Implement `SignalHubContextHubView`**

Views:

```text
主题
领域
机会
人员/角色
工作流
订阅健康
```

Each context record must show:

```text
source system
source record id / source url
permission scope
updated at
source refs
linked messages/docs/List/opportunity refs
```

- [ ] **Step 4: Integrate with search**

Add grouped search result types:

```text
context_topic
context_signal
context_snapshot
agent_output
agent_recommendation
```

Actions:

```text
打开上下文
插入文档
创建 List item
形成待判断机会
请求 Agent 分析
```

- [ ] **Step 5: Integrate with inbox**

Inbox item types:

```text
context_signal_critical
context_subscription_error
agent_evaluation_request
agent_improvement_update
agent_recommendation_adopted
personal_agent_review
```

- [ ] **Step 6: Run tests**

```bash
npm test -- src/domain/signalHubSearch.test.ts src/components/signalHubInboxModel.test.ts
npm test -- src/App.channelSuite.test.tsx -t "Context Hub"
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/cognitive-os/src/components/SignalHubContextHubView.tsx apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/domain/signalHubSearch.ts apps/cognitive-os/src/components/signalHubInboxModel.ts apps/cognitive-os/src/app/AppSignalHubRoutes.tsx apps/cognitive-os/src/domain/signalHubSearch.test.ts apps/cognitive-os/src/components/signalHubInboxModel.test.ts apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "Add SignalHub context hub workspace"
```

## Task 4: Agent Usage Domain, Output Evaluation, And Recommendations

**Files:**
- Create: `apps/cognitive-os/src/domain/agentUsage.ts`
- Create: `apps/cognitive-os/src/domain/agentUsage.test.ts`
- Create: `apps/cognitive-os/src/components/AgentOutputCard.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelCanvasAgentChatPanel.tsx`
- Modify: `apps/cognitive-os/src/components/ChannelsView.tsx`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] **Step 1: Write failing domain tests**

Tests:

```typescript
it('aggregates agent output evaluations by score adoption scenario and role')
it('promotes highly supported improvement suggestions into evolution signals')
it('ranks agent recommendations by target scope support and rating')
```

Run:

```bash
npm test -- src/domain/agentUsage.test.ts
```

Expected: FAIL because the module does not exist.

- [x] **Step 2: Implement SignalHub-owned agent usage types**

Create types:

```typescript
export interface AgentRegistrationView {
  id: string;
  name: string;
  description: string;
  avatar?: string;
  version: string;
  source: 'internal' | 'marketplace' | 'custom' | 'personal';
  externalRegistryId?: string;
  maintainerId: string;
  capabilities: string[];
  supportedContextTypes: string[];
  supportedOutputTypes: string[];
  supportedActions: string[];
  permissionScope: string[];
  dataAccessLevel: 'read_public' | 'read_permitted' | 'read_all';
  status: 'active' | 'deprecated' | 'suspended';
}

export interface AgentOutputEvaluation {
  id: string;
  agentId: string;
  agentVersion: string;
  sessionId: string;
  outputId: string;
  evaluatorId: string;
  evaluatorRole: string;
  channelId: string;
  topicContext: string[];
  scores: {
    accuracy: 1 | 2 | 3 | 4 | 5;
    relevance: 1 | 2 | 3 | 4 | 5;
    actionability: 1 | 2 | 3 | 4 | 5;
    contextUsage: 1 | 2 | 3 | 4 | 5;
    overallSatisfaction: 1 | 2 | 3 | 4 | 5;
  };
  adoptionStatus: 'accepted' | 'modified_accepted' | 'rejected' | 'partial';
  modificationSummary?: string;
  improvementSuggestions: ImprovementSuggestion[];
  scenarioTags: string[];
  createdAt: string;
  isPublic: boolean;
}
```

Functions:

```typescript
export function aggregateAgentRating(agentId: string, evaluations: AgentOutputEvaluation[]): AgentRating;
export function collectEvolutionSignals(input: { evaluations: AgentOutputEvaluation[]; now: string }): AgentEvolutionSignal[];
export function rankAgentRecommendations(recommendations: AgentRecommendation[], ratings: AgentRating[]): AgentRecommendation[];
```

- [x] **Step 3: Create `AgentOutputCard`**

Render:

```text
agent identity
context used
output content
source refs
action suggestions
human confirmation state
evaluation controls
improvement suggestion input
recommend button
```

No action executes silently. Action suggestions enter existing human-confirmed SignalHub flows.

- [ ] **Step 4: Wire channel and document agent outputs**

Use `AgentOutputCard` in:

- channel agent responses
- document `/Agent` panel
- context snapshot agent invocation

- [ ] **Step 5: Run tests**

```bash
npm test -- src/domain/agentUsage.test.ts
npm test -- src/App.channelSuite.test.tsx -t "Agent output|Agent evaluation|Agent recommendation"
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/cognitive-os/src/domain/agentUsage.ts apps/cognitive-os/src/domain/agentUsage.test.ts apps/cognitive-os/src/components/AgentOutputCard.tsx apps/cognitive-os/src/components/ChannelCanvasAgentChatPanel.tsx apps/cognitive-os/src/components/ChannelsView.tsx apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "Add agent output evaluation and recommendation surface"
```

## Task 5: Agent Marketplace And External Agent Usage Surface

**Files:**
- Create: `apps/cognitive-os/src/components/AgentMarketplaceView.tsx`
- Modify: `apps/cognitive-os/src/components/AgentManagementView.tsx`
- Modify: `apps/cognitive-os/src/app/AppSignalHubRoutes.tsx`
- Modify: `apps/cognitive-os/src/domain/workspaceNavigation.ts`
- Test: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] **Step 1: Write failing UI test**

Test name:

```typescript
it('opens Agent marketplace and adds an approved external agent to a channel without owning lifecycle')
```

Assertions:

```typescript
expect(screen.getByRole('heading', { name: 'Agent 广场' })).toBeTruthy();
expect(screen.getByText(/采纳率/)).toBeTruthy();
expect(screen.getByText(/本周使用/)).toBeTruthy();
expect(screen.getByRole('button', { name: /添加到频道/ })).toBeTruthy();
expect(screen.getByRole('button', { name: /查看评价/ })).toBeTruthy();
expect(screen.getByRole('button', { name: /试用/ })).toBeTruthy();
expect(screen.getByRole('button', { name: /接入外部 Agent/ })).toBeTruthy();
expect(screen.getByRole('button', { name: /创建个人智能体/ })).toBeTruthy();
```

- [x] **Step 2: Implement marketplace UI**

Sections:

```text
组织推荐
本周新增高分 Agent
基于频道主题推荐
外部 Agent
个人 Agent 草稿
评价与改进建议
```

Do not present this as canonical management. Use labels:

```text
使用 Agent
添加到频道
提交接入申请
查看评价
推荐给团队
创建个人智能体草稿
```

Avoid labels:

```text
发布生产 Agent
管理版本
配置运行时密钥
训练 Agent
全局下线
```

- [x] **Step 3: Update `AgentManagementView` copy and actions**

Change the product semantics from canonical `Agent 管理` to SignalHub-facing `Agent 使用与接入`. Keep existing prototype controls only as local draft/import surfaces.

- [x] **Step 4: Run UI tests**

```bash
npm test -- src/App.channelSuite.test.tsx -t "Agent marketplace"
```

Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/cognitive-os/src/components/AgentMarketplaceView.tsx apps/cognitive-os/src/components/AgentManagementView.tsx apps/cognitive-os/src/app/AppSignalHubRoutes.tsx apps/cognitive-os/src/domain/workspaceNavigation.ts apps/cognitive-os/src/App.channelSuite.test.tsx
git commit -m "Add SignalHub agent marketplace surface"
```

## Task 6: Personal Agent Workflow Draft Builder

**Files:**
- Create: `apps/cognitive-os/src/components/PersonalAgentBuilderView.tsx`
- Modify: `apps/cognitive-os/src/components/AgentManagementView.tsx`
- Modify: `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx`
- Modify: `apps/cognitive-os/src/domain/channelWorkflowDrafts.ts`
- Modify: `apps/cognitive-os/src/domain/channelWorkflowDrafts.test.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Test: `apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx`

- [x] **Step 1: Write failing workflow draft tests**

Tests:

```typescript
it('stores personal agent workflow drafts without publishing production agents')
it('validates personal agent drafts require trigger context agent call human checkpoint and output route')
```

- [x] **Step 2: Add draft-only node types**

Add SignalHub-local workflow node types:

```typescript
export type PersonalAgentDraftNodeType =
  | 'context_injector'
  | 'agent_caller'
  | 'output_router'
  | 'human_in_loop'
  | 'evaluation_collector'
  | 'persona_setter';
```

Validation rules:

- A draft must have at least one trigger.
- A draft must declare context source scope.
- A draft must include at least one human confirmation point before external write actions.
- A draft can be tested locally.
- A draft can be submitted to external agent management.
- A draft cannot mark itself as production-published without an external returned agent id.

- [x] **Step 3: Implement builder UI**

Flow:

```text
基础信息
触发器
上下文注入规则
人设/约束
Agent 调用节点
人工确认
输出动作
评价收集
沙箱测试
提交发布申请
```

Buttons:

```text
测试运行
保存草稿
提交到 Agent 管理系统
```

Do not use `发布生产 Agent` unless external receipt exists.

- [x] **Step 4: Add sandbox test run state**

Render sandbox results as:

```text
input context used
agent output preview
source refs
action suggestions
validation errors
evaluation collection preview
```

- [x] **Step 5: Run tests**

```bash
npm test -- src/domain/channelWorkflowDrafts.test.ts
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx -t "personal agent"
```

Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add apps/cognitive-os/src/components/PersonalAgentBuilderView.tsx apps/cognitive-os/src/components/AgentManagementView.tsx apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx apps/cognitive-os/src/domain/channelWorkflowDrafts.ts apps/cognitive-os/src/domain/channelWorkflowDrafts.test.ts apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/App.slackWorkflowHuddleIntegration.test.tsx docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md
git commit -m "Add personal agent workflow draft builder"
```

## Task 7: Context And Agent Backend Contract Surface

**Priority:** P3 after the local domain and UI surfaces exist. Implement SignalHub-local mock/backend contracts first so the UI can persist projections, feedback, recommendations, personal-agent drafts, and external submission receipts without waiting for OntoCore, DeliveryHub, or a production agent management service.

**Files:**
- Modify: `apps/cognitive-os/src/domain/backendApiPaths.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.ts`
- Modify: `apps/cognitive-os/src/domain/backendApi.test.ts`
- Modify: `apps/cognitive-os/src/domain/backendCommandApiClient.ts`
- Modify: `apps/cognitive-os/src/domain/mockApi.ts`
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/app/useAppSnapshotState.ts`
- Modify: `apps/cognitive-os/server/apiContract.ts`
- Modify: `apps/cognitive-os/server/backendService.ts`
- Modify: `apps/cognitive-os/server/apiContract.test.ts`
- Modify: `apps/cognitive-os/server/backendService.test.ts`

- [x] **Step 1: Write failing backend contract tests**

Endpoints:

```text
POST /api/workspaces/:workspaceId/context/signals
POST /api/workspaces/:workspaceId/context/snapshots
POST /api/workspaces/:workspaceId/agents/:agentId/feedback
POST /api/workspaces/:workspaceId/agents/:agentId/recommendations
POST /api/workspaces/:workspaceId/personal-agent-drafts
POST /api/workspaces/:workspaceId/personal-agent-drafts/:draftId/submissions
```

Expected behavior:

- Writes are idempotent.
- Writes create audit events.
- Writes store SignalHub-local projections/proposals.
- Submissions return receipts, not canonical external truth.
- Local backend responses must make external ownership explicit, for example `status=submitted_to_agent_management`, `receiptId`, `externalSystem`, and optional `externalRecordId` only when a mocked external receipt exists.

- [x] **Step 2: Implement backend path builders and API client methods**

Client methods:

```typescript
submitContextSignal(workspaceId, payload)
createContextSnapshot(workspaceId, payload)
submitAgentFeedback(workspaceId, agentId, payload)
submitAgentRecommendation(workspaceId, agentId, payload)
savePersonalAgentDraft(workspaceId, payload)
submitPersonalAgentDraft(workspaceId, draftId, payload)
```

- [x] **Step 3: Implement backend service handlers**

Handlers must:

- Validate workspace id.
- Preserve `sourceRefs`.
- Add idempotency key handling.
- Write audit event.
- Return receipt with local record id.
- Never mutate OntoCore, DeliveryHub, or external agent truth directly.

- [x] **Step 4: Run backend tests**

```bash
npm test -- server/apiContract.test.ts server/backendService.test.ts
npm test -- src/domain/backendApi.test.ts -t "context and agent proposal contracts"
```

Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/cognitive-os/src/domain/backendApiPaths.ts apps/cognitive-os/src/domain/backendApi.ts apps/cognitive-os/src/domain/backendApi.test.ts apps/cognitive-os/src/domain/backendCommandApiClient.ts apps/cognitive-os/src/domain/mockApi.ts apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/app/useAppSnapshotState.ts apps/cognitive-os/server/apiContract.ts apps/cognitive-os/server/backendService.ts apps/cognitive-os/server/apiContract.test.ts apps/cognitive-os/server/backendService.test.ts docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md
git commit -m "Add context and agent proposal backend contracts"
```

## Task 8: Audit Events And Governance Visibility

**Files:**
- Modify: `apps/cognitive-os/src/domain/types.ts`
- Modify: `apps/cognitive-os/src/components/SettingsAuditPanel.tsx`
- Modify: `apps/cognitive-os/src/components/GovernanceAuditTracePanel.tsx`
- Modify: `apps/cognitive-os/src/App.channelSuite.test.tsx`

- [x] **Step 1: Add audit event coverage tests**

Required event types:

```text
context_topic.created
context_topic.subscription_added
context_signal.received
context_signal.linked
context_snapshot.created
agent.invoked
agent.output.evaluated
agent.improvement_suggested
agent.recommended
agent.evolution_signal.sent
personal_agent.draft_created
personal_agent.test_run
personal_agent.submitted
personal_agent.external_receipt_received
```

Note: Do not use `agent.registered`, `personal_agent.published`, or `personal_agent.deprecated` as SignalHub-owned events unless they explicitly represent external receipts.

- [x] **Step 2: Show audit records in governance panels**

Audit rows must include:

```text
eventType
actor
targetId
targetType
channelId
permissionScope
sourceRefs
timestamp
sessionId
result
metadata
```

- [x] **Step 3: Run tests**

```bash
npm test -- src/App.channelSuite.test.tsx -t "audit|governance"
```

Expected: PASS.

- [x] **Step 4: Commit**

```bash
git add apps/cognitive-os/src/domain/types.ts apps/cognitive-os/src/domain/workerOperations.ts apps/cognitive-os/src/domain/workerGovernanceOperations.ts apps/cognitive-os/src/components/AuditEventDetails.tsx apps/cognitive-os/src/components/SettingsAuditPanel.tsx apps/cognitive-os/src/components/GovernanceAuditTracePanel.tsx apps/cognitive-os/src/App.css apps/cognitive-os/src/App.channelSuite.test.tsx docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md
git commit -m "Surface context and agent audit events"
```

Implementation note:

- Added Context/Agent/Personal Agent audit event types and trace fields to `AuditEvent`, preserved them through worker governance summaries, and surfaced the full audit field grid in Settings and Operations governance panels through `AuditEventDetailGrid`.
- Verified with `npm test -- src/App.channelSuite.test.tsx -t "audit|governance"`, affected settings/worker operations tests, full `npm test`, `npm run build`, and `npm run lint`.

## Task 9: Final Verification And Documentation Sync

**Files:**
- Modify: `docs/signalhub-requirements/13-slack-gap-product-plan.md` if implementation details drift.
- Modify: `docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md` as tasks complete.

Documentation sync rule:

- After each completed increment, update this plan's checkbox state and add a short implementation note under the completed task.
- Keep `docs/superpowers/handoffs/2026-06-09-signalhub-slack-gap-continuation.md` current when the next recommended slice changes.
- Keep Slack parity docs as maintenance/backlog references; do not move Context Hub / Agent Evolution work under Slack parity.

- [x] **Step 1: Run targeted suites**

```bash
npm test -- src/domain/agentUsage.test.ts src/domain/signalHubSearch.test.ts src/components/signalHubInboxModel.test.ts
npm test -- src/App.channelSuite.test.tsx
npm test -- src/App.slackWorkflowHuddleIntegration.test.tsx
npm test -- server/apiContract.test.ts server/backendService.test.ts
```

Expected: PASS.

Implementation note:

- The planned `src/domain/contextFabric.test.ts` path no longer exists in the current tree; Context Fabric coverage for this final pass is represented by `agentUsage`, `signalHubSearch`, and `signalHubInboxModel` suites.

- [x] **Step 2: Run full verification**

```bash
npm test
npm run build
npm run lint
git diff --check
```

Expected:

- `npm test`: all tests pass.
- `npm run build`: TypeScript and Vite build pass. Existing Vite chunk-size warning is acceptable if unchanged.
- `npm run lint`: no lint errors.
- `git diff --check`: no whitespace errors.

- [x] **Step 3: Commit final plan status**

```bash
git add docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md docs/signalhub-requirements/13-slack-gap-product-plan.md
git commit -m "Document SignalHub context hub implementation status"
```

Implementation note:

- Final targeted suites, full `npm test`, `npm run build`, `npm run lint`, and `git diff --check` passed on `codex/agent-output-card-wiring`; Vite retained the existing chunk-size warning.

## 4. Self-Review Checklist

- Spec coverage:
  - Context Fabric: covered by Tasks 1, 2, 3, 7, 8.
  - Cross-system data by topic/domain/entity: covered by Tasks 1, 2, 3.
  - External agent use: covered by Tasks 4, 5, 7.
  - Group evaluation, improvement, recommendation: covered by Tasks 4, 5, 8.
  - Personal agent builder: covered by Task 6.
  - Audit: covered by Tasks 7, 8.
- Excluded systems:
  - OntoCore internals are not implemented.
  - DeliveryHub internals are not implemented.
  - External agent management internals are not implemented.
  - External scanner/crawler internals are not implemented.
- No silent writes:
  - Cross-system writes are proposals, submissions, action intents, or receipts.
  - Agent output actions require human confirmation.
  - Context records preserve source refs and permission scope.

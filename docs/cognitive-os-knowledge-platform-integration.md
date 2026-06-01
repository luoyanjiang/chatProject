# SignalHub 与 OntoCore 双向集成设计

## 1. 集成边界

OntoCore 是 NexaOS 中独立的本体、知识、决策、动作与治理核心，负责可靠知识抽取、长期知识沉淀、领域本体、概念关系、正式 BusinessCase/Decision、知识版本、检索增强、动作治理和公司级记忆。

SignalHub 不重复建设这些能力，只负责：

- 捕获沟通和发现过程上下文。
- 组织证据链、假设、草案、调研和复盘。
- 生成 AI 友好的知识、Opportunity、BusinessCase、Decision 和学习提案。
- 调用 OntoCore 获取本体、案例、约束、知识缺口、正式 Opportunity 和 Decision 状态。
- 记录每次 OntoCore 交互的来源、权限、结果和审计。

命名兼容：现有代码、schema、endpoint 中的 `knowledge-platform` / `KnowledgePlatform` 仍是历史实现名，当前架构含义为 OntoCore 集成边界。

## 2. SignalHub 调用 OntoCore

### 2.1 `searchKnowledgeContext`

用于 Idea、Opportunity workspace、频道 Daily Diff 查询相关知识、证据、约束和正式对象。

输入：

```json
{
  "workspaceId": "default",
  "sourceObjectType": "Idea",
  "sourceObjectId": "idea-roi",
  "query": "预算审批链条和 ROI 证明材料",
  "channelId": "channel-sales",
  "permissionScope": "channel-sales",
  "intent": "evidence_support"
}
```

输出：

```json
{
  "knowledgeItems": [],
  "cases": [],
  "patterns": [],
  "risks": [],
  "confidence": 0.82
}
```

### 2.2 `resolveOntologyRefs`

把频道主题、Idea、指标、任务、SignalCandidate 和 Opportunity workspace 映射到本体节点。

典型用途：

- 立项包生成时确定业务领域、产品能力、服务流程。
- 生产 pipeline 拆解时选择模板。
- 复盘时把经验挂回正确本体节点。

### 2.3 `detectKnowledgeGaps`

发现当前 Idea 或 Opportunity 缺少哪些可靠知识。

输出应支持：

```text
缺少客户场景知识
缺少指标口径
缺少历史失败案例
缺少合规约束
缺少产品能力定义
```

### 2.4 `recommendReusablePatterns`

根据机会、Idea、项目类型返回可复用模式、模板和历史方案。

用于：

- AI 调研论证。
- 立项包拆解。
- 项目任务模板生成。
- 复盘行动建议。

### 2.5 `syncKnowledgeIntake`

同步 Cognitive OS 产出的知识对象。

对象类型：

```text
ChannelKnowledgePacket
KnowledgeCandidate
IdeaResearchDossier
ProjectInitiationPackage
DecisionLog
ExperimentResult
WorkOrderLearningEntry
PostLaunchReviewSession
```

## 3. OntoCore 回调 SignalHub

正式接入路径：

```text
POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
```

企业模式下，OntoCore relay 使用 `x-cognitive-os-service-account-id` 传递服务账号身份；该账号需要在目标 workspace 上显式授予 `knowledge.approve_callback`。HMAC 签名继续用于校验消息完整性，服务账号身份用于 RBAC 和审计 actor 归因。

该命令不会直接改写最终业务判断，而是把回调落成可追踪资源：

- `KnowledgeInteractionRecord`：记录回调方向、来源、知识库引用、本体引用和状态。
- `Signal`：生成带权限约束的机会信号，进入频道/Opportunity 后续处理。
- `Opportunity`：当回调带 `opportunityId` 时，追加知识交互、信号和本体引用。
- `WorkflowOutboxItem`：本体冲突类回调进入人工审批，避免 AI 自动越权处理高风险知识冲突。
- `AuditEvent`：形成 `knowledge.callback_received` 审计事件。

### 3.1 `knowledgeUpdated`

知识条目或本体节点更新后，通知相关频道、Opportunity、Idea 或项目。

产品表现：

- 频道出现“相关知识已更新”提示。
- Idea 详情页出现“知识依据已变化”风险提醒。
- 已立项项目可触发复查行动项。

### 3.2 `similarCaseFound`

知识平台发现相似项目、历史案例或失败模式。

产品表现：

- Opportunity 雷达增加相似案例。
- Idea 论证页补充历史证据。
- 反方审查员可以自动生成风险提醒。

### 3.3 `ontologyConflictDetected`

当前 Idea、指标或项目拆解与已有本体定义冲突。

产品表现：

- Validation Lab 显示冲突原因。
- 立项质量门增加 blocker。
- 频道管理员或业务负责人确认后继续。

### 3.4 `knowledgeGapConfirmed`

知识平台确认某个知识缺口真实存在。

产品表现：

- 创建调研任务或外部扫描任务。
- 标记 Idea 的知识支撑度不足。
- 允许把知识缺口作为新的 Opportunity。

### 3.5 `patternRecommended`

知识平台推荐可复用业务模式、服务蓝图或项目模板。

产品表现：

- 立项包拆解时自动引用模板。
- Production Pipeline 生成更贴合业务领域的 workstream。
- 复盘时对比模板预期与实际结果。

## 4. KnowledgeInteractionRecord

Cognitive OS 应记录每次知识平台交互：

```ts
interface KnowledgeInteractionRecord {
  id: string;
  workspaceId: string;
  direction: 'outbound_query' | 'outbound_sync' | 'inbound_callback';
  operation: string;
  sourceObjectType: string;
  sourceObjectId: string;
  channelId?: string;
  ideaId?: string;
  permissionScope: string;
  requestedBy: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked';
  confidence?: number;
  linkedKnowledgeIds: string[];
  ontologyRefs: string[];
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}
```

## 5. 治理原则

- Cognitive OS 只能查询用户有权限访问的知识。
- 知识平台返回的内容必须带权限标签和敏感等级。
- `KnowledgeInteractionRecord` 必须携带可解析权限上下文，优先使用 `channelId`、`permissionScope=channel:*`、`ideaId`、`projectPackageId` 或 `sourceRefs`。Cognitive OS 的资源读取会按这些字段回溯频道权限；无法回溯来源的旧记录只对具备整表审计权限的角色可见。
- 跨频道推荐默认只展示脱敏摘要。
- 正式知识同步需要频道管理员或知识管理员确认。
- 知识平台回调不能直接改业务状态，只能生成推荐、警报、行动项或质量门 blocker。
- 所有交互必须进入 audit、outbox 或 worker run，便于追溯和重放。

## 6. 外部扫描与 Agent Worker 边界

外部信息扫描服务保持独立部署，不进入 Cognitive OS 主进程。Cognitive OS 只维护信息源、扫描任务、权限范围和回调收件箱；扫描服务负责抓取、去重、摘要、来源保留和初步结构化，然后把标准化结果回写。

推荐链路：

```text
Cognitive OS external_scanner_jobs
  -> External Scanner Service
  -> POST /api/external-scanner/webhooks/results
  -> ExternalInformationScanRun
  -> Signal / CognitiveDiff / AgentRuntimeTask
```

Agent Worker 同样作为独立 worker 运行。它消费 `workflow_outbox_items` 中的 `agent_run` 任务，读取 Idea、Research Playbook、本体/知识上下文和外部扫描摘要，完成调研后只回写标准运行事实：

```ts
interface AgentRuntimeRun {
  id: string;
  taskKind: 'idea_research' | 'discussion_intervention' | 'production_work_order';
  actor: string;
  channelId?: string;
  ideaId?: string;
  inputRefs: string[];
  outputRefs: string[];
  outputSummary?: string;
  researchArtifacts?: AgentRuntimeResearchArtifact[];
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked';
}
```

`AgentRuntimeResearchArtifact` 必须包含：

- `findings`：调研结论，不能只给建议。
- `evidenceRefs`：内部知识、外部扫描、频道讨论、项目数据等可追溯来源。
- `riskSignals`：反证、失败模式或风险边界。
- `nextActions`：可由人确认后进入行动队列的下一步。
- `confidence`：给质量门评分使用。

UI 只消费这些标准事实，不依赖 worker 在同进程内运行。调研产物进入 Idea 判断材料前，必须先经过质量门；未通过质量门的产物只能生成补证行动，不能直接进入立项依据。

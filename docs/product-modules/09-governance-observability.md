# 09 Governance & Observability 治理与可观测性

## 1. 模块目标

治理与可观测性负责确保 AI 建议、外部写入、知识同步、项目交接和 worker 执行可控、可追溯、可恢复。

## 2. 治理框架

对齐 NIST AI RMF：

```text
Govern：角色、权限、审批链、AI policy
Map：识别场景、风险、受影响对象
Measure：置信度、证据质量、错误率、业务影响
Manage：阻断、人工接管、降级、复盘
```

## 3. 风险等级

```text
L0：内部整理，不影响外部系统，自动执行。
L1：低风险研究动作，自动执行。
L2：低风险协作动作，可自动执行但限频。
L3：业务影响动作，需要人确认。
L4：高风险动作，需要审批或双人确认。
```

## 4. 审批对象

```text
知识正式同步
跨频道原文推荐
高风险行动项
立项批准
外部项目系统写入
AI 工单执行
dead-letter 重新入队
敏感信息推荐
```

## 5. 后台运营面板

继续强化以下视图：

- Backend worker cycle
- Workflow outbox
- Connector job
- Agent runtime run
- Resource mutation batch
- External scanner run
- Knowledge platform interaction
- Governance approval queue
- Dead-letter queue
- Innovation operations summary: Signal、Opportunity、KnowledgeInteraction、AgentTrace

每个视图都需要：

```text
状态
最近运行时间
处理数量
失败数量
阻塞原因
重试次数
幂等键
关联对象
负责人或 owner
可执行操作
```

Playbook 调研任务进入行动队列后，后台运营面板需要把它显示为一条 `agent_run` outbox，并露出：

- 调研任务 id：`researchTaskId`
- Playbook id：`playbookId`
- 技能 id：`skillId`
- 来源引用：`sourceRefs`
- Worker 成功后的 `AgentRuntimeRun` 输入/输出引用
- Worker 成功后的 `AgentRuntimeRun.researchArtifacts`：产物数量、摘要、证据引用、风险信号、下一步动作
- 对应 `ActionItem` 的状态桶：调研总数、待处理、待审批、运行中、阻塞、完成
- Worker 成功后的行动闭环：来源行动标记为 `Completed`，并产生 `research_playbook_task.action_completed` 审计事件

这样管理员能判断任务是卡在队列、worker、Agent Runtime，还是已经产出可复核调研结论但等待人工处理。

## 6. 关键运行对象

```ts
interface OperationsFailureSignal {
  id: string;
  source:
    | 'outbox'
    | 'connector'
    | 'agent_runtime'
    | 'resource_mutation'
    | 'external_scanner'
    | 'knowledge_platform'
    | 'innovation_signal';
  severity: 'info' | 'warning' | 'critical';
  reason: string;
  ownerRole: string;
  nextAction: string;
  createdAt: string;
}
```

## 7. 可观测性要求

- 所有 command 都有 audit event。
- 所有外部写入都进入 outbox 或 connector job。
- 所有 worker 批次都有 run record。
- 所有资源批次有 receipt。
- 所有 Agent 动作有 trace。
- 所有知识平台交互有 KnowledgeInteractionRecord。
- 所有失败都能进入 retry、blocked 或 dead-letter。

## 8. 产品体验

运营人员看到的不是日志堆，而是可处置信号：

```text
这个任务为什么失败
影响哪个频道/Idea/项目
是否可以重试
谁应该处理
是否会重复写入外部系统
需要什么权限或配置
```

## 9. 验收标准

- outbox、connector、agent、scanner、knowledge interaction 都能被后台看到。
- 失败项有明确 blocker 和 owner。
- dead-letter 可以被筛选和重新入队。
- 资源写入批次能展示涉及表、对象数、首错和幂等重复命中。
- 创新运营总览能展示 Signal、Opportunity、知识交互和 AgentTrace 摘要。
- 知识平台失败和高热受限 Signal 能进入统一失败线索。

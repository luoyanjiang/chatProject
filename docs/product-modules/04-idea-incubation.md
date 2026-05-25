# 04 Idea Incubation Idea 孵化

## 1. 模块目标

Idea Incubation 负责把 Opportunity 转换为可论证的 Idea，并通过证据、假设、反证、反馈和实验建议让 Idea 逐步变靠谱。

## 2. Idea 页面结构

```text
顶部：Idea 标题、状态、Owner、来源 Opportunity、成熟度
左侧：生命周期与关键动作
中间：讨论、AI 调研、实验记录
右侧：证据图、假设账本、知识引用、反证和风险
```

## 3. HypothesisLedger 假设账本

```ts
interface HypothesisRecord {
  id: string;
  ideaId: string;
  statement: string;
  type: 'customer' | 'business' | 'product' | 'technical' | 'data' | 'go-to-market' | 'risk';
  status: 'untested' | 'supported' | 'weakened' | 'disproved' | 'needs_experiment';
  evidenceRefs: string[];
  counterEvidenceRefs: string[];
  ownerRole?: string;
  lastReviewedAt?: string;
}
```

## 4. EvidenceGraph 证据图

证据来源：

```text
频道消息
外部扫描信号
知识平台条目
历史项目案例
业务指标
用户/客户反馈
复盘学习
AI 调研引用
```

证据图应支持：

- 查看证据类型
- 查看证据强度
- 查看支持或反驳哪个假设
- 查看权限和敏感等级
- 追溯到原始上下文

## 5. Idea 成熟度评分

6 个维度：

| 维度 | 说明 |
| --- | --- |
| 证据强度 | 是否有足够内部、外部、数据和历史证据 |
| 问题清晰度 | 对象、场景、痛点和边界是否明确 |
| 知识支撑度 | 知识平台是否有相关本体、案例和模式 |
| 反证充分度 | 是否看过失败案例、限制条件和替代解释 |
| 实验可行性 | 是否能低成本验证关键假设 |
| 业务价值 | 收益、战略匹配、影响范围和时效性 |

输出：

```text
Need Framing
Need Evidence
Run Experiment First
Ready for Validation
Ready for Project
Do Not Proceed
```

## 6. 交互

```text
指定 Owner
补充证据
标记反证
新增假设
请求 AI 调研
生成实验卡
生成立项包
驳回或归档
```

Owner 指派必须选择来源频道内的人类成员，并由频道管理员确认；系统通过 `idea-owner-assignment` 命令写入 `ownerName`、`idea.owner_assigned` 审计事件，Raw / Enriched Idea 在指派后进入 Researching。

Idea 讨论页采用 IM 形态，消息写回来源频道的 `ChannelMessage`，并自动携带 `[Idea:{ideaId}]` 引用，保证后续知识抽取、复盘和审计可以从频道上下文回溯到具体 Idea。频道 IM 本身支持引用回复和分享帖子，消息会保存被引用作者、内容预览、分享标题和链接，帮助 AI 识别讨论中的反驳、补充、承接、共识关系和外部证据来源。

讨论消息可被人工快速提取为 `证据`、`假设`、`反证` 或 `风险`。提取结果写回当前 `IdeaRecord` 的结构化字段，并产生 `idea.discussion_extracted` 审计事件，使自然讨论能逐步转成可评分、可调研、可立项的判断材料。其中反证进入独立的 `CounterEvidence`，并在证据图中形成 `counter_evidence:* -> hypothesis:*` 的 `contradicts` 链接；风险仍作为执行和运营约束单独管理。

AI 辅助调研必须生成可回放的 `AgentRuntimeRun`。本地模式下也要写入 `agentRuntimeRuns`，记录 `taskKind=idea_research`、输入 Idea/证据/知识引用/`research-playbook:*` 和输出调研 dossier；后端模式下走 Agent Runtime API 持久化。`research-playbook:*` 表示本次调研采用的研究技能组合，例如商业可行性深评估、轻量机会初筛、技术可行性评估或反方审查。

AI 调研页会根据 Playbook 生成调研任务队列。任务可以单独加入行动队列，形成 `ResearchPlaybookTask` 来源的 `ActionItem`，用于追踪外部扫描、知识平台查询、本体对齐、项目/业务数据验证和人工确认。

当后台 worker 成功消费这些 Playbook 调研任务时，会回写 `AgentRuntimeRun.researchArtifacts`。Idea 的 `AI 调研` 页需要把这些产物显示在 `Agent 调研产物` 区块中，至少包括：

- 调研任务标题、执行 Agent、运行状态和置信度
- `outputSummary`
- 证据引用 `evidenceRefs`
- 风险信号 `riskSignals`
- 下一步人工复核或立项判断动作 `nextActions`

这些产物不是最终立项结论，而是进入验证档案和人工确认前的可回放调研证据。每个产物必须先经过质量评分卡：只有质量门为 `ready_for_human_review` 时，产品负责人或频道管理员才可以点击 `采纳为判断材料`；质量门为“需要补证”或“需要反证审查”时，按钮置灰并显示阻塞标签，并可点击 `生成补证行动` 将阻塞原因转成 `ActionItem.origin.type = AgentArtifactQualityGate` 的行动。本地模式通过 `applyAgentResearchArtifactAcceptance` 写入当前 Idea 的结构化证据和风险字段；后端模式调用 `POST /api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance`，由后端验证 `{ ideaId, runId, artifact, actor }` 并通过 normalized resource mutation batch 持久化 `IdeaRecord`、`agent_research_artifact.accepted` 审计事件和幂等 receipt。重复采纳同一产物不能重复生成证据或风险；低质量产物只写入 `agent_research_artifact.acceptance_blocked` 审计事件，不写入 `ev-agent-artifact-*` 证据。

频道成员反馈：

```text
赞：认为值得推进
踩：认为不成立
疑问：需要补充证据
补充证据：补充材料或链接
请求调研：希望 AI 进入可行性研究
```

这些反馈会保存为候选 Idea 的计数信号，刷新后不丢失，并用于调整候选 Idea 的置信度展示和优先级标签。它不替代频道管理员确认，但能让 AI 看到组织成员对机会的早期判断温度。

## 7. AI 行为

AI 必须把输出分成：

- 已知事实
- 证据支持判断
- AI 推断
- 待验证假设
- 反证或不确定性

AI 不允许仅凭总结直接把 Idea 标记为 Ready for Project。

## 8. 验收标准

- Idea 能展示来源 Opportunity 和证据图。
- 用户能维护假设账本。
- 表情反馈能影响 AI 的推荐优先级。
- Idea 讨论消息能写入来源频道，并保留 Idea 引用。
- AI 调研动作能生成 AgentRuntimeRun 记录。
- Playbook 调研任务完成后，Idea 调研页能展示 Agent 调研产物、证据引用、风险和下一步动作。
- 人类能把 Agent 调研产物采纳为 Idea 判断材料，刷新后证据、风险和审计记录不丢失。
- 成熟度评分能解释每个维度的依据和缺口。

# 05 Validation Lab 调研论证

## 1. 模块目标

Validation Lab 负责让 AI 对 Idea 做结构化调研论证，帮助人判断是否放弃、继续观察、先实验或进入立项。

## 2. 调研输入

```text
Idea 定义
来源 Opportunity
证据图
假设账本
知识平台引用
知识缺口
外部扫描结果
历史案例
频道讨论
业务指标
```

## 3. 调研论证包结构

```ts
interface ResearchSkillTemplate {
  id: string;
  name: string;
  category:
    | 'market_landscape'
    | 'hypothesis_generation'
    | 'evidence_review'
    | 'source_router'
    | 'counter_evidence'
    | 'feasibility_scorecard';
  allowedTools: string[];
  riskLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  sourceSkillRefs: string[];
  evaluationCriteria: string[];
}

interface IdeaResearchPlaybookSnapshot {
  id: string;
  title: string;
  summary: string;
  skillIds: string[];
  outputSections: string[];
  evaluationCriteria: string[];
  sourceRefs: string[];
}

interface ValidationDossier {
  id: string;
  ideaId: string;
  status: 'drafting' | 'ready_for_human_review' | 'completed' | 'rejected';
  facts: string[];
  evidenceBackedClaims: string[];
  aiInferences: string[];
  openQuestions: string[];
  counterEvidence: string[];
  riskRegister: string[];
  knowledgeRefs: string[];
  ontologyRefs: string[];
  externalSignals: string[];
  experimentSuggestions: string[];
  recommendation: 'go_project' | 'run_experiment' | 'keep_researching' | 'no_go';
  confidence: number;
  researchPlaybook?: IdeaResearchPlaybookSnapshot;
}
```

Validation Lab 内置一个轻量的 Research Skill Registry。它借鉴 `K-Dense-AI/scientific-agent-skills` 的 `SKILL.md` 结构，但不会直接导入或执行外部 skill；v1 只把其中适合商业机会研究的方法论固化为安全的内部模板：

| 内置技能 | 借鉴来源 | 用途 |
| --- | --- | --- |
| 市场格局研究 | `market-research-reports` | 市场规模、竞争格局、客户细分、机会窗口 |
| 假设生成 | `hypothesis-generation` | 可证伪假设、竞争性解释、验证实验 |
| 证据综述 | `literature-review` | 证据筛选、主题综合、冲突证据和缺口 |
| 数据源路由 | `database-lookup` | 根据问题选择知识平台、外部扫描、项目数据和公开数据 |
| 反证审查 | `hypothesis-generation` + `literature-review` | 失败模式、替代解释、退出条件 |
| 可行性评分卡 | `market-research-reports` | ROI、准备度、数据可采集性和立项门槛 |

Playbook 是面向具体 Idea 的技能组合，而不是长报告模板。默认 Playbook 包括：

- `商业可行性深评估`：客户、收入、转化、ROI、成本、市场机会相关 Idea。
- `轻量机会初筛`：早期机会，只需要快速识别假设、证据和下一步。
- `技术可行性评估`：平台、架构、数据、AI 能力相关 Idea。
- `反方审查`：争议大、高风险或投入大的 Idea。

每个 `IdeaResearchDossier` 保存当次推荐 Playbook 的快照，包含技能、评估标准、输出分区和来源引用。这样后续即使技能模板升级，历史调研仍可回放当时的研究口径。

Playbook 不只展示研究方法，还会生成可执行调研任务计划。每个任务对应一个研究技能，并包含：

- 负责人角色：AI 研究员、AI 反方审查员、AI 本体联络员或 AI 项目转译员。
- 来源路由：知识平台、外部扫描摘要、领域本体、项目/业务数据、人工确认。
- 输入引用：`idea:*`、`idea-research-dossier:*`、`research-playbook:*`、`research-skill:*`、`external-scan-digest:*`、`knowledge:*` 等。
- 验收标准：来自技能和 Playbook 的评估标准，例如 TAM/SAM/SOM、可证伪假设、反证、ROI、数据可采集性。

用户或 AI 可以把某个 Playbook 调研任务加入行动队列，生成 `ActionItem.origin.type = ResearchPlaybookTask`。后端模式下通过 `POST /api/workspaces/:workspaceId/commands/research-playbook-task-action-queue` 写入 normalized resources，并带幂等 receipt replay；同时生成 `agent_run` outbox，由 backend worker 物化为 `AgentRuntimeRun`。这让外部扫描、知识平台查询、本体对齐、业务数据验证等调研工作进入统一运营面板，而不是停留在静态报告里。

Agent Runtime 产出的 `researchArtifacts` 进入人工采纳前会生成质量评分卡。评分卡不是替代人类判断，而是让人快速看见这份 AI 调研结论是否具备可复核基础：

| 维度 | 判断问题 | 产品表现 |
| --- | --- | --- |
| 来源覆盖 | 是否有可追溯证据，且不只引用 Idea 自身 | 显示来源覆盖分，缺少外部/知识/项目交叉验证时进入“需要补证” |
| 方法对齐 | 是否保留 task、playbook、skill 和 findings | 显示方法锚点完整度，方便回放采用了哪套研究技能 |
| 反证覆盖 | 是否主动给出风险、反例或替代解释 | 缺少反证/风险信号时进入“需要反证审查” |
| 可行动性 | 是否有置信度和下一步人工动作 | 显示质量门，例如“可人工复核”或“需要补证” |

当质量门为 `ready_for_human_review` 时，频道管理员或 Idea Owner 才能把产物采纳为判断材料；质量门未过时，卡片仍可展示，但采纳按钮会改成“需要补证”或“需要反证审查”并置灰。用户可以从卡片生成补证行动，行动来源会保留 `idea:*`、`agent-runtime-run:*` 和 `agent-research-artifact:*`，后续在行动队列、后台运营和复盘中都能追踪到原始质量门。后端命令也会复用同一质量门，绕过前端直接提交低质量产物时只记录 `agent_research_artifact.acceptance_blocked` 审计事件，不写入 Idea 证据。

## 4. 页面设计

Validation Lab 使用结构化评估板，而不是长文报告。

板块：

- Idea 定义
- 支持证据
- 反证
- 风险
- 知识平台引用
- 外部信号
- 关键假设
- 最小实验
- Go / No-Go 建议

每个板块都可展开证据来源。反证来自 `CounterEvidence` 和假设账本的反驳引用，风险只保留执行、合规、协作和运营约束，避免把“事实上反驳该 Idea 的信息”和“推进过程中可能发生的问题”混为一谈。

验证档案状态与来源调研论证状态保持一致：`ready_for_human_review` 映射为 `ready_for_review`，人类确认后的 `completed` 映射为 `confirmed`，被驳回的调研映射为 `rejected`。这样用户从立项包回到 AI 调研页时，可以清楚看到该论证是否已经被确认。

验证档案的每个板块条目都必须保留 `sourceRefs`，例如 `idea:*`、`evidence:*`、`hypothesis:*`、`counter_evidence:*`、`risk:*`、`knowledge:*` 和 `idea-research-dossier:*`。页面先以“来源 …”展示这些 refs，后续可升级为可点击展开的证据链、知识平台引用或原始讨论消息。

验证实验卡可以直接加入行动队列。生成的 `ActionItem` 必须携带 `origin.type = ValidationExperiment`、可读 `origin.label` 以及 `idea:*`、`validation-dossier:*`、`validation-experiment:*`、可选 `hypothesis:*` 来源引用，确保运营面板、审批流和复盘学习能回到原始 Idea 与验证档案。

## 5. ExperimentCard

```ts
interface ExperimentCard {
  id: string;
  ideaId: string;
  hypothesisId: string;
  title: string;
  method: 'interview' | 'prototype' | 'data_analysis' | 'landing_page' | 'manual_service' | 'ab_test';
  expectedCost: 'low' | 'medium' | 'high';
  successMetric: string;
  passCondition: string;
  failCondition: string;
  ownerRole: string;
  estimatedDurationDays: number;
}
```

## 6. AI 行为

AI 在调研时需要调用：

```text
知识平台：历史案例、本体节点、知识缺口、可复用模式
外部扫描：市场变化、竞品、法规、行业信号
内部上下文：频道讨论、项目复盘、业务指标
Research Playbook：本次调研采用哪些研究技能、输出结构和质量标准
```

AI 必须显式标记：

```text
哪些是事实
哪些是引用
哪些是推断
哪些是不确定
哪些需要实验
```

## 7. 治理规则

- 调研论证完成必须由人类确认。
- 高风险 Idea 必须至少有反方审查员评估。
- 缺少知识平台引用时，质量门不能直接进入 Ready for Project。
- AI 调研引用外部信息必须保留来源和时间。
- 外部 `SKILL.md` 只能作为方法论参考；导入真实 skill 前必须经过安全扫描、权限映射和管理员确认。
- `AgentRuntimeRun.inputRefs` 必须包含 `research-playbook:*`，保证后台运营能解释一次调研采用了什么研究路径。
- Playbook 调研任务进入行动队列后必须保留 `researchTaskId`、`playbookId`、`skillId` 和完整 `sourceRefs`。

## 8. 验收标准

- Idea 可以启动 Validation Lab。
- 调研包能展示事实、证据判断、AI 推断、待验证假设和反证。
- 能生成最小实验卡。
- 人类确认后 Idea 才能进入立项准备。
- AI 调研页能展示推荐 Research Playbook、内置研究技能、评估标准和来源引用。
- Agent 调研产物卡片能展示质量分、质量门、来源覆盖、方法对齐、反证覆盖和可行动性维度。

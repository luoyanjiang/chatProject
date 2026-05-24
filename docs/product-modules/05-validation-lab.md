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
}
```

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

## 8. 验收标准

- Idea 可以启动 Validation Lab。
- 调研包能展示事实、证据判断、AI 推断、待验证假设和反证。
- 能生成最小实验卡。
- 人类确认后 Idea 才能进入立项准备。

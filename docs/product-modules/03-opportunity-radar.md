# 03 Opportunity Radar 机会雷达

## 1. 模块目标

Opportunity Radar 将多个 Signal 和 CognitiveDiff 聚合为机会对象。Opportunity 是 Idea 之前的中间层，用来避免系统过早把所有变化都包装成方案。

## 2. 产品原则

- 机会先于方案。
- 一个 Opportunity 可以产生多个 Idea。
- 一个 Idea 必须回溯到一个或多个 Opportunity。
- 机会优先级来自证据、热度、影响和战略匹配，不来自 AI 主观兴奋度。

## 3. Opportunity 对象

```ts
interface Opportunity {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  outcome: string;
  channelIds: string[];
  signalIds: string[];
  cognitiveDiffIds: string[];
  ownerId?: string;
  status: 'emerging' | 'triaged' | 'incubating_idea' | 'watching' | 'dismissed' | 'archived';
  heatScore: number;
  evidenceStrength: number;
  businessImpact: number;
  knowledgeSupport: number;
  riskLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
  ontologyRefs: string[];
  knowledgeGapIds: string[];
  relatedIdeaIds: string[];
  createdAt: string;
  updatedAt: string;
}
```

## 4. 页面设计

### 4.1 机会雷达总览

卡片维度：

- 机会标题
- 热度
- 证据强度
- 影响范围
- 涉及频道
- 知识缺口
- 推荐 Owner
- 当前状态

筛选：

```text
领域
频道
机会状态
风险等级
证据强度
知识支撑度
是否已有 Idea
```

### 4.2 待聚合 Signal 收件箱

机会雷达顶部展示尚未进入任何 Opportunity 的 `new` Signal。频道管理员可以直接把单条 Signal 生成 Opportunity；生成后原 Signal 标记为 `promoted_to_opportunity`，新 Opportunity 保留 source refs、evidence refs、channel refs 和 ontology refs，并写入审计事件。

### 4.3 机会详情页

包括：

- Opportunity 定义
- 目标结果
- 信号来源
- 证据列表
- 相关频道和讨论
- 知识平台返回的历史案例
- 反证和风险
- 候选 Idea
- 下一步建议

机会详情必须直接展示关联 Signal 摘要，包括信号类型、来源、置信度和证据数量，避免管理员只能看到计数而无法判断机会质量。

## 5. 交互

```text
合并机会
拆分机会
指定 Owner
请求 AI 补充研究
创建 Idea
继续观察
驳回或归档
```

## 6. AI 行为

AI 可以推荐 Opportunity 聚类，但不能自动创建正式跨频道 Opportunity。默认流程：

```text
发现多个相关 Signal
-> 生成 Opportunity 建议卡
-> 权限过滤
-> 频道管理员或业务负责人确认
-> 进入机会雷达
```

## 7. 对标实践

吸收 Opportunity Solution Tree：

```text
Outcome
-> Opportunity
-> Solution Idea
-> Experiment
```

Cognitive OS 中的映射：

```text
业务目标/指标 -> Opportunity -> Idea -> ExperimentCard / ProjectInitiationPackage
```

## 8. 验收标准

- 系统可以从多个 Signal 聚合 Opportunity。
- Opportunity 可以创建一个或多个 Idea。
- Opportunity 页面能展示证据、知识引用和关联频道。
- Opportunity 合并/拆分必须保留审计记录。

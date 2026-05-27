# 02 Sensemaking 与 Daily Diff

## 1. 模块目标

Sensemaking 负责把一天内的消息、信号、外部扫描和知识平台反馈消化为“认知变化”。Daily Diff 不是日报，而是频道或组织对问题、机会、假设和风险的判断变化。

## 2. 输出内容

频道级 Daily Diff：

```text
新增主题
升温主题
降温主题
判断变化
假设增强或削弱
新风险
新知识缺口
新 Opportunity
待确认知识
建议动作
```

组织级 Daily Diff：

```text
跨频道共同问题
相似机会
冲突判断
旧问题复现
管理层关注趋势
需要协同的频道
```

## 3. CognitiveDiff 对象增强

```ts
interface CognitiveDiff {
  id: string;
  channelId: string;
  diffDate: string;
  changeType: 'new' | 'rising' | 'cooling' | 'shifted' | 'contradicted' | 'resolved' | 'reopened' | 'escalated';
  title: string;
  summary: string;
  previousState?: string;
  currentState: string;
  evidenceRefs: string[];
  relatedSignalIds: string[];
  relatedOpportunityIds: string[];
  ontologyRefs: string[];
  knowledgeGapIds: string[];
  confidence: number;
  suggestedActions: string[];
}
```

## 4. 页面设计

### 4.1 频道 Daily Diff

位于频道内可打开链接：

- 今日变化总览
- 变化列表
- 历史对比
- 相关证据
- 关联知识和本体
- 待管理员确认事项
- 频道管理员可在每日洞察或 Daily Diff 面板手动触发生成，生成后打开本频道 Diff 视图；后续定时任务复用同一后端 Daily Diff 命令边界。
- 管理员可将单条 Diff 的建议动作转入频道行动队列，系统按 `action-{diffId}` 幂等生成 ActionItem，并通过后端资源批次写入 `actions` 和 `audit_events`。
- 当 Diff 置信度或证据量达到高风险阈值时，ActionItem 状态为 `NeedsHuman`，同步写入 `workflow_outbox_items` 的 `human_approval` 审批意图。
- 频道管理员在审批队列批准或拒绝高风险 Action 后，系统必须回写 ActionItem 状态，并保留 `governance.approval_*` 与 `action.*` 双层审计。
- 已批准的 Daily Diff Action 可由频道管理员一键升级为 Idea，系统用 `idea-{diffId}` 幂等创建 `IdeaRecord`、候选知识素材和 `cognitive_diff.idea_created` 审计事件，并将原 Action 标记为 `Completed`。

### 4.2 组织认知变化

组织级页面展示：

- 热点主题
- 冲突判断
- 风险升温
- 相似机会
- 知识缺口排行
- 推荐跨频道协作

## 5. 知识平台交互

Sensemaking 需要调用：

```text
searchKnowledgeContext：查询历史判断和类似案例
resolveOntologyRefs：把主题映射到本体节点
detectKnowledgeGaps：识别知识缺口
recommendReusablePatterns：发现可复用模式
```

知识平台返回的信息必须作为引用展示，不能直接覆盖频道里的原始判断。

## 6. AI 行为

AI 需要区分：

```text
事实变化
判断变化
假设变化
情绪或关注度变化
外部环境变化
知识平台反馈变化
```

每条 diff 必须带：

- 触发原因
- 对比基线
- 证据
- 置信度
- 建议动作

## 7. 治理规则

- Daily Diff 可自动生成，但正式同步知识平台需管理员确认。
- 跨频道 Diff 默认只展示脱敏摘要。
- 涉及敏感频道的 diff 不进入组织公开雷达。
- AI 对判断变化的描述必须保留“不确定性”。

## 8. 验收标准

- 每个活跃频道每天能生成 Daily Diff。
- 频道管理员可从频道内一键生成 Daily Diff，系统写入后端资源并回到本频道 Diff 面板。
- Daily Diff 能关联 Signal、Opportunity、知识平台引用。
- 管理员能把 diff 中的建议动作转入 Action Queue。
- 同一条 diff 重复转入 Action Queue 时不应创建重复 Action。
- 高风险 diff 转入 Action Queue 时必须进入人工审批队列，低风险 diff 保持 `Suggested` 可继续流转。
- 高风险 diff 的审批结果必须回写 Action Queue，不能只关闭审批 outbox。
- 已批准的 Daily Diff Action 转为 Idea 时不能重复创建 Idea 或知识候选。
- 组织级页面能展示跨频道趋势和冲突判断。

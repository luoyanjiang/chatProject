# 01 Signal Intake 机会信号入口

## 1. 模块目标

Signal Intake 负责把频道讨论、外部扫描、知识平台反馈、项目复盘和业务数据异常统一转换为可治理的机会信号。它不是消息收件箱，而是创新漏斗的入口。

## 2. 用户价值

- 成员无需额外填表，日常讨论即可被识别为信号。
- 频道管理员能判断哪些信号值得进入机会雷达。
- AI 能把外部变化、知识缺口和内部讨论放在同一个上下文里。
- 业务负责人能看到机会从哪里来，而不是只看到最终 Idea。

## 3. 输入来源

```text
ChannelMessage：频道讨论、AI 插话、行动卡、结构化分享帖子和链接
ExternalScannerResult：独立扫描服务回传的外部信息
KnowledgeCallback：知识平台返回的知识更新、相似案例、知识缺口
PostLaunchReview：复盘中暴露的新问题或失败模式
BusinessMetricAlert：业务指标异常或指标变化
ManualSignal：人类手动标记的信号
```

## 4. Signal 对象

```ts
interface Signal {
  id: string;
  workspaceId: string;
  sourceType: 'channel_message' | 'external_scan' | 'knowledge_callback' | 'review' | 'metric_alert' | 'manual';
  sourceId: string;
  channelId?: string;
  title: string;
  summary: string;
  signalType: 'customer_pain' | 'market_change' | 'knowledge_gap' | 'risk' | 'metric_shift' | 'reuse_pattern' | 'idea_seed';
  evidenceRefs: string[];
  ontologyRefs: string[];
  confidence: number;
  sensitivity: 'public' | 'internal' | 'restricted' | 'sensitive';
  status: 'new' | 'triaged' | 'merged' | 'promoted_to_opportunity' | 'dismissed';
  recommendedAction: 'observe' | 'ask_ai_research' | 'promote_opportunity' | 'request_human_review' | 'ignore';
  createdAt: string;
}
```

## 5. 页面与交互

### 5.1 频道内信号卡

展示在频道讨论流或认知侧栏中：

- 信号标题
- 来源片段
- AI 解释
- 证据数量
- 知识平台引用
- 推荐动作

操作：

```text
标记为 Signal
忽略
合并到已有信号
请求 AI 补充调研
升级为 Opportunity
标记敏感
```

频道讨论流中的普通消息、AI 插话和结构化分享帖子都可以由频道成员人工标记为 Signal。人工标记不依赖关键词命中，会保留原消息、分享链接、操作者、频道权限和审计事件，作为“讨论内容进入机会漏斗”的低摩擦入口。

### 5.2 外部信号收件箱

用于频道管理员处理外部扫描和知识平台回调。

筛选：

```text
来源
频道
信号类型
敏感等级
置信度
是否已有 Opportunity
```

### 5.3 信号详情抽屉

展示：

- 原始内容和摘要
- 证据链
- 相关频道
- 相关本体节点
- 相似历史案例
- 权限和敏感等级
- AI 推荐理由

## 6. AI 行为

AI 可以自动创建低风险 Signal，但不能自动升级为正式 Opportunity。升级需要频道管理员或业务负责人确认。

AI 生成 Signal 时必须说明：

```text
为什么这是信号
来自哪些证据
与历史有什么不同
建议下一步
不确定性是什么
```

## 7. 治理规则

- Restricted/Sensitive 信号默认不进入跨频道雷达。
- 知识平台回调只生成 Signal 或 Action，不直接改 Idea 状态。
- 外部扫描信号必须保留 source、scanRun 和 idempotencyKey。
- 重复信号应合并，不应制造多个 Opportunity。

## 8. 验收标准

- 用户在频道发言后，AI 能生成 Signal 候选。
- 外部扫描结果能进入信号收件箱。
- 知识平台回调能生成知识更新或知识缺口 Signal。
- 管理员能把 Signal 升级为 Opportunity。
- Signal 的来源、证据、权限和状态可追溯。

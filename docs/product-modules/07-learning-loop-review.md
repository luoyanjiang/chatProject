# 07 Learning Loop 复盘学习

## 1. 模块目标

Learning Loop 负责项目上线后的状态回写、指标评估、复盘组织和知识回流，使每个项目都能改进下一轮机会识别和 Idea 判断。

## 2. 输入

```text
项目管理系统状态回写
生产工单完成情况
指标数据
Agent runtime 输出
项目成员复盘
客户/用户反馈
知识平台本体更新
```

## 3. 复盘对象

```ts
interface PostLaunchReviewSession {
  id: string;
  ideaId: string;
  projectPackageId: string;
  status: 'draft' | 'ready_for_review' | 'in_review' | 'ready_for_knowledge_intake' | 'completed';
  participants: Array<{ id: string; role: string; kind: 'human' | 'ai' }>;
  metricSummary: string;
  hypothesisResults: string[];
  lessons: string[];
  failurePatterns: string[];
  reusablePatterns: string[];
  knowledgeSync: {
    status: 'not_started' | 'ready_to_sync' | 'partially_synced' | 'synced';
    readyCount: number;
    syncedCount: number;
    targetZones: string[];
  };
  suggestedActions: string[];
  knowledgeIntakePackageId?: string;
}
```

## 4. 页面设计

复盘页分区：

- 项目目标和上线状态
- 指标达成情况
- 假设验证结果
- 偏差和原因
- 成功模式
- 失败模式
- 可复用经验
- 后续行动
- 知识平台同步状态
- 反向机会信号
- Opportunity / Idea 评分影响

## 5. 指标评估

系统根据立项包成功指标生成分析模型：

```text
指标口径
埋点事件
数据库表和字段
SQL 草案
时间窗口
达成阈值
偏差解释
```

知识平台可返回指标本体、历史口径和相似项目对照。

## 6. AI 角色

复盘教练负责：

- 组织议程
- 对齐目标和指标
- 追问偏差原因
- 区分事实和解释
- 形成学习条目
- 生成知识平台 intake 包

反方审查员负责：

- 查找幸存者偏差
- 识别错误归因
- 对比失败案例
- 提醒不可复用边界

## 7. 知识回流

同步对象：

```text
WorkOrderLearningEntry
ExperimentResult
DecisionLog
FailurePattern
ReusablePattern
MetricDefinition
PostLaunchReviewSession
LearningLoopFailurePattern
LearningLoopReusablePattern
LearningLoopImpactResult
```

知识平台返回：

```text
本体更新状态
知识条目 ID
相似案例链接
后续知识缺口
推荐复用场景
```

## 8. 闭环影响

复盘不是终点，而是下一轮机会扫描的输入。系统应把复盘结果转成三类影响：

- 新 Signal：失败模式生成 `metric_shift` 或 `risk` 信号，可复用模式生成 `reuse_pattern` 信号。
- Opportunity 更新：根据复盘健康度、知识同步完成度、可复用模式和失败模式调整 evidenceStrength、knowledgeSupport、heatScore 和状态。
- Idea 状态：闭环完成后标记为 Completed，并保留可追溯的复盘来源。

## 9. 验收标准

- 项目状态回写后能触发复盘。
- 复盘页能展示指标、假设、经验和失败模式。
- 学习条目能同步知识平台。
- 复盘结果能影响相关 Opportunity 和 Idea 的后续评分。
- 完成复盘后能生成下一轮机会扫描 Signal。

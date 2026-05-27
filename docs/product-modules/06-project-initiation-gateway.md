# 06 Project Initiation Gateway 立项网关

## 1. 模块目标

立项网关负责把成熟 Idea 转换为可审批项目草案，并推送到外部项目管理系统。它不是一键启动项目，而是一键生成可审批、可追溯、可生产调度的立项包。

## 2. 立项质量门

进入立项前必须检查：

```text
问题是否明确
目标对象是否明确
场景是否明确
证据是否足够
关键假设是否列出
假设台账是否已生成
反证是否处理
风险是否识别
验收指标是否存在
知识平台引用或知识缺口是否完整
知识平台冲突是否清理
Owner 是否明确
资源约束是否可见
```

输出：

```text
Ready for Project
Run Experiment First
Need More Research
Do Not Proceed
```

## 3. ProjectInitiationPackage 产物

必须包含：

- Project Charter
- Business Case
- PRD 草案
- 服务蓝图草案
- 实施路线图
- 初始 backlog
- 风险登记
- 假设清单
- 决策日志
- 验收指标
- 知识平台引用
- Signal -> Opportunity -> Idea -> Evidence -> Hypotheses 来源链路
- EvidenceGraph 节点和关系
- HypothesisLedger 假设台账
- KnowledgeInteraction refs 和 ontology refs
- 已采纳 Agent 调研产物 refs，用于追溯哪些 AI Playbook 研究结论进入了立项判断

## 4. 页面设计

立项包页面分区：

```text
项目概要
问题和机会
目标对象和场景
证据和假设
方案假设
范围和非范围
产品/服务拆解
里程碑和任务
风险和依赖
指标和验收
知识引用
来源链路
假设台账
证据图
决策日志
审批与交接
```

## 5. 项目管理系统映射

```text
summary.title -> Project.name
problem + opportunity -> Project.description
scope -> Project.scope
assumptions -> Assumption log
risks -> Risk register
success_metrics -> Metrics
roadmap.milestones -> Milestones
product_or_service_breakdown -> Epics / Workstreams
knowledge_links -> Project docs / references
evidence -> Evidence attachments
decision_log -> Pages / Project notes
traceability.signalIds -> Project custom fields / page refs
traceability.opportunityId -> Project custom fields / project page
traceability.hypothesisIds -> Assumption log / requirement doc
traceability.ontologyRefs -> Design constraints / knowledge refs
traceability.agentResearchArtifactIds -> AI research provenance custom fields / project page
```

## 6. Pipeline Adapter 行为

Adapter 根据项目类型和知识平台返回的模板拆解：

```text
产品功能型
服务交付型
运营实验型
AI Agent/自动化型
数据分析型
内部流程改造型
```

每个任务必须包含：

```text
任务目标
输入
输出
验收标准
依赖
负责人角色
风险
知识引用
对应假设
对应指标
```

## 7. 治理规则

- 立项提交和批准必须落审计。
- 外部系统写入必须通过 connector job 和 outbox。
- 高风险立项需要频道管理员或项目管理员 token。
- 知识平台冲突或缺口可成为质量门 blocker。

## 8. 验收标准

- Ready Idea 能生成立项包草案。
- 质量门能明确展示 blocker。
- 立项包能展示 Signal -> Opportunity -> Idea -> Evidence -> Hypotheses 来源链路。
- Plane/Jira/飞书 Pages 能包含知识引用、关键假设、本体引用和决策依据。
- 审批后能创建项目管理系统 connector job。
- 外部项目、任务和文档回执能回写到 Cognitive OS。

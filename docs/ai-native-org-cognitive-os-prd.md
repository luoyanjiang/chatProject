# SignalHub AI 原生组织信号发现平台 PRD 与产品设计文档

版本：v0.1  
日期：2026-05-20  
状态：讨论稿，已按 NexaOS 命名校正

命名校正：本文早期用 `Cognitive OS` 描述当前系统。按最新架构，整体平台名为 `NexaOS`，当前仓库对应 `SignalHub`，即企业沟通、信号发现和机会识别平台。`OntoCore` 负责本体、知识、正式决策、动作与治理核心；`DeliveryHub` 负责项目执行、研发生产对接和交付反馈。详细边界见 [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md)。

## 1. 背景与定位

AI 原生组织需要一种新的信息系统：它不是传统 IM、项目管理工具或知识库，而是 NexaOS 中连接组织沟通、AI 参与、认知变化、机会识别、决策准备、交付交接和反馈学习的 SignalHub 产品面。

本产品的核心判断是：

> 组织的知识不是工作结束后才整理出来的，而是在沟通、写作、争论、决策、执行和复盘过程中持续生成的。

因此，本系统的目标不是要求人类额外填写知识表单，而是在自然沟通过程中捕获主题、关系、假设、判断、场景、模式、分歧和行动信号，并把这些产出转成 AI 和人类都能使用的结构化资产。

## 2. 产品一句话

让组织在日常沟通中自动捕获认知变化，把弱信号整理为可审阅的 SignalCandidate 和机会工作空间，并将成熟的机会论证提交 OntoCore 决策后进入 DeliveryHub 或外部交付系统。

## 3. 产品边界

本产品承担：

- 频道协作与主题沉淀。
- AI 角色参与讨论。
- 日常沟通中的默会知识捕获。
- 每日认知变化总结。
- 跨频道关联推荐。
- AI 自动触发低风险后续动作。
- SignalCandidate 生成、审阅、聚类和机会工作空间。
- 机会 Canvas、论证、BusinessCase 草案和 Decision 草案。
- 对接 OntoCore、DeliveryHub、外部扫描服务和外部项目/生产系统。

本产品不承担：

- 长期知识库存储本体。
- 正式 ReviewedSignal、Opportunity、BusinessCase、Decision 和 ActionRequest 的语义真相。
- 完整项目管理执行系统。
- 直接替代研发、设计、部署、运营系统。
- 高风险业务动作的自动审批。
- 绕过人类确认的正式立项。

系统边界：

```text
SignalHub 负责沟通、捕获、发现、草案和上下文
OntoCore 负责本体、知识、决策、动作、治理和语义真相
DeliveryHub 负责项目执行、研发生产对接、发布和交付反馈
外部扫描服务负责爬取、解析和外部信息采集
```

## 4. 核心产品原则

1. 人类自由表达，AI 后台结构化。
2. 原始语境永远保留，摘要不能替代原文。
3. 事件优先，摘要、日报、知识候选都是事件的派生产物。
4. 每日输出认知 diff，而不是普通日报。
5. AI 可以主动发现关联和触发动作，但不能越过权限和确认边界。
6. 知识必须保留证据链、适用边界、置信度和敏感等级。
7. 一键立项不是一键执行，而是一键生成可审批项目草案。
8. 产品/服务拆解必须基于业务知识库、本体库和历史案例。
9. 自动化不能制造管理负担。
10. 执行结果必须回流，否则系统不会进化。

## 5. 目标用户

### 5.1 普通成员

参与频道讨论，查看 AI 摘要、被动接收与自己相关的提醒、确认个人相关事项。

### 5.2 频道管理员

管理频道、成员、AI 角色、AI 参与模式、跨频道推荐、知识候选和行动项。

### 5.3 组织管理员

管理组织级权限、自动化策略、AI 行为审计、敏感等级、审批规则和系统集成。

### 5.4 业务负责人

查看主题雷达、Idea 成熟度、立项包、项目状态回流和组织级认知变化。

### 5.5 AI 角色

以专家同事、主持人、研究员、知识管理员、反方审查员、执行协调员等角色参与频道工作。

### 5.6 外部系统

知识库、项目管理系统、生产 pipeline、数据平台、CRM、工单、文档和会议系统。

## 6. 一级模块

产品包含 8 个一级模块：

```text
1. 频道 Channels
2. AI 角色 AI Roles
3. 每日认知变化 Daily Diff
4. 主题雷达 Topic Radar
5. AI 行动队列 Action Queue
6. Idea 中心 Idea Center
7. 立项网关 Project Initiation Gateway
8. 知识输出与 Pipeline 集成 Integrations
```

## 7. 频道 Channels

频道是组织思考和默会知识生成的主要容器。

### 7.1 频道类型

```text
领域型频道：长期知识空间，如客户洞察、产品战略、AI 销售方法论。
议题型频道：围绕阶段性问题或机会，如中型客户转化率下降。
项目型频道：围绕已进入执行阶段的项目。
复盘型频道：围绕事故、实验、项目或运营结果复盘。
```

频道之间不是树状层级，而是图状关系。一个议题频道可以关联多个领域频道，AI 可以发现并推荐跨频道关系。

### 7.2 频道创建

频道可以由人类或 AI 建议创建。

AI 默认不能直接创建正式频道，只能生成频道建议卡，由频道管理员或组织管理员确认。

频道建议卡字段：

```text
建议频道名
频道类型
创建原因
触发信号
关联证据
关联已有频道
建议参与人
AI 默认参与模式
预期产出
归档条件
权限范围
敏感等级
```

### 7.3 频道界面

推荐三栏结构：

```text
左侧：频道列表、主题、成员、频道状态
中间：人类自然讨论流
右侧：AI 结构化侧栏
```

AI 侧栏显示：

```text
当前主题
关键观点
隐含假设
争议点
开放问题
决策记录
候选知识
相关频道
建议动作
Idea 候选
```

### 7.4 频道生命周期

```text
Created -> Active -> Decision -> Execution -> Review -> Archived -> Reopened
```

领域型频道可以长期 Active；议题型、项目型和复盘型频道应有明确归档条件。

## 8. AI 角色

### 8.1 默认角色

默认 AI 角色是“专家同事”。

默认参与模式是“协作模式”：AI 可在关键时机主动发言，但必须克制、可解释、可关闭。

### 8.2 可选角色

```text
专家同事：提出洞察、反例、专业判断和机会。
主持人：推动讨论收敛、拆解分歧、维护议程。
研究员：查找内部外部资料，补充证据。
知识管理员：提取概念、关系、模式、场景、假设和决策。
反方审查员：识别风险、漏洞、反例和不可行条件。
数据分析师：查询指标、解释数据变化、验证假设。
执行协调员：将讨论转成行动项、任务、里程碑和负责人。
合规观察员：处理权限、隐私、客户承诺、法律和合规风险。
```

### 8.3 参与模式

```text
观察模式：不发言，只做后台结构化和候选知识提取。
响应模式：仅被 @ 或明确提问时发言。
协作模式：关键节点主动加入，默认模式。
主持模式：主动推动讨论、收敛和任务化。
```

观察模式细分：

```text
静默参与：不发言，但可提取知识。
静默不记忆：不发言，也不写入长期知识候选。
完全排除：AI 不进入该频道。
```

### 8.4 多 AI 共存规则

同一触发事件默认只允许一个主发言 AI。其他 AI 在后台提供候选意见，由频道协调器合并输出。

高风险角色可以抢占，例如合规观察员和安全观察员。

### 8.5 治理与审批规则

频道治理需要作为产品一等能力展示，而不是只存在于后台配置：

```text
频道管理员：可邀请成员、添加 AI 角色、确认知识推荐、批准高风险动作。
频道成员：可参与讨论、查看权限范围内的总结和候选知识。
AI 专家同事：可观察、响应、提出候选知识和 Idea，但不能确认入库或批准高风险动作。
AI 主持/研究员：可在指定模式下推动讨论、调研和结构化，但必须受频道管理员规则约束。
```

关键确认点：

```text
知识推荐：AI 可生成候选知识包，频道管理员确认后才进入知识库 outbox。
跨频道推荐：AI 可以主动发现关联，但推荐给目标频道前需要来源频道和目标频道管理员确认。
高风险动作：L2 以上进入人工审批链，L3 外部系统写入必须至少 1 名频道创建者确认，L4 需要双人控制。
审计要求：每次确认、驳回、外部写入和 worker 执行结果都必须进入审计事件或 worker run。
```

每条 AI 主动发言必须带元信息：

```text
发言类型：追问 / 总结 / 证据补充 / 风险提醒 / 收敛建议
触发原因
置信度
是否建议写入长期知识
涉及的证据
```

## 9. 信息单元与事件模型

系统不应只存消息，而要把消息和行为转换成可追踪事件。

### 9.1 原始层

```text
消息
会议记录
文档编辑
文件上传
链接引用
AI 发言
人类确认
项目状态变化
外部数据变化
```

### 9.2 结构化抽取层

```text
Observation：观察
Claim：判断
Assumption：假设
Evidence：证据
CounterEvidence：反证
Question：开放问题
Decision：决策
Rationale：决策理由
Tension：矛盾或张力
Pattern：模式
Scenario：场景
Heuristic：经验规则
IdeaSeed：Idea 种子
ActionSignal：行动信号
```

### 9.3 可行动层

```text
KnowledgeCandidate
IdeaRecord
ActionItem
ProjectInitiationPackage
CognitiveDiff
TopicSnapshot
Recommendation
RetrospectiveRecord
```

## 10. 每日认知变化 Daily Diff

Daily Diff 是系统的核心能力。它不是日报，而是组织认知的版本差异。

### 10.1 频道级 Daily Diff

每天针对每个频道输出：

```text
新增主题
升温主题
降温主题
判断变化
假设增强或削弱
新风险
新 Idea
决策和待决事项
待确认知识
建议动作
```

每条变化必须包含：

```text
变化类型
历史对比
证据来源
置信度
敏感等级
建议动作
```

### 10.2 跨频道主题雷达

组织级报告输出：

```text
多个频道共同讨论的问题
反复出现的客户/产品/指标/竞品
旧问题复现
新机会升温
频道之间的判断冲突
需要管理层关注的趋势
```

### 10.3 变化类型

```text
New：新出现
Rising：明显升温
Cooling：热度下降
Shifted：判断发生变化
Contradicted：与历史判断冲突
Resolved：问题已解决
Reopened：旧问题重新出现
Escalated：风险或优先级上升
Merged：多个主题应合并
Split：一个主题应拆分
```

## 11. 主题雷达 Topic Radar

主题是比消息更长期的认知对象。

### 11.1 主题状态机

```text
Seed -> Emerging -> Active -> Decision -> Experiment -> Settled -> Archived -> Reopened
```

### 11.2 主题页面

主题页面展示：

```text
主题定义
当前状态
历史变化
相关频道
相关人
相关知识库条目
相关证据
相关 Idea
相关行动项
相关项目
下一步建议
```

### 11.3 稳定主题 ID

系统必须维护稳定主题 ID。不同表达如“ROI 证明”“价值证明”“客户内部说服材料”可能属于同一主题。

主题合并、拆分、改名都必须记录历史。

## 12. 跨频道关联推荐

AI 可以主动发现频道之间的关联，但不能自动搬运内容。

### 12.1 推荐流程

```text
发现关联
-> 权限过滤
-> 生成推荐卡
-> 目标频道管理员确认
-> 弱关联进入频道
-> 使用结果回流
```

### 12.2 推荐类型

```text
相关案例
历史决策
相似问题
反例
可复用模式
关联专家
关联数据
关联频道
```

### 12.3 权限等级

```text
L0：只提示可能相关，不暴露来源和内容。
L1：推荐脱敏摘要。
L2：推荐结构化知识片段，不含原始讨论。
L3：推荐原始片段引用。
L4：推荐加入源频道或合并频道。
```

默认推荐 L1 或 L2。L3 和 L4 需要更高权限。

## 13. AI 行动队列 Action Queue

Action Queue 是所有 AI 自动触发动作的治理入口。

### 13.1 行动来源

```text
频道讨论
每日认知变化
跨频道关联
业务数据异常
知识库反馈
复盘结果
人类手动请求
```

### 13.2 行动类型

```text
建议创建频道
启动研究任务
请求人类确认
提醒相关人
生成实验方案
创建任务
推送候选知识
发起复盘
```

### 13.3 风险等级

```text
L0：内部整理动作，自动执行。
L1：低风险研究动作，自动执行。
L2：低风险协作动作，可自动执行但限频。
L3：业务影响动作，需要人确认。
L4：高风险动作，必须审批或多人确认。
```

默认策略：

```text
自动执行到 L1
L2 限频
L3 以上必须确认
```

### 13.4 行动项字段

```text
标题
来源频道
触发原因
动作类型
风险等级
证据链
相关主题
建议负责人
AI 角色
预计成本
预期收益
截止时间
当前状态
需要人类做什么
```

状态：

```text
Suggested
Approved
Running
Blocked
NeedsHuman
Completed
Rejected
Expired
Archived
```

## 14. Idea 中心

Idea 是从讨论进入立项和生产的中间对象。

### 14.1 Idea 来源

```text
人类手动创建
频道讨论中 AI 识别
每日认知变化触发
跨频道模式发现
知识库空白或冲突
外部信息变化
业务指标异常
项目复盘结果
```

### 14.2 Idea 状态机

```text
Raw Idea
Enriched Idea
Researching
Researched
Needs Experiment
Validated
Project Candidate
Project Draft Created
Approved Project
In Production
Completed
Archived
Rejected
```

### 14.3 Idea 页面

Idea 页面包含：

```text
概览
问题与场景
证据链
假设清单
AI 调研论证
产品/服务拆解预览
立项准备度
操作区
```

### 14.4 立项准备度 Readiness Score

评分维度：

```text
战略匹配度
用户/客户价值
证据强度
业务收益
技术可行性
数据可用性
资源可行性
风险可控性
知识库覆盖度
时间敏感度
```

输出：

```text
Ready for Project
Need More Research
Run Experiment First
Do Not Proceed
```

## 15. AI 调研论证包

Idea 进入立项前，AI 自动生成调研论证包。

内容包括：

```text
Idea 定义
问题背景
目标用户/客户
需求场景
价值假设
证据链
相关业务知识
相关本体概念
历史类似案例
外部调研
可行性分析
风险与反例
关键假设
验证方式
预期收益
成本估算
资源需求
建议优先级
Go / No-Go / Need More Evidence
```

调研包必须区分：

```text
事实
证据支持的判断
AI 推断
待验证假设
反例和不确定性
```

## 16. 立项网关 Project Initiation Gateway

立项网关负责把成熟 Idea 转换成标准立项包。

### 16.1 一键立项含义

一键立项不是一键启动项目，而是：

```text
一键生成可审批项目草案
```

正式启动仍需要人类确认或外部项目系统审批。

### 16.2 立项前预检

点击“准备立项”后，AI 先检查：

```text
问题是否明确
目标对象是否明确
场景是否明确
证据是否足够
关键假设是否列出
风险是否识别
验收指标是否存在
知识库引用是否完整
是否有 owner
是否有资源约束
```

预检结果：

```text
可立项
建议先实验
需要补充调研
不建议推进
```

### 16.3 立项包产物

通过预检后，AI 生成：

```text
项目章程 Project Charter
业务论证 Business Case
PRD 草案
服务蓝图草案
实施路线图
里程碑
工作流/模块拆解
初始 Backlog
风险登记
假设清单
验收指标
知识库引用
```

## 17. ProjectInitiationPackage 标准模板

`ProjectInitiationPackage` 是 Idea 页面、立项网关、Pipeline Adapter 和项目管理系统之间的核心契约。

### 17.1 顶层结构

```json
{
  "package_id": "pip_001",
  "idea_id": "idea_001",
  "status": "draft",
  "project_type": "product_feature",
  "business_domain": "sales_conversion",
  "created_by": "ai_with_human_context",
  "owner": "pending_assignment",
  "sensitivity": "internal",
  "approval_required": true,
  "summary": {},
  "problem": {},
  "opportunity": {},
  "evidence": [],
  "assumptions": [],
  "scope": {},
  "solution_hypothesis": {},
  "product_or_service_breakdown": {},
  "success_metrics": [],
  "risks": [],
  "dependencies": [],
  "resources": {},
  "roadmap": {},
  "knowledge_links": [],
  "approval": {},
  "audit": {}
}
```

### 17.2 必填字段

```text
标题和一句话定义
目标用户/客户
明确场景
问题和业务影响
至少一条证据
至少一个关键假设
范围边界
成功指标
风险登记
知识库引用或知识缺口说明
审批状态
```

### 17.3 项目系统映射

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
```

## 18. Pipeline Adapter

Pipeline Adapter 把立项包转换成项目管理系统和生产系统可执行结构。

### 18.1 项目类型

第一版支持：

```text
产品功能型
服务交付型
运营实验型
```

后续扩展：

```text
数据分析型
内部流程改造型
AI Agent/自动化型
知识产品型
平台能力型
```

### 18.2 拆解依据

Adapter 调用：

```text
业务领域知识库
本体知识库
历史项目模板
组织角色模型
产品能力地图
服务流程模型
技术架构知识
合规约束
历史复盘案例
```

### 18.3 输出结构

```text
Project
Workstreams
Epics
Tasks
Milestones
Risks
Assumptions
Decisions
Metrics
Docs
Knowledge Links
Approval Gates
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
知识库引用
对应假设
对应指标
```

### 18.4 阶段门

```text
Gate 0：Idea 通过初筛
Gate 1：调研论证完成
Gate 2：立项包完成
Gate 3：人类批准立项
Gate 4：设计评审通过
Gate 5：测试/验证通过
Gate 6：上线/交付批准
Gate 7：复盘完成
```

## 19. 知识输出网关

知识库由另一个项目建设。本系统只负责输出高质量知识对象。

### 19.1 输出对象

```text
KnowledgeCandidate
TopicSnapshot
CognitiveDiff
DecisionRecord
AssumptionRecord
PatternRecord
ScenarioRecord
CaseRecord
IdeaRecord
ExperimentRecord
RetrospectiveRecord
```

### 19.2 输出字段

每个知识对象必须包含：

```text
对象类型
标题
摘要
来源频道
来源片段/证据
相关主题 ID
相关实体
适用场景
不适用场景
置信度
敏感等级
权限标签
创建者：人 / AI / 混合
审核状态
版本
过期/复审时间
建议写入位置
```

### 19.3 推送规则

```text
频道摘要、主题变化：自动推送临时区。
候选知识、假设、模式：自动推送候选区。
决策、复盘、方法论：管理员确认后推送。
战略、财务、人事、合规：审批后推送。
```

## 20. 自动化与治理

### 20.1 自动化策略

频道管理员可配置：

```text
自动研究：开启/关闭
自动提醒：开启/关闭
自动创建频道建议：开启/关闭
自动任务建议：开启/关闭
自动跨频道推荐：开启/关闭
最高自动执行等级：L1 / L2 / L3
敏感主题处理：只观察 / 管理员确认 / 禁止处理
```

默认：

```text
最高自动执行等级：L1
L2 允许但限频
L3 以上必须确认
```

### 20.2 审计要求

每个 AI 动作必须记录：

```text
触发时间
触发来源
触发事件
判断依据
执行的 AI 角色
使用的工具
风险等级
是否经过人确认
执行结果
后续反馈
```

### 20.3 权限原则

```text
AI 不得绕过用户权限读取频道内容。
跨频道推荐必须先经过权限过滤。
敏感信息默认脱敏后推荐。
高风险知识不能自动发布为正式知识。
高风险动作必须审批。
```

## 21. MVP 范围

第一版目标是验证“自然沟通能否稳定转化为高质量认知资产，并推动 Idea 进入可审批立项流程”。

### 21.1 MVP 包含

```text
频道与自然讨论流
AI 结构化侧栏
AI 角色基础配置
每日频道认知 Diff
主题雷达
行动队列
Idea 页面
AI 调研论证包
立项准备度评分
ProjectInitiationPackage 生成
知识库候选输出
项目管理系统草案推送
```

### 21.2 MVP 暂不包含

```text
复杂多 agent 自主执行
自动开发、测试、部署
自动客户触达
复杂资源排期
自动预算管理
全量外部情报系统
多项目组合优化
```

### 21.3 MVP 优先支持项目类型

```text
产品功能型
服务交付型
运营实验型
```

## 22. 关键流程

### 22.1 AI 建议创建频道

```text
AI 发现多个频道反复讨论同一主题
-> 生成频道建议卡
-> 管理员确认
-> 创建频道
-> 自动关联历史材料和相关人
```

### 22.2 捕获默会知识

```text
人类自然讨论
-> AI 识别隐含判断和假设
-> AI 在合适时机轻量追问
-> 形成场景、模式、经验规则和候选知识
-> 推送知识库候选区
```

### 22.3 每日认知变化触发动作

```text
Daily Diff 发现主题升温或判断变化
-> 生成结构化变化事件
-> AI 触发研究、提醒或频道建议
-> 行动队列治理
-> 结果回流频道和知识库
```

### 22.4 Idea 到立项

```text
频道中出现 Idea
-> AI 补充证据和反例
-> 人类标记值得研究
-> AI 生成调研论证包
-> Readiness Score
-> 一键生成 ProjectInitiationPackage
-> 人类确认
-> 推送项目管理系统
```

### 22.5 生产结果回流

```text
项目管理系统更新执行状态
-> 回流本系统
-> 更新 Idea 状态和频道 Daily Diff
-> 触发复盘
-> 生成知识候选
-> 推送知识库
```

## 23. 成功指标

### 23.1 使用指标

```text
频道活跃率
Daily Diff 阅读率
AI 侧栏查看率
Idea 页面访问率
行动队列处理率
```

### 23.2 质量指标

```text
主题识别准确率
重复主题合并准确率
候选知识通过率
跨频道推荐采纳率
AI 主动发言采纳率
行动建议采纳率
立项包一次通过率
```

### 23.3 噪音指标

```text
AI 发言被关闭比例
行动项驳回率
低价值提醒反馈率
错误跨频道推荐率
权限拦截率
```

### 23.4 业务闭环指标

```text
Idea 到实验转化率
实验到项目转化率
项目完成后复盘率
知识库复用次数
从发现问题到生成行动的平均时间
从 Idea 到立项包的平均时间
```

## 24. 主要风险

### 24.1 AI 噪音过高

风险：AI 生成过多提醒、行动项和建议，导致用户忽略系统。

缓解：

```text
低价值动作静默归档
相似行动自动合并
L2 以上限频
按采纳率动态调整触发阈值
```

### 24.2 过早结构化损失默会知识

风险：AI 把丰富讨论压缩成表面结论。

缓解：

```text
保留原始语境
区分摘要、观察、推断和事实
允许回到原始证据
不把未确认总结写入正式知识
```

### 24.3 权限污染

风险：AI 将一个频道的信息错误带入另一个频道。

缓解：

```text
跨频道推荐先权限过滤
默认脱敏摘要
管理员确认
敏感等级强制检查
```

### 24.4 立项包形式完整但证据不足

风险：AI 生成看似完整的项目材料，但业务依据薄弱。

缓解：

```text
质量门校验
证据强度评分
假设状态管理
缺口自动转补充调研任务
```

### 24.5 项目管理系统被垃圾任务污染

风险：AI 自动拆解过多低质量任务。

缓解：

```text
只推送 Project Draft
管理员确认后进入正式项目
任务必须绑定业务目标、假设、指标和验收标准
```

## 25. 开放问题

1. 现有知识库的对象模型、API 和权限体系是什么。
2. 目标项目管理系统是什么，支持哪些对象和字段。
3. 组织是否已有业务本体、产品能力地图和服务流程模型。
4. 第一批试点频道应选择哪些业务场景。
5. AI 主动发言的默认频率阈值如何设定。
6. Daily Diff 的默认生成时间和审核机制是什么。
7. 立项包审批由本系统完成，还是完全交给外部项目管理系统。
8. 哪些业务动作属于 L3，哪些属于 L4。
9. 是否需要对 AI 生成内容设置组织级风格和判断标准。
10. 第一版是否需要接入外部信息源，还是先聚焦内部沟通和知识库。

## 26. 建议实施阶段

### 阶段 1：认知捕获 MVP

目标：验证自然沟通到主题、假设、候选知识的转换质量。

范围：

```text
频道
AI 侧栏
Daily Diff
主题雷达
知识库候选输出
```

### 阶段 2：Idea 论证与行动队列

目标：验证 AI 是否能从主题变化中生成有价值行动和 Idea 调研包。

范围：

```text
Action Queue
Idea Center
AI 调研论证
Readiness Score
```

### 阶段 3：一键立项与项目系统集成

目标：验证 Idea 到 Project Draft 的标准化转换。

范围：

```text
ProjectInitiationPackage
Project Initiation Gateway
Pipeline Adapter
项目管理系统推送
执行状态回流
```

### 阶段 4：生产闭环与持续学习

目标：验证项目执行、运营和复盘能否反向更新知识库和未来 Idea 生成。

范围：

```text
复盘自动触发
项目结果回流
知识质量反馈
模板和本体持续优化
```

## 27. 总结

本产品的核心不是“让 AI 更会总结”，而是建立一个组织认知到生产行动的闭环：

```text
讨论
-> 主题
-> 认知变化
-> Idea
-> 调研论证
-> 立项包
-> 项目系统
-> 生产 pipeline
-> 执行结果
-> 复盘
-> 知识库更新
-> 影响下一轮讨论和 Idea
```

最终目标是让组织知道自己正在想什么、为什么改变判断、哪些 Idea 值得投入、如何进入生产，以及执行结果如何反向改进组织记忆。

## 28. v0.2 定位补充：NexaOS / SignalHub 命名校正

整体平台进一步明确为 **NexaOS**。当前仓库对应其中的 **SignalHub**，不是知识库、不是项目管理系统，也不是普通 IM，而是连接机会扫描、组织讨论、AI 认知消化、机会识别、决策草案、立项交接和复盘学习的信号发现与机会工作空间。

长期知识管理、领域本体、概念关系、正式决策、动作治理和可靠知识抽取由 `OntoCore` 承担。SignalHub 与 OntoCore 双向互动：

```text
SignalHub -> OntoCore：
SignalCandidate、频道知识包、机会工作空间草案、BusinessCase 草案、Decision 草案、复盘学习提案、失败模式

OntoCore -> SignalHub：
ReviewedSignal、Opportunity、BusinessCase、Decision、领域本体、概念关系、历史案例、可复用模式、知识缺口、相似机会、约束规则、ActionRequest 状态
```

SignalHub 的核心职责是保留发现过程上下文、证据链、草案轨迹、行动意图和生产回流，使组织能看到“信号如何被发现、机会如何被判断、决策如何形成、交付结果如何反向改进未来判断”。

### 28.1 新主流程：7 段创新闭环

```text
Signal Intake 机会信号入口
-> Sensemaking 认知消化
-> Opportunity Radar 机会雷达
-> Idea Incubation Idea 孵化
-> Validation Lab 调研论证
-> Project Initiation 立项网关
-> Learning Loop 复盘学习
```

1. **Signal Intake**：接收频道讨论、外部扫描、OntoCore 反馈、DeliveryHub 复盘、业务数据异常等机会信号。
2. **Sensemaking**：AI 结合历史上下文和 OntoCore 返回的本体/案例，生成 Daily Diff、判断变化、假设变化和知识缺口。
3. **Opportunity Radar**：把多个 SignalCandidate 聚合为机会工作空间，评估热度、证据强度、影响范围、OntoCore 同步状态和推荐 Owner。
4. **Idea Incubation**：由机会或知识缺口生成 Idea，沉淀假设、证据、反证、反馈和成熟度。
5. **Validation Lab**：AI 生成调研论证包，明确 Go / No-Go / Need More Evidence / Run Experiment First。
6. **Project Initiation**：一键生成可审批交付交接包，经 OntoCore action/policy 后推送 DeliveryHub、Plane、Jira、飞书等生产调度系统。
7. **Learning Loop**：项目上线后回写状态和指标，组织复盘，并把学习提案同步 OntoCore。

### 28.2 新增核心对象

```text
SignalCandidate：SignalHub 中的原始机会信号候选，来自讨论、外部扫描、OntoCore、DeliveryHub 复盘或业务数据。
ReviewedSignal：OntoCore 接受后的正式信号。
Opportunity：OntoCore 中 Idea 前的机会对象；SignalHub 显示其工作空间投影。
HypothesisLedger：假设账本，记录支持、反证、待验证和已推翻。
EvidenceGraph：证据图，展示消息、外部信号、知识条目、指标和历史案例之间的关系。
ExperimentCard：最小验证实验，包含验证对象、方法、成本、指标和失败条件。
SignalHubDecisionDraft：SignalHub 中的关键判断、审批、立项和转向草案。
Decision：OntoCore 中的正式决策对象。
KnowledgeInteractionRecord：与 OntoCore 的查询、引用、同步、反馈和回调记录。
```

### 28.3 产品设计文档索引

后续详细产品设计拆分到以下文档：

```text
docs/cognitive-os-innovation-platform-product-design.md
docs/cognitive-os-knowledge-platform-integration.md
docs/product-modules/01-signal-intake.md
docs/product-modules/02-sensemaking-daily-diff.md
docs/product-modules/03-opportunity-radar.md
docs/product-modules/04-idea-incubation.md
docs/product-modules/05-validation-lab.md
docs/product-modules/06-project-initiation-gateway.md
docs/product-modules/07-learning-loop-review.md
docs/product-modules/08-agent-roles-orchestration.md
docs/product-modules/09-governance-observability.md
```

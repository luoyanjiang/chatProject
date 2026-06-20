# 13 Slack 对标能力产品方案与落地路线

## 1. 目标

本文件把 SignalHub 对标 Slack 后的关键能力缺口细化为可逐步实现的产品方案。SignalHub 的目标不是复制 Slack，而是在 Slack 级协作底座上承载 NexaOS 的 `信号 -> 机会 -> 决策 -> 执行反馈` 链路。

更大的产品目标是：SignalHub 要成为 AI 原生组织上下文 Hub。它需要把分散在频道、文档、Lists、外部扫描、交付系统、知识/本体引用、CRM/支持/研发工具中的数据，按照主题、领域、机会、人员和工作流串联起来，让用户和 AI agent 可以在同一上下文中协作。SignalHub 还要提供友好的 agent 使用、评价、改进建议、推荐和个人 agent 工作流创建界面；具体 agent 的注册、运行时、权限、版本、评价真相和生命周期管理在 OntoCore 或独立 agent 管理系统中实现。

边界保持不变：

- SignalHub 负责频道、消息、线程、文档、Lists、组织上下文 Hub、Agent 使用与反馈界面、收件箱、搜索、工作流入口、机会协作和跨系统回执展示。
- OntoCore 负责本体、知识、正式机会、决策、动作治理、权限策略、记忆和语义真相。
- DeliveryHub 负责项目、工单、任务、排期、发布、事故和交付反馈真相。
- Agent 管理系统或 OntoCore 负责 canonical agent registry、runtime、工具权限、模型路由、评价真相、版本发布和下线。

## 2. 能力分层

| 优先级 | 模块 | 目标 | SignalHub 自有范围 | 外部系统边界 |
| --- | --- | --- | --- | --- |
| P0 | 消息与线程 | 让频道成为日常沟通入口 | 消息、回复、反应、提及、附件、线程、来源引用 | 不沉淀为正式知识 |
| P0 | 收件箱 / Activity | 让用户知道优先处理什么 | @我、线程回复、文档批注、List 分配、Agent 请求、机会待处理 | 权限判断可调用 OntoCore |
| P0 | 全局搜索与 AI 问答 | 搜索所有可见工作记录 | 消息、线程、文档、Lists、机会投影、附件检索与引用 | 跨系统检索走 OntoCore / DeliveryHub 只读接口 |
| P0 | 文档协作 | Slack Canvas + Notion 式频道文档 | 文档目录、块编辑、批注、版本、导出、Agent 生成 | 不成为正式知识库 |
| P0 | Lists | 频道内轻量结构化协作 | 多 List、字段、视图、筛选、条目讨论、消息转条目 | 不成为项目执行真相 |
| P1 | 组织上下文 Hub | 按主题、领域、机会串联分散系统数据 | 上下文投影、来源引用、权限预览、主题/领域视图 | 不复制外部系统真相 |
| P1 | Agent 群组协作 | 让 AI 像频道成员一样参与 | 角色 Agent 入群、上下文共享、动作建议、文档写入 | Agent 注册和动作治理最终归 OntoCore |
| P1 | 外部 Agent 使用与进化反馈 | 让用户在上下文中使用、评价、改进和推荐 agent | Agent 调用界面、群体反馈、推荐、改进建议、个人 agent 工作流草稿 | Agent 生命周期和评价真相归外部系统 |
| P1 | 工作流自动化 | 把重复协作动作模板化 | 触发器、条件、动作、审批、回执 | 跨系统写入必须走 ActionRequest |
| P1 | Huddle / 会议沉淀 | 即时讨论后自动形成沉淀 | 会议纪要、AI 总结、行动建议、待办、文档生成 | 机会草稿需人工确认后派生，音视频底层可接外部服务 |
| P1 | 外部协作 | 安全引入客户、供应商或合作方 | 外部频道、成员范围、共享摘要、审计 | 身份与策略可调用 OntoCore |
| P2 | 集成生态 | 扩展企业工具链 | 集成中心、连接状态、字段映射、失败修复 | 连接器服务可独立部署 |
| P2 | 企业治理 | 支撑组织级上线 | 审计、数据保留、恢复、AI 权限、导出 | 企业级策略由 OntoCore 判定 |

## 3. P0-1 消息与线程

### 3.1 产品定位

消息与线程是 SignalHub 的原始信号层。文档、Lists、机会、Agent 输出都应该能回溯到消息、线程或外部来源。

### 3.2 页面与交互

- 频道默认进入“讨论”页，展示消息流。
- 每条消息右侧提供紧凑操作：回复线程、表情、保存、加入 List、转为机会、引用到文档、复制链接。
- 点击“回复线程”在右侧抽屉打开线程，主消息固定在顶部，下面是回复流。
- 线程内可展示 AI 摘要、相关文档块、相关 List item、相关机会。
- 消息被转为机会或加入 List 后，消息气泡上显示轻量来源标记，不重复展示复杂元数据。

### 3.3 数据规则

- `ChannelMessage` 保留作者、频道、时间、附件、提及、反应、编辑状态、删除状态。
- `ChannelThread` 保留 root message、回复、参与人、未读状态、关联对象引用。
- 任何消息转机会、转 List、写入文档动作都必须写审计事件和 `sourceRefs`。

### 3.4 验收标准

- 用户可以从消息进入线程并回复。
- 用户可以把消息或线程加入指定 List。
- 用户可以把消息或线程标记为待判断机会。
- 线程摘要必须展示来源，不能越权引用其他频道内容。

## 4. P0-2 收件箱 / Activity

### 4.1 产品定位

收件箱回答“我现在最应该处理什么”。它不替代频道，而是聚合用户在所有频道和协作工具里的待响应事件。

### 4.2 聚合范围

| 类型 | 示例 | 主动作 |
| --- | --- | --- |
| 提及我 | 频道消息或线程中 @我 | 打开消息 / 回复 |
| 线程回复 | 我参与过的线程有新回复 | 打开线程 |
| 文档批注 | 文档段落被批注或回复 | 打开文档 |
| List 分配 | List item 分配给我或到期 | 打开条目 |
| Agent 请求 | Agent 请求确认、写入、执行动作 | 审核 / 写入 / 驳回 |
| 机会待处理 | 待判断机会、需要 owner、需要证据 | 进入机会 |
| 系统审批 | 外部协作、跨频道证据复用、连接器失败修复 | 审批 / 查看修复 |

### 4.3 页面结构

- 左侧主导航增加“收件箱”，位置在“频道”和“机会雷达”之间。
- 页面顶部展示总数、待处理数、已清理数和高风险数。
- 二级过滤：全部、提及我、待处理、评论、Agent、机会、系统。
- 列表行展示来源频道、类型、摘要、时间、风险/优先级、主动作。
- 行内支持“标记已处理”。已处理只是从默认队列移走，不删除原始消息或对象。

### 4.4 验收标准

- 用户可以从主导航进入收件箱。
- 收件箱聚合来自消息、文档、List、Agent、机会和系统审批的事件。
- 用户可以按类型筛选。
- 用户可以把某条事件标记为已处理，事件进入“已清理”状态。

## 5. P0-3 全局搜索与 AI 问答

### 5.1 产品定位

SignalHub 的搜索应覆盖用户有权限访问的工作记录，并能通过 AI 给出带来源的答案。

### 5.2 搜索范围

- 频道、消息、线程、文档块、List item、机会投影、附件文件名、Agent 输出、审批记录。
- OntoCore 只读返回：正式机会、决策、知识页、对象引用。
- DeliveryHub 只读返回：项目、工单、发布、事故、反馈摘要。

### 5.3 交互

- 顶部固定搜索框。
- 输入时展示分组结果：消息、文档、Lists、机会、文件、成员、频道。
- 支持过滤语法：`in:`、`from:`、`type:`、`has:`、`after:`、`before:`。
- 切换到 AI 问答后，答案必须显示引用、权限范围、推理/缺口提示、answer trace 和后续动作；answer trace 至少包含候选记录数、已引用来源、未引用来源、可见权限范围和引用质量摘要。

### 5.4 验收标准

- 搜索结果只展示当前用户可见内容。
- AI 答案每个关键结论都有来源。
- AI 答案必须保留结构化 trace，说明引用选择策略、被截断的可见候选和权限范围，方便审计与引用质量排查。
- 搜索结果可被插入文档、创建 List item 或创建待判断机会。

## 6. P0-4 文档协作

### 6.1 产品定位

频道文档是 Slack Canvas 与 Notion 式编辑体验的结合，用于沉淀讨论、验证计划、交接材料和复盘，不是正式知识库。

### 6.2 关键交互

- 进入文档先看到频道内文档目录，而不是直接进入某一篇。
- 文档目录支持频道内分类、最近打开、搜索、多文档标签。
- 打开文档后可最大化，最大化时铺满浏览器视图区。
- 文档编辑支持块、表格、图片、附件、List 嵌入、评论、批注、版本历史、导出、复制、删除。
- 文档评论抽屉默认展示未解决评论，辅助栏评论入口只显示未解决数量；已解决和全部评论通过筛选 tab 按需查看，归档总量不占用入口注意力。空队列提供紧凑入口在未解决与已解决之间跳转。回复输入按需展开，避免每条评论常驻输入框；带块引用的批注提供紧凑定位动作，可把画布焦点切回对应文档块。已解决线程默认只读，只保留重新打开入口。重新打开成功后回到未解决队列，解决成功后清理该评论未发送回复草稿；新评论提交成功后回到未解决队列，避免把处理队列和归档讨论混在一起。
- 文档右侧有讨论区，默认加入通用 AI，可拉成员和角色 Agent。
- 文档内通过 `/Agent` 选择角色并对话，Agent 生成内容后由用户确认写入。

### 6.3 验收标准

- 刷新和断网恢复时文档内容不丢失。
- 文档块可以选择、剪切、复制、粘贴、删除。
- 图片和附件可以通过上传、粘贴、拖拽插入。
- 版本可以查看、对比、恢复。

## 7. P0-5 Lists

### 7.1 产品定位

Lists 是频道内轻量工作表，用于收集、评审和跟踪，不承担 DeliveryHub 的项目任务真相。

### 7.2 关键交互

- 每个频道可创建多个 List。
- List 顶部可添加字段，字段名点击后出现菜单：编辑、类型、隐藏、删除。
- 删除字段或条目需要确认。
- 日期字段用日历控件并可清空。
- 支持表格视图、看板视图、保存视图、筛选、排序、条目详情和条目讨论。
- 从消息、线程、文档或机会生成 List item 时，必须选择目标 List。

### 7.3 验收标准

- 用户可以创建、命名、归档、恢复多个 List。
- 用户可以动态添加、删除字段。
- 用户可以把消息加入指定 List。
- List item 详情保留来源、字段和讨论。

## 8. P1 Agent 群组协作

### 8.1 产品定位

Agent 是频道成员、文档协作者和组织上下文使用者，而不是一次性按钮。它应在共享上下文中对话，并把结果转为明确动作。SignalHub 负责让用户方便地使用 agent、协作评价 agent、推荐 agent、提出改进建议和创建个人 agent 工作流草稿；agent 的 canonical 管理、运行时、权限和评价真相不在 SignalHub 内实现。

### 8.2 交互

- 文档右侧讨论区默认有通用 AI。
- 用户可以拉产品经理、数据分析师、UED、架构师、开发工程师等角色 Agent 入群。
- Agent 能读取当前频道、当前文档、相关线程和 List 上下文。
- 用户可以从 topic/domain/opportunity 上下文中调用内部或外部 Agent。
- 调用前展示 Agent 来源、owner、用途、权限范围、可执行动作、风险等级和最近评价摘要。
- Agent 输出动作包括：写入文档、创建 List item、提出机会、请求 OntoCore 查询、准备 DeliveryHub handoff intent。
- 用户可以对 Agent run 做有用、错误、不完整、不安全、可复用等评价，并在群组讨论中补充改进建议。
- 用户可以把 Agent 推荐给频道、主题、领域或工作流模板。
- 用户可以把重复工作流描述为个人 Agent 草稿，经测试后提交给 Agent 管理系统。

### 8.3 验收标准

- Agent 输出显示来源、推理、风险和建议动作。
- 跨系统动作必须人工确认。
- Agent 不能访问用户无权访问的频道或文档。
- Agent 调用、评价、推荐和改进建议都必须保留 source refs、run id、actor 和 audit。
- 个人 Agent 创建只能生成草稿或提案，不能绕过外部管理系统直接发布生产 Agent。

## 9. P1 组织上下文 Hub

### 9.1 产品定位

组织上下文 Hub 解决“信息散落在多个系统里，用户和 Agent 无法围绕同一主题工作”的问题。它不是一个新的知识库，也不是数据仓库，而是一个权限受控的上下文投影层。

### 9.2 聚合对象

- SignalHub：频道、消息、线程、文档、Lists、评论、Agent run、工作流运行记录。
- 外部扫描：来源、摘要、合规状态、候选信号、重复/相关性判断。
- OntoCore：ReviewedSignal、Opportunity、Decision、KnowledgePage、OntologyObject、ActionRequest 的只读引用。
- DeliveryHub：项目、工单、发布、事故、生产反馈、复盘的只读回执。
- 外部业务系统：CRM、客服、研发、监控、文件系统、会议系统的权限受控记录。

### 9.3 组织方式

- 按主题组织：例如“B2C 转化率”“大客户冠军路径”“预算审批效率”。
- 按领域组织：例如 B2C、自营、C2B、增长策略、用户产品、技术部。
- 按机会组织：围绕一个机会展示证据、争议、假设、决策草稿、交付反馈。
- 按人员/角色组织：展示参与人、责任人、审批人和相关 Agent。
- 按工作流组织：展示从讨论到决策、交接、反馈的运行轨迹。

### 9.4 验收标准

- 用户可以打开一个主题/领域/机会上下文，看到相关消息、文档、List、外部记录、OntoCore 引用和 DeliveryHub 回执。
- 每条上下文记录都显示来源系统、权限范围、更新时间和 source refs。
- 用户可以选择上下文范围后调用 Agent。
- AI 问答和 Agent 输出不能越权引用不可见上下文。
- 用户可以把上下文中的记录写入文档、生成 List item 或形成待判断机会，但正式语义仍需提交 OntoCore。

## 10. P1 工作流自动化

### 10.1 产品定位

工作流把重复协作动作模板化，例如每日洞察、机会收集、立项材料准备和交付反馈复盘。

### 10.2 触发器

- Workflow Builder 触发器库需先覆盖 Slack 官方起步方式：链接启动、Webhook、时间表、List item 更新、消息发布、成员加入频道、表情回应。
- 消息动作、表单提交、List item 更新、文档评论、机会状态变化、外部扫描回调、DeliveryHub 回调。

### 10.3 动作

- 发消息、创建文档块、创建 List item、标记待判断机会、请求 Agent 草稿、提交 OntoCore ActionRequest、展示 DeliveryHub 回执。
- Workflow Builder 步骤必须保存结构化配置，例如发送消息步骤的消息内容、变量和按钮，不能只保留步骤名称。
- Workflow Builder 表单步骤必须保存表单标题和问题，并在运行时进入等待用户填写状态，不能被记录成普通完成步骤。
- 表单响应提交后必须完成等待中的工作流运行，把回答写入 run、频道消息和审计事件，保留 draft/run/step 来源引用。
- Agent 编排步骤必须先按 `docs/contracts/channel-workflow-agent-orchestration-v1.md` 实现契约，包括 `context_injector`、`agent_caller`、`human_checkpoint`、`output_router`、`external_action_request` 和 `evaluation_collector`。
- 高风险或跨系统动作必须暂停在人工确认节点，不能由 Agent 节点直接写入 OntoCore、DeliveryHub、外部项目系统或 Agent 管理系统。

### 10.4 验收标准

- 用户可以从模板创建工作流。
- Workflow Builder 保存草稿时必须落到 SignalHub 后端草稿边界，保留触发器、步骤、频道、操作者、来源引用和审计。
- 每次工作流执行都有状态、失败原因、重试和审计；Workflow Builder 需要像 Slack activity log 一样按状态筛选最近运行。
- 跨系统写入不绕过 OntoCore 策略。
- Agent 工作流节点能保存、运行、暂停确认、路由输出、记录回执和收集评价，且每一步都有 run id、source refs、permission scope 和 audit event。

### 10.5 当前实现状态（2026-06-11）

- 已支持 Workflow Builder 独立工作区、Slack 官方起步触发器选择、步骤选择、send-message 步骤配置和 collect-form 步骤配置。
- 已支持工作流草稿通过 SignalHub 后端命令边界持久化，记录触发器、步骤、结构化 step details、操作者、来源引用和审计。
- 已支持 activity log 运行记录、失败状态、重试入口和状态筛选。
- 已支持 collect-form 步骤在运行时进入 `awaiting_user_action`，前端从 activity log 打开悬浮表单响应 modal 后提交。
- 已支持表单响应写入 run、频道消息和审计事件，并保留 draft/run/step source refs。
- 已支持表单响应后继续执行后续 `send_message` 步骤，且 send-message UI 可插入表单问题、表单提交人、表单标题和表单响应摘要变量。
- 已补充 Workflow Builder + Agent 编排设计契约，明确 SignalHub 工作流、Agent Runtime、人工确认、输出路由、外部回执和 Agent 评价之间的边界。
- 已支持 Workflow Builder 草稿保存 Agent 编排节点，并支持后端 `workflow-runs/:runId/agent-runs` 入口把 Agent 节点转成 `AgentRuntimeRun`、workflow step 状态和审计事件。
- 已支持后端 `workflow-runs/:runId/checkpoints/:checkpointId/decision` 记录人工 checkpoint 决策，approved 会关闭检查点，needs-changes 保持等待人工处理，rejected 会取消本次运行并跳过下游写入。
- 已支持后端 `workflow-runs/:runId/agent-evaluations` 收集 Agent 输出评分、批评、推荐和改进建议，并以 SignalHub 本地审计事实保存。
- 已支持 approved checkpoint 后把选中的 Agent 输出路由写入 SignalHub 本地消息、Canvas block、List item 和机会草稿投影，并写入 `channel_workflow.output_routed` 审计事件。
- 已支持 `action_request` / `agent_management_submission` 外部路由生成 queued workflow outbox receipt 和 `channel_workflow.external_action_submitted`，不直接修改 OntoCore、DeliveryHub、外部项目工具或 Agent 管理系统真值。
- 已支持外部动作步骤进入 `waiting_external_receipt`，外部回执 accepted / rejected / needs_changes 会更新对应 step 和 run 状态；operations 重放失败的 `ChannelWorkflowRun` 外部 outbox 时会把本地 run 恢复为 `in_progress` 并继续等待回执。
- 已支持 Workflow Builder 独立连接器步骤入口，当前 Jira 连接器步骤会保存为 `external_action_request`，运行时生成 SignalHub 本地 queued outbox receipt 并等待外部连接器回执，不直接写入项目系统真值。
- 已支持外部回执变量穿透到后续 `send_message` 步骤：accepted 回执会写入 `external.status`、`external.target_system`、`external.operation`、`external.record_id`、`external.result_summary`、`external.url` 和 `external.receipt_id`，并继续执行后续频道消息；Workflow Builder 消息配置会在存在外部动作步骤时显示这些变量按钮。
- 已支持 Agent-management 回执变量穿透到后续 `send_message` 步骤：accepted 回执会写入 `agent_management.status`、`agent_management.proposal_id`、`agent_management.result_summary`、`agent_management.url` 和 `agent_management.receipt_id`，并且 send-message effect 不会越过未完成的 checkpoint、表单、评价或外部动作节点提前执行。
- 已支持 Workflow Builder Activity log 展示所有 `ChannelWorkflowRun` 外部动作回执卡片，即使工作流没有 Agent 节点；普通 connector/Jira 回执会显示目标系统、accepted/rejected 状态、外部记录 ID 和回执摘要。
- 已支持运营视角的 Workflow run dashboard summary：`worker-operations` overview 会汇总运行状态、失败数、可重试数、等待外部回执数、最近运行和 operator attention runs；后台运营面板可直接显示等待人工输入、等待外部回执、可重试失败和需检查失败原因的运行。
- 已支持 Workflow Builder `工具 / 添加分支` 入口，条件分支保存为 `condition_branch`，运行创建时根据 `inputVariables` 递归计算根分支和 `nestedBranches` 命中情况，并把未激活路径及其子树标记为 `skipped`；审计记录分支决策、嵌套 branch id、父路径和变量引用，Builder 也可保存嵌套分支图元数据并在画布预览命中路径下的子条件节点。
- 已支持 Workflow Builder `按时间表` 触发器配置浮层，可保存 Slack 对齐的 `once` / `hourly` / `daily` / `weekly` / `monthly` / `yearly` 轻量调度规则和 `cronExpression` 表达式规则到草稿 `schedule`，并支持 `endAt` / `occurrenceCount` 停止边界、`daysOfWeek` 星期选择、monthly `weekOfMonth` 规则、`skipDates` 异常日期策略、`holidayCalendar` 固定节假日规则集、`holidayCalendarSourceRef` 外部日历源引用，以及基于同一 due-check 规则的接下来几次运行时间预览；配置浮层也已支持可跨月导航的可视化日历网格，用户可点击日期写入或移除本地 `skipDates`。
- 已支持后端 scheduled runner：`POST /api/workspaces/:workspaceId/channel-workflows/run-scheduled` 只会幂等执行已发布且当前 tick 到期的 `按时间表` 工作流草稿，并用 scheduled tick sourceRef 防止重复运行；scheduler 可传入 `holidayCalendarDates` 作为外部日历源解析结果，命中日期会跳过对应草稿并在 batch audit 中记录 source ref 和 skipped draft。
- 已支持 scheduled runner 执行已实现的步骤效果：到期的 `send_message` 步骤会生成频道消息和审计 source refs，独立连接器步骤会生成 queued 外部回执并等待连接器回执。
- 已支持 Workflow Builder 命名工作流：草稿保存请求可携带 `title`，同一频道可以保存多个相同触发器的不同标题工作流；未传 `title` 的旧调用保持原草稿 ID 兼容。
- 已支持后端 link runner：`POST /api/workspaces/:workspaceId/channels/:channelId/workflow-links/:workflowLinkId/runs` 会在频道成员点击已发布的 `从链接启动` 工作流链接时幂等执行对应草稿，并用 link click sourceRef 防止重复生成工作流输出。
- 已支持 Workflow Builder UI 在发布后的 `从链接启动` 草稿上调用 link runner，频道路由会把 link run 返回的 snapshot 写回当前工作区。
- 已支持后端 event runner：`POST /api/workspaces/:workspaceId/channel-workflows/run-event` 会按 `trigger + eventId` 幂等执行已发布的非时间表工作流草稿，覆盖消息发布、成员加入频道、表情回应和 List 更新这类 Slack 式自动触发入口，并保留事件 source refs。
- 已支持后端 webhook runner：`POST /api/workspaces/:workspaceId/channel-workflows/run-webhook` 会按 `webhookId + eventId` 幂等执行已发布的 `Webhook` / `Webhook 传入` 工作流草稿，外部系统重试不会重复生成工作流输出。
- 已支持 webhook / event / link / scheduled runner 把运行期 `inputVariables` 持久化到 `ChannelWorkflowRun`，并在 `send_message` 步骤中替换 `{{webhook.source}}`、`{{trigger.priority}}`、`{{event.message_id}}` 这类点路径变量。
- 已支持真实频道消息创建后自动穿透频道内已发布的 `消息发布` 工作流，使用 `message:{messageId}:created` 作为事件幂等键，避免同一条消息重放时重复生成工作流输出。
- 已支持 `消息发布` 自动触发器向后续步骤提供 `event.message_author_name` 和 `event.message_text`，可在 `send_message` 模板里直接引用原消息上下文。
- 已支持真实频道表情添加后自动穿透频道内已发布的 `当有人使用表情回应` 工作流，移除表情只更新消息和审计，不启动工作流。
- 已支持频道邀请被接受后自动穿透频道内已发布的 `成员加入频道` 工作流，拒绝或撤销邀请只更新成员状态和审计，不启动工作流。
- 已支持 `PATCH /api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/:itemId` 更新频道 List item，并自动穿透频道内已发布的 `List 项更新` 工作流；同一 `idempotency-key` 重放不会重复生成工作流输出。
- 已支持表情回应、成员加入和 List 更新自动触发器向后续步骤提供可读事件变量，包括原消息文本、回应人名、成员名/角色、List item 标题、状态和变更字段。
- 已支持 Workflow Builder `send_message` 配置按当前触发器展示可插入的 payload 变量，用户可直接插入 `event.message_text`、`event.list_item_title`、`event.member_name`、`event.reaction_label`、`webhook.source` 等后端可执行变量。
- 已支持 Agent 节点完成后把 `agent.output_summary`、`agent.run_id`、`agent.actor`、`agent.status` 等 SignalHub 本地投影变量写入工作流 run，并自动继续执行后续 `send_message` 步骤；Workflow Builder UI 会在已有 Agent 节点时展示这些变量。
- 已支持人工 checkpoint 决策把 `checkpoint.decision`、`checkpoint.comment`、`checkpoint.reviewer` 等本地投影变量写入工作流 run，并在批准后继续执行后续 `send_message` 步骤；幂等重放会返回同一批生成消息。
- 已支持 Workflow Builder 发布审核入口：发布前检查以悬浮 modal 展示触发器、步骤和 Agent 治理边界，并通过后端草稿命令把 `status=published` 与审计 metadata 写入 SignalHub 草稿边界。
- 已支持 Composer 底部工具栏按 Slack 式紧凑密度呈现：左侧消息工具保持 icon-only 且可横向滚动，右侧发送和稍后安排控制独立成组，状态提示不混入工具栏。
- 未实现项仍包括 Workflow Builder 里拖拽调整日期/规则的可视化编辑，以及嵌套条件分支图的完整拖拽编辑和任意节点级操作。

## 11. P1 Huddle / 会议沉淀

### 11.1 产品定位

Huddle 不优先实现音视频底层，而是先实现会议沉淀契约：会议结束后自动形成文档、AI 总结、行动建议和待办。

### 11.2 验收标准

- 频道内可以创建会议纪要文档。
- 纪要包含参与人、议题、AI 总结、行动建议、结论、待办、风险和来源。
- 纪要可以把 AI 行动建议生成 List item；只有人工确认存在机会线索后，才可以继续生成机会草稿。

## 12. P1 外部协作

### 12.1 产品定位

外部协作频道允许客户、供应商或合作方进入受控空间，而不是开放整个工作区。

### 12.2 验收标准

- 外部成员只看到授权频道和显式共享文档/List。
- 外部频道有敏感信息提示、数据保留、导出和审计。
- AI 搜索和摘要不能泄露内部私有频道内容。

## 13. P2 集成与企业治理

### 13.1 集成中心

- 管理 Jira、Linear、GitHub、GitLab、飞书、企业微信、Teams、外部扫描服务、OntoCore、DeliveryHub、外部 Agent catalog / marketplace。
- 展示连接状态、授权范围、字段映射、同步日志、失败修复建议。

### 13.2 企业治理

- 管理频道恢复、外部成员、AI 权限、文档/List 权限、数据保留、审计导出、敏感源策略。
- 区分归档、软删除、永久删除。
- 所有跨频道证据复用都需要权限过滤和频道管理员确认。

## 14. 实施顺序

当前主线按最新指令切回 Slack parity closure，但从 2026-06-14 起不再只按交互补齐推进。Slack-like 的频道、Workflow Builder、Huddle、Composer、弹窗/独立工作区体验需要继续补完整，同时必须把企业级底座作为并行硬门槛推进：权限、审计、持久化、幂等、调度可靠性、索引、观测性、恢复和运维可见性不能等到功能补齐后再补。

1. Workflow Builder + Agent 编排契约：以 `docs/contracts/channel-workflow-agent-orchestration-v1.md` 为准，先固定节点、运行态、人工确认、输出路由、外部回执和评价契约。
2. Workflow Agent 领域模型：扩展 `ChannelWorkflowStepDetail`、normalize、run step result 和 focused tests，先让草稿能保存/恢复 Agent 节点。
3. Workflow Builder 独立工作区：补 `context_injector`、`agent_caller`、`human_checkpoint`、`output_router`、`external_action_request`、`evaluation_collector` 的节点选择与配置 UI。
4. Backend workflow-agent 命令：新增 agent-run、checkpoint decision、agent evaluation command surface，复用 `agent-runtime/run`、outbox、resource mutation、RBAC 和 audit。
5. Output routing 与 receipts：本地路由写消息、Canvas、List、opportunity draft；跨系统只提交 ActionRequest / agent-management submission intent 并展示回执。
6. Slack 交互补齐：继续修复弹窗必须悬浮、Workflow 单独工作区、Huddle modal、Composer 底部按钮密度、WYSIWYG 编辑器、线程/Activity 未读等体验差距。
7. Context Hub / Agent Evolution 计划恢复：在 Slack parity 主线稳定后，再继续 `docs/superpowers/plans/2026-06-11-signalhub-context-hub-agent-evolution.md` 的 Context Fabric、Agent 使用评价、Agent 广场和个人 Agent 草稿。
8. Enterprise hardening：在每个 Slack parity 增量中同时补齐 API 权限、审计事件、持久化策略、幂等键、失败重试、运行指标和 operator 修复入口；任何只能在 mock snapshot 中成立的能力不能标记为企业级完成。

## 15. 当前实现对 Slack 和企业级应用的差距分析（2026-06-14）

### 15.1 分析依据

Slack 官方参考：

- [Guide to Slack Workflow Builder](https://slack.com/help/articles/360035692513-Guide-to-Slack-Workflow-Builder)：Workflow Builder 支持模板、从零构建、连接第三方应用步骤和 workflow managers。
- [Build a workflow: Create a workflow in Slack](https://slack.com/help/articles/17542172840595-Build-a-workflow--Create-a-workflow-in-Slack)：Slack 起步触发器覆盖 link、webhook、schedule、list item updated、message posted、member joined、emoji reaction，并提供 workflow 可发现/可复制权限。
- [Add a branch to a workflow](https://slack.com/help/articles/42799802523283-Add-a-branch-to-a-workflow)：Slack 分支支持条件、最多 15 个分支、主分支下最多 5 层嵌套，并支持编辑、重排、复制和删除。
- [Slack plans and features](https://slack.com/help/articles/115003205446-Slack-plans-and-features)：企业级能力包括 SSO、访问日志、异常响应、EMM、EKM、保留策略、数据驻留、数据导出、DLP、information barriers、legal holds、Discovery API、Audit logs、HIPAA 等。
- [Enterprise organizations](https://docs.slack.dev/enterprise/) / [Audit Logs API](https://docs.slack.dev/reference/audit-logs-api/) / [SCIM API](https://docs.slack.dev/reference/scim-api/)：Slack 企业组织面向跨 workspace 管理、安全审查、token/secret 管理、shared channels、审计日志和身份生命周期管理。
- [Use lists in Slack](https://slack.com/help/articles/27452748828179-Use-lists-in-Slack) 与 [data management for canvases and lists](https://slack.com/help/articles/15708101445011-How-data-management-features-apply-to-canvases-and-lists)：Lists/Canvas 不是孤立小组件，而是带字段、视图、评论线程、权限、保留、DLP、Discovery 和 Audit API 的协作对象。

当前实现参考：

- `docs/contracts/channel-workflow-agent-orchestration-v1.md` 已固定 Workflow Builder + Agent 编排边界。
- `apps/cognitive-os/server/backendService.ts` 已有 workflow draft/run/link/scheduled/webhook/event runner API。
- `apps/cognitive-os/src/domain/channelWorkflowDrafts.ts` 已有 step detail normalize、schedule due-check、branch evaluation、send-message effects、form continuation、retry 等领域逻辑。
- `apps/cognitive-os/src/components/SlackWorkflowBuilderWorkspace.tsx` 已有独立 Workflow Builder 工作区、触发器、分支、时间表、Agent 节点、发布审核、变量插入和 activity log 相关 UI。

### 15.2 总体判断

当前实现已经从“Slack 外观”进入“Slack 自动化骨架”阶段：Workflow Builder 的触发器、结构化步骤、运行记录、幂等 replay、表单暂停/续跑、Agent 节点、外部回执、Agent-management 回执、条件分支和时间表 runner 都已有清晰实现。

主要差距已经转为三类：

1. Slack 产品成熟度差距：模板库、workflow dashboard、workflow managers、权限/复制策略、连接器审批、完整分支图编辑、Lists/Canvas 深度协作、Activity/unread/通知、搜索体验、外部协作等还没有达到 Slack 的日常使用闭环。
2. 企业级工程差距：当前很多能力仍围绕本地 snapshot、mock seed、单服务命令边界和 focused tests 成立，离多租户、大规模消息、持久队列、索引、SLO、灾备、审计导出和合规治理还有明显距离。
3. NexaOS 边界治理差距：SignalHub 已经能生成本地回执和外部 intent，但还需要更强的权限过滤、策略解释、跨系统 source refs、失败修复和回放证据，防止 SignalHub 在实现过程中漂移成 OntoCore、DeliveryHub 或 Agent 管理系统的真值系统。

### 15.3 Slack 对标差距

| 领域 | Slack 成熟能力 | 当前实现状态 | 主要差距 | 下一步 |
| --- | --- | --- | --- | --- |
| Workflow Builder 起步方式 | link、webhook、schedule、list update、message posted、member joined、emoji reaction | 后端 runner 和真实频道事件触发已覆盖主触发器，且有幂等键；运营面已能看到 workflow run 状态分布、失败、可重试和 attention runs | 触发器管理 UI、触发器测试、权限/可发现范围、workflow managers、按 owner/可见范围筛选还不完整 | 继续深化 workflow dashboard：补 owner/触发器/可见范围筛选、workflow managers、test run 和版本变更记录 |
| Workflow Builder authoring | 模板、从零构建、连接器步骤、workflow managers、发布/更新流程 | 独立工作区、发布审核、Jira 连接器入口、Agent 节点已具备 | 缺模板库、复制/共享、manager 权限、版本历史、发布变更对比、测试运行沙盒 | 先实现模板库 + test run + manager 权限，再做版本 diff/rollback |
| 条件分支 | 条件分支、最多 15 分支、主分支下嵌套、编辑/重排/复制/删除 | 领域模型可保存并递归计算 nested branches，UI 有图预览 | 还缺完整拖拽编排、节点级操作、branch copy/delete/reorder、复杂变量格式化 | 把分支从 label matching 升级为可编辑图模型，但运行态仍保持兼容线性 step results |
| 表单与 Lists | 表单可收集信息、写入 List，List 有字段/视图/评论/权限 | collect-form 可暂停续跑，List 更新可触发工作流 | 缺 form response CSV、form-to-list 一体化、List subtasks、保存视图、权限共享和评论线程深度 | 补 List item 详情、字段视图和 form-to-list workflow 模板 |
| Canvas / 文档 | 文档/Canvas 支持协作、版本、评论、保留/DLP/Discovery | 文档协作需求清楚，部分本地写入和 Agent route 已有 | 块编辑、版本、批注、权限、导出、恢复、DLP/Discovery 还不足 | 先做频道文档目录 + 版本/评论/权限，再接审计导出 |
| Activity / 未读 / 通知 | 统一 activity、mentions、threads、频道/关键字通知 | Inbox 已聚合提及、稍后处理提醒队列、关键词命中、线程未读、工作流/Agent/上下文事项，并展示当前频道、已加入和已关注频道的跨频道 read-state 总览；Activity 列表已按可见频道列出跨频道未读线程；频道树已按当前 actor 展示频道级未读线程 badge；线程 read/follow、read receipt、频道通知级别和关键词偏好已进入后端命令边界并写审计；Inbox 已有本地通知投递状态投影，区分即时投递、摘要投递和抑制，并可生成幂等 delivery intent / receipt；read receipt 已有频道级事件投影和增量轮询端点，可作为后续实时广播源 | 真实移动端/push、WebSocket/SSE 实时投递、外部送达回执和后端 delivery 资源表/worker 仍未接入；工作流/上下文局部事件仍需进一步统一 | P0 继续扩展 Activity 聚合模型、移动端/push、read receipt 实时投递和通知投递 |
| 搜索与 AI 问答 | 分组搜索、过滤语法、AI answers、企业搜索 | 已有本地可见对象索引、权限过滤、带引用回答、source coverage、grounding、answer trace、脱敏 permission trace、`search.answer_generated` 审计草稿、Operations 搜索回答审计摘要和 Settings 快捷导出 | 缺服务端增量索引、附件全文检索、查询语法、部分失败处理、跨系统只读检索适配；permission trace 仍是本地 snapshot 级能力 | 继续建设 permission-filtered 服务端 search index、附件检索、跨系统 context-answer trace，并把 answer 审计沉淀到服务端索引与导出 API |
| Slack Connect / Enterprise Grid | 跨组织 shared channels、多 workspace、外部组织权限 | 有外部协作需求，尚未形成企业组织级模型 | 缺 org/workspace 层级、外部成员生命周期、跨组织保留边界、共享频道审计 | 先建 tenant/workspace/org/member/group/service-account 基础模型 |

### 15.4 企业级非功能差距

| 维度 | 企业级要求 | 当前风险 | 必补能力 |
| --- | --- | --- | --- |
| 性能 | 大频道消息、线程、搜索、Lists、Workflow activity 都必须分页、索引、缓存和增量加载 | 单次 snapshot 读写、前端大列表、无统一索引会在数据量上来后退化 | 服务端分页、虚拟列表、全文/向量/结构化索引、按 workspace/channel 分区、缓存失效策略、查询超时和降级 |
| 稳定性 | 长时间运行、热部署、迁移、故障恢复不丢数据 | mock/store 边界和局部 runner 不能证明生产稳定 | Postgres 覆盖核心对象、迁移/回滚、备份恢复演练、健康检查、优雅停机、兼容旧草稿 |
| 可靠性 | 工作流、外部回执、调度和消息副作用必须 exactly-once by idempotency 或 at-least-once + 去重 | 幂等已在关键 runner 中出现，但缺全链路一致策略和失败注入 | 统一 idempotency ledger、transactional outbox、worker lease/heartbeat/stale detection、retry policy、DLQ、operator replay/remediation |
| 调度正确性 | schedule 必须处理时区、DST、节假日、错过 tick、重复 tick、长时间停机恢复 | due-check 已有规则和 sourceRef 去重，但还缺生产 scheduler 租约、catch-up、漂移监控 | scheduler run records、lease owner、catch-up window、DST 测试矩阵、holiday source receipt、调度延迟指标 |
| 安全 | 所有 API 和 UI 动作按用户、组、服务账号、对象、频道、外部组织过滤 | 部分后端已有 enterprise authorization，但还不是所有对象和读取路径统一覆盖 | RBAC/ABAC enforcement matrix、deny-by-default、service account scopes、secret rotation、连接器 token 隔离 |
| 合规 | 保留、删除、legal hold、eDiscovery、DLP、数据驻留、审计导出必须可运营 | 现有审计事件是基础，但还不是合规产品能力 | retention policy engine、legal hold 标记、export API、DLP scan hook、tombstone/restore、audit log schema 和导出任务 |
| 可观测性 | 管理员能看到 SLO、错误率、延迟、队列、失败工作流、连接器健康 | activity log 偏用户视角，operator 视角不足 | metrics/logs/traces、workflow run dashboard、queue depth、DLQ、connector status、alert rules、runbooks |
| 多租户 | workspace/tenant/org 间数据、索引、缓存、队列和密钥隔离 | 当前实现仍容易按默认 workspace 思路扩展 | tenant-aware repository、row-level scope、per-tenant quota/rate limit、index partition、workspace export/delete |
| AI/Agent 治理 | AI 访问范围、prompt、输出、评价、推荐、外部动作要可追溯且可审批 | Agent 表面能力已强，但 canonical registry/eval/runtime 在外部，SignalHub 需严格只存投影和回执 | prompt/output audit、permission preview、human checkpoint gate、agent receipt replay、policy reason display、外部评价 truth 引用 |

### 15.5 优先级调整

后续开发不能继续只补 Slack UI。建议改为“三条线并行，每个增量都带企业级验收”：

当前优先级实施计划以 `docs/superpowers/plans/2026-06-14-slack-enterprise-workflow-ai-priority-plan.md` 为准。该计划把 Workflow 生产可靠性排为 P0-1，把大模型辅助生成 Workflow 排为 P0-2，并要求生成结果只进入可编辑候选草稿，不能自动发布或绕过人工确认。

| 优先级 | 工作线 | 目标 | 关键交付 |
| --- | --- | --- | --- |
| P0-1 | 工作流生产可靠性 | 把当前 Workflow Builder 从功能骨架变成可运营自动化平台 | idempotency ledger、transactional outbox、worker heartbeat/stale lease、DLQ、operator replay、scheduler catch-up |
| P0-2 | 大模型辅助生成 Workflow | 把自然语言协作意图转为可验证、可编辑、可审计的 Workflow Builder 候选草稿 | generation prompt/context refs、结构化 candidate、风险/权限校验、候选预览、应用到 Builder、人工保存/发布审核 |
| P0-3 | 权限与审计闭环 | 所有 Slack-like 操作都能解释“谁能看、谁能做、为什么、留下了什么证据” | tenant/workspace/user/group/service-account、RBAC matrix tests、audit export schema、permission-filtered search |
| P0-4 | 企业级协作数据平面 | 让消息、线程、文档、Lists、workflow、audit 不再只在 demo snapshot 中可靠 | Postgres repository 覆盖核心对象、分页 API、read/write scopes、migration/seed、备份恢复脚本 |
| P1-S | Slack 日常使用闭环 | 让频道协作达到真实团队每天可用 | Activity/unread、thread subscription、audited notification preference、keyword preferences、search filters、message-to-list/doc/opportunity flows |
| P1-S | Workflow Builder parity | 对齐 Slack 的 authoring、管理和可维护性 | 模板库、workflow managers、复制/共享、test run、version history、branch node operations、connector approval |
| P1-S | Lists/Canvas 深度协作 | 让 Lists/Canvas 成为可治理协作对象 | List views/subtasks/comments、Canvas blocks/comments/version/export、retention/DLP hooks |
| P2-C | 企业合规与跨组织 | 支撑大客户采购和跨组织协作 | data residency、legal hold、DLP/eDiscovery、EKM/KMS 接口、Slack Connect-like external org policy |

### 15.6 企业级验收门槛

任何 Slack parity 增量完成时，除功能验收外还必须补齐以下门槛：

- 性能：所有列表、消息、线程、workflow runs、audit logs 都必须使用分页或虚拟化；新增查询必须有索引策略和 p95 目标，不能依赖全量 snapshot 扫描。
- 可靠性：所有会产生副作用的 API 必须有 idempotency key、source refs 和 replay 行为；跨系统写入必须走 outbox + receipt，不允许直接修改外部真值。
- 调度：时间表工作流必须通过租约、tick sourceRef、catch-up window 和 DST/节假日测试证明不会重复跑、漏跑或错跑。
- 稳定性：新增持久对象必须有迁移、回滚或兼容策略；关键 worker 必须有 heartbeat、stale lease detection、retry、DLQ 和 operator remediation。
- 安全：新增读写路径必须通过 workspace/channel/object 权限测试；AI/Agent 调用必须展示 permission scope、source refs 和 policy decision。
- 合规：消息、文档、Lists、工作流运行、Agent 输出和外部回执必须可被审计导出；删除、保留、legal hold、DLP hook 的边界不能与普通软删除混淆。
- 可观测性：新增 worker、runner、connector 或 AI 调用必须输出结构化日志、指标、错误分类和可定位 run id；用户 activity log 不能替代 operator dashboard。

### 15.7 不纳入 SignalHub 的企业级边界

即使为了对标 Slack 企业能力，以下能力也不能内化为 SignalHub 真值：

- 正式 ontology、知识、ReviewedSignal、Opportunity、Decision、action permission truth 仍归 OntoCore。
- 项目、任务、周期、负责人、排期、发布、事故和执行状态 truth 仍归 DeliveryHub 或外部项目系统。
- Canonical agent registry、runtime credentials、model routing、policy truth、evaluation truth 和 lifecycle control 仍归 OntoCore 或 Agent 管理系统。
- Scanner 抓取、解析和外部源合规执行仍归独立 scanner 服务；SignalHub 只做 source governance UI、job contract、webhook intake、digest review 和 audit。

SignalHub 可以拥有的是：协作记录、上下文投影、用户确认、草稿、工作流运行、本地回执、外部 intent、审计轨迹、权限预览和 operator 修复入口。

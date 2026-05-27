# 企业级 RBAC、租户隔离与审计设计

## 1. 身份对象

```ts
Tenant
Workspace
User
Group
ServiceAccount
AIPrincipal
RoleBinding
PermissionPolicy
```

所有业务资源必须带 `tenantId` 和 `workspaceId`，服务账号必须绑定最小 scope。

## 1.1 请求身份 Contract

Cognitive OS 后端统一通过 `server/requestIdentity.ts` 把请求身份解析为企业 principal。生产环境推荐由 OIDC/API Gateway 完成 JWT 验签，再把已验证 claims 透传给 Cognitive OS；Cognitive OS 不信任前端明文 token。

支持的请求头：

| Header | 含义 |
| --- | --- |
| `x-cognitive-os-verified-jwt-claims` | 上游网关已验签的 claims，JSON 或 base64url JSON。字段使用 `sub`、`actor_type`、`tenant_id`、`workspace_id`、`service_account_id`。 |
| `x-cognitive-os-service-account-id` | 服务账号调用，例如外部扫描、Jira/Plane webhook、知识平台 relay。 |
| `x-cognitive-os-actor` | 人类用户或 AI principal id；主要用于本地开发和后端测试。 |
| `x-cognitive-os-actor-type` | `user | group | service_account | ai_principal`。企业模式下非法值直接返回 400。 |
| `x-cognitive-os-workspace-id` | 后台 connector/worker 类 endpoint 没有 path workspace 时使用。 |
| `x-cognitive-os-tenant-id` | 与上游租户上下文对齐；实际授权仍以服务端 `enterpriseAccess.tenantId` 为准。 |

解析优先级：

1. `x-cognitive-os-service-account-id`
2. `x-cognitive-os-verified-jwt-claims.service_account_id`
3. `x-cognitive-os-actor`
4. `x-cognitive-os-verified-jwt-claims.sub`
5. body 中的 `actor`

服务账号必须通过 `RoleBinding.principalType = service_account` 授权，并且 `allowedActions` 必须显式包含目标动作。服务账号不能和 `actor_type=user` 等身份混用；企业模式下会被拒绝。

外部扫描 worker 的 `external_service` 绑定应只显式授予本 workspace 所需动作：`scanner.source_manage` 读取信息源，`scanner.job_run` 读取任务，`scanner.result_ingest` 回写结果。即使角色本身支持这些动作，服务账号仍必须在 `allowedActions` 中逐项声明。

企业模式下，已解析身份的 `tenant_id` 和 `workspace_id` 不是展示字段，而是授权前置约束：

- `tenant_id` 必须等于服务端配置的 `enterpriseAccess.tenantId`，不一致直接拒绝。
- `workspace_id` 必须等于当前 API path/body 解析出的目标 workspace，不一致直接拒绝。
- 这类拒绝仍然写入 `enterprise.permission_denied` 审计事件，便于排查 OIDC/API Gateway claims、服务账号配置和跨租户调用问题。

Node 服务通过 `enterpriseAccess` 启动参数或 `ENTERPRISE_TENANT_ID` + `ENTERPRISE_ROLE_BINDINGS_JSON` 环境变量启用企业模式。生产部署必须显式启用；未启用时保留本地开发和原型验证的开放模式。

## 2. 角色

- `tenant_owner`
- `workspace_admin`
- `integration_admin`
- `compliance_admin`
- `channel_admin`
- `channel_member`
- `idea_owner`
- `project_owner`
- `ai_operator`
- `auditor`
- `external_service`

产品设置页、审计复核和自动化测试应通过 `buildEnterpriseRolePermissionMatrix()` 读取同一份角色权限矩阵，避免 UI、文档和后端授权规则各自维护一份表导致漂移。

## 3. 权限动作

覆盖：

- channel：read/write/invite/manage/archive
- idea：read/write/assign_owner/promote
- project_package：read/write/approve/handoff
- knowledge：query/sync/approve_callback
- scanner：source_manage/job_run/result_ingest/legal_review
- connector：config_validate/run/sync_callback
- approval：request/decide
- rbac：manage
- audit：read/export

## 4. 强制点

所有 API、command、worker、callback、connector 必须先调用统一 authorization gate。跨频道推荐需要同时满足：

1. source channel read
2. target channel write/recommend
3. target channel admin confirmation

规范化资源写入口也属于强制点：

- `PATCH|POST|PUT|DELETE /api/workspaces/:workspaceId/resources/:tableName/:resourceId?` 必须先把资源表映射到权限动作，再执行写入。
- `GET /api/workspaces/:workspaceId/resources/:tableName/:resourceId?` 对受保护资源同样必须先授权；资源列表和详情读取都要携带可解析身份，不能把通用资源 API 变成数据旁路。
- `POST /api/workspaces/:workspaceId/resource-mutations/run-batch` 必须在幂等 replay 和实际执行前逐 step 授权，不能让批量接口绕过单资源 API 的权限边界。
- 当前写入映射基线：`channels/channel_members -> channel.manage`，`channel_messages/cognitive_diffs -> channel.write`，`ideas/signals/opportunities -> idea.write`，`actions -> approval.decide`，`project_initiation_packages -> project_package.write`，`project_handoff_payloads -> project_package.handoff`，`production_work_orders/work_order_learning_entries/post_launch_review_sessions -> project_package.write`，`knowledge_candidates/knowledge_interaction_records/channel_knowledge_packets -> knowledge.sync`，`external_information_sources -> scanner.source_manage`，`external_scanner_jobs/external_information_scan_runs -> scanner.job_run`，`connector_configs -> connector.config_validate`，`connector_requests/connector_jobs -> connector.run`，`audit_events/backend_resource_mutation_receipts -> audit.write`，`workflow_outbox_items/workflow_outbox_worker_runs/backend_worker_cycles/agent_runtime_runs -> operations.manage`，`role_bindings -> rbac.manage`。
- 写入授权会优先用“现有行 + patch”或 upsert 行解析细粒度上下文：Idea 写入按 `sourceChannelId` 匹配频道范围；候选知识写入需要 `knowledge.sync`；项目交接包需要 `project_package.handoff`；复盘会话、生产工单和学习条目通过 `packageId/pipelineId` 回溯项目包并要求 `project_package.write`。无法解析 traceability 的受保护生产资源不会空放行，只会退回到对应资源 id 的项目权限检查。审计员只能读取或导出审计，不允许通过资源 API 伪造审计事件；频道管理员也不能直接写 outbox/worker 运营资源。
- 频道专用写入口也不能绕过资源 API 规则：频道 IM 消息和 Daily Diff 创建要求 `channel.write`；邀请成员要求 `channel.invite`；添加 AI 角色、调整成员角色和移除成员要求 `channel.manage`，然后再执行原有频道治理检查。企业模式下，频道治理 actor 从请求身份解析；只有 RBAC matched role 本身是 `channel_admin` 时才兼容 body 中的频道管理员 actor，避免 workspace/tenant 级 actor 通过 `actorId` spoof 成频道创建者。
- 邀请决策是独立边界：`accept/reject` 可以由被邀请人本人完成，但企业模式下请求身份必须等于 `actorId`；管理员代处理或 `revoke` 必须额外通过目标频道 `channel.manage`。
- 临时治理 token 也必须先过企业权限：`POST /approvals/admin-token` 要求目标频道上的 `approval.request`，并且企业模式下只能为已授权请求身份本人 mint token；旧的频道管理员上下文检查仅保留给非企业部署，避免调用方仅凭 body 中的管理员 `userId` 为高风险动作 mint token。
- 身份上下文读取不是成员目录：`GET /identity/context` 在企业模式下要求目标频道 `channel.read`，并且请求身份必须等于查询参数中的 `userId`，用于前端判断“我在本频道能做什么”，不能枚举他人的频道治理能力。
- 频道级知识包 / Idea 候选评审 / Owner 指派存在双层门：企业 RBAC 先判定 `knowledge.sync`、`idea.promote` 或 `idea.assign_owner`，旧的频道治理再确认频道管理员。只有 RBAC matched role 本身是 `channel_admin` 时才兼容 body 中的频道管理员 actor；workspace/tenant 级 actor 不能通过 body spoof 代替频道管理员确认。
- 当前读取映射基线：频道相关表 -> `channel.read`，Action 根据 `origin` 回溯频道或 Idea，Idea/Signal/Opportunity -> `idea.read`，立项/交接/复盘/生产工单 -> `project_package.read`，知识交互/知识候选 -> `knowledge.query`，扫描源/任务/结果 -> `scanner.source_manage|scanner.job_run`，connector 和模型配置 -> `connector.config_validate|connector.run`，审计/worker/outbox/agent runtime -> `audit.read`，`role_bindings` -> `rbac.manage`。
- 频道相关表支持行级读取过滤：频道级成员读取列表时只返回自己有 `channel.read` 的频道或频道子资源；读取频道子资源详情时必须先从行对象解析 `channelId` 再授权。Action 使用 `origin.channelId`、`origin.ideaId` 或 `origin.dossierId` 回溯来源上下文，无来源旧 Action 不向频道列表空放行。KnowledgeInteractionRecord 使用 `channelId`、`permissionScope=channel:*`、`sourceRefs`、`ideaId` 或 `projectPackageId` 回溯来源上下文，无来源旧记录同样不向频道列表空放行。Idea、候选知识和调研论证档案使用 `sourceChannelId`，Signal/Opportunity 使用 `channelIds`，立项包通过 `ideaId` 继承源 Idea 频道上下文，项目交接包通过文档 `traceability.ideaId` 回溯源 Idea 频道上下文，复盘会话、生产工单和学习条目通过 `packageId/pipelineId` 回溯源 Idea 频道上下文；频道成员和频道管理员可以只读查看本频道孵化出的立项包、交接载荷、知识交互证据和上线后学习闭环。审计、outbox、worker、RBAC 等运营表不做空列表放行，仍按整表权限拒绝或允许。
- `GET /project-handoffs` 也是项目交接载荷投影，必须沿用 `project_handoff_payloads` 的源 Idea / project package 行级过滤。
- `GET /post-launch-reviews/:ideaId` 是上线后分析和复盘包投影，必须先按 `ideaId -> project package -> source channel` 回溯，并要求 `project_package.read`，不能只凭 URL 中的 Idea id 直接返回跨频道复盘材料。
- 频道直达和子路径读取入口统一要求 `channel.read`：`GET /channels` 使用行级频道过滤，`GET /channels/:channelId` 做详情授权，`members/messages/daily-diffs/ideas/project-packages/review-sessions/external-sources/external-scan-runs` 只是 normalized resources 的投影，不得成为绕过通用资源 API RBAC 的旁路。
- 非通用运营读取接口同样不是旁路：`GET /backend-resources`、`GET /worker-operations`、`GET /metrics`、`GET /operations/innovation`、`GET /workflow-outbox`、`GET /workflow-outbox/worker-runs`、`GET /backend-worker/cycles` 都映射为 `audit.read`，并使用 workspace-scoped audit target。实际触发执行的 `POST /workflow-outbox/run-batch` 和 `POST /backend-worker/run-cycle` 要求 `operations.manage`，企业模式下 run/cycle 的 `triggeredBy` 必须来自已授权请求身份。这样资源目录、管理员运营面板、Prometheus 指标、创新运营汇总和底层 worker 事实与通用资源 API 使用同一授权与审计链路。
- 兼容用 snapshot API 只能作为管理员/审计运维边界：全量读取要求 `audit.read`，全量 PUT/PATCH 要求 `operations.manage`，避免绕过资源级、命令级和频道级授权。
- Agent Runtime 执行入口同样不是旁路：`POST /agent-runtime/run` 会在执行前要求 `operations.manage`，target 为 `operations:agent-runtime:{kind}`，并把 channel/idea scope refs 写入授权审计。`AgentRuntimeRun.actor` 保留为实际 AI 角色，企业模式下 `requestedBy` 记录已授权请求身份；讨论型 AI 介入如果由前端触发，生产环境应通过受控 worker/service account 或 workspace 管理员权限调用该执行入口。
- 命令式业务状态变更也要先过企业 gate：治理审批决策和 Action 决策要求 `approval.decide`，不能只信任 body 中的 `actorId`；企业模式下治理审批 reviewer 和 Action 决策的审计 actor 都来自已授权请求身份，旧版 reviewer / 高风险治理 actor 校验仅作为非企业兼容路径保留；Idea Owner 指派要求 `idea.assign_owner`，并通过 Idea 的 `sourceChannelId` 支持频道级授权匹配，然后再执行原有频道管理员治理校验。
- 频道内知识包确认和 Idea 候选确认分别要求频道范围内的 `knowledge.sync` 与 `idea.promote`，因此 `channel_admin` 角色允许在自己管理的频道内执行知识同步确认。Approved Action 转 Idea 要求来源频道的 `idea.promote`；Validation Lab 实验入行动队列、Research Playbook 任务入行动队列、Idea 调研完成和 Agent 调研产物采纳要求目标 Idea 的 `idea.write`；立项提交、生产工单流转和复盘学习影响要求对应项目包的 `project_package.write`；立项批准要求 `project_package.approve`，且企业模式下审批 actor 来自请求身份，旧版 `project-admin` / channel-admin token 只服务非企业兼容；工单流转、工单学习同步、复盘影响和复盘知识入库同步在企业模式下也使用请求身份写入审计 actor，其中知识同步类要求 `knowledge.sync`。
- 授权 gate 每次决策都会读取当前 workspace 的持久化 `role_bindings`，并与服务端 bootstrap 绑定合并；因此管理员写入的新授权可以立即影响后续 API、connector、callback 和 worker 操作。
- 幂等 receipt 也受同一授权保护，避免低权限用户通过已知 `idempotencyKey` 查看或 replay 高权限操作结果。
- Connector validate/run endpoint、queued connector job run endpoint、外部扫描 webhook 和外部 callback endpoint 必须把 allowed/denied 授权结果写入 `audit_events`，便于排查服务账号、Webhook、字段映射和权限链路问题；当 header / verified claims 提供 actor 或 service account 时，不得被 body 中的 `actor` 覆盖，callback 和 connector job 产生的业务审计 actor、scanner run 的 `receivedBy` 也必须使用已授权请求身份。直接 connector run 与 queued connector job 的 `ProjectManagementConnectorReceipt` 必须记录 `requestedBy`，服务账号调用还要记录 `serviceAccountId`；backend worker 自动执行 connector job 时，receipt 的 `requestedBy` 必须来自本轮 worker cycle 的 `triggeredBy`，用于外部系统回执、重放和审计串联。

## 5. 审计事件

审计 append-only，至少包含：

- actor / actorType / serviceAccount
- tenantId / workspaceId
- action / targetType / targetId
- permissionDecision
- sourceRefs
- idempotencyKey
- external request/receipt refs
- approval chain refs
- createdAt

审计不能被普通更新覆盖；如需纠错，写 reversal/correction event。

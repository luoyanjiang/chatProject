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

## 3. 权限动作

覆盖：

- channel：read/write/invite/manage/archive
- idea：read/write/assign_owner/promote
- project_package：read/write/approve/handoff
- knowledge：query/sync/approve_callback
- scanner：source_manage/job_run/result_ingest/legal_review
- connector：config_validate/run/sync_callback
- approval：request/decide
- audit：read/export

## 4. 强制点

所有 API、command、worker、callback、connector 必须先调用统一 authorization gate。跨频道推荐需要同时满足：

1. source channel read
2. target channel write/recommend
3. target channel admin confirmation

规范化资源写入口也属于强制点：

- `PATCH|POST|PUT|DELETE /api/workspaces/:workspaceId/resources/:tableName/:resourceId?` 必须先把资源表映射到权限动作，再执行写入。
- `POST /api/workspaces/:workspaceId/resource-mutations/run-batch` 必须在幂等 replay 和实际执行前逐 step 授权，不能让批量接口绕过单资源 API 的权限边界。
- 当前映射基线：`channels/channel_members -> channel.manage`，`channel_messages -> channel.write`，`ideas -> idea.write`，`project_initiation_packages -> project_package.write`，`external_information_sources -> scanner.source_manage`，`external_scanner_jobs -> scanner.job_run`，`connector_configs -> connector.config_validate`，`connector_requests/connector_jobs -> connector.run`。
- 幂等 receipt 也受同一授权保护，避免低权限用户通过已知 `idempotencyKey` 查看或 replay 高权限操作结果。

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

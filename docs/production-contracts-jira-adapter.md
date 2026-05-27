# Jira Cloud / Data Center Adapter Contract

## 1. 目标

Jira adapter 把 Cognitive OS 的立项包和生产 pipeline 写入企业已有 Jira 项目。首版不创建 Jira Project，而是在已配置 `projectKey` 下创建 Epic、Story/Task 和 Sub-task。文档先进入 issue description 或 attachment；Confluence 作为独立 adapter。

## 2. 配置

```ts
interface JiraProjectManagementAdapterConfig {
  deploymentKind: 'cloud' | 'data_center';
  baseUrl?: string;
  baseUrlRef?: string;
  cloudId?: string;
  cloudIdRef?: string;
  authMode: 'api_token' | 'oauth_app' | 'pat';
  email?: string;
  emailRef?: string;
  apiToken?: string;
  apiTokenRef?: string;
  personalAccessToken?: string;
  personalAccessTokenRef?: string;
  bearerToken?: string;
  bearerTokenRef?: string;
  projectKey?: string;
  projectKeyRef?: string;
  issueTypeMap?: {
    epic?: string;
    workItem?: string;
    subtask?: string;
  };
  fieldMap?: {
    epicName?: string;
    epicLink?: string;
    labels?: string;
    sourceId?: string;
    traceability?: string;
  };
  webhookSecret?: string;
  webhookSecretRef?: string;
}
```

生产环境推荐只提交 `*Ref` 字段，不在请求 body 或资源表中保存明文。例如：

```json
{
  "deploymentKind": "cloud",
  "authMode": "api_token",
  "baseUrlRef": "secret://jira/base-url",
  "projectKeyRef": "secret://jira/project-key",
  "emailRef": "secret://jira/email",
  "apiTokenRef": "secret://jira/api-token",
  "fieldMap": {
    "sourceId": "customfield_12000",
    "traceability": "customfield_12001"
  }
}
```

Cognitive OS 后端会通过 `server/secretResolver.ts` 在运行时解析这些 ref，并把 materialized config 仅传给 Jira adapter。validate/run 响应、审计事件、前端 snapshot 都不得包含 `apiToken`、`personalAccessToken`、`bearerToken` 或 webhook secret 明文。

## 3. API 路径

- Cloud：`/rest/api/3`
- Cloud OAuth app：`https://api.atlassian.com/ex/jira/{cloudId}/rest/api/3`，此模式可只配置 `cloudId + bearerToken`，不要求站点 `baseUrl`。
- Data Center：`/rest/api/2`

执行前调用 createmeta 校验 project、issue type 和必填字段。Cloud 默认使用 Atlassian Document Format，Data Center 默认使用 plain/wiki text。

字段映射校验：

- validate 和 run 都会读取 createmeta。
- 如果配置了 `fieldMap.epicName`、`fieldMap.epicLink`、`fieldMap.labels`、`fieldMap.sourceId`、`fieldMap.traceability`，这些字段必须出现在 createmeta 的 issue type fields 中。
- 缺失字段返回 `JIRA_FIELD_MAPPING_INVALID`，run 阶段会在创建 Jira issue 前阻断。

## 4. 映射

| Cognitive OS | Jira |
| --- | --- |
| ProjectInitiationPackage | Epic |
| ProjectHandoffWorkItem | Story/Task |
| Work item 子项 | Sub-task |
| Stage gate | labels / checklist text |
| Handoff documents | description section / attachment |
| traceability | custom field 或 description 中的 source refs |

## 5. 回写模型

Jira webhook 或 polling worker 统一转换为：

```http
POST /api/workspaces/:workspaceId/commands/project-management-status-callback
```

如果接入方不想自行构造标准 callback，也可以使用 Jira relay endpoint：

```http
POST /api/workspaces/:workspaceId/connectors/jira/webhooks/issues
```

body 为 `{ actor?, actorType?, projectPackageId, externalProjectId?, sourceIdField?, payload }`。其中 `payload` 是 Jira issue webhook 原始 JSON；后端会先调用 `mapJiraIssueWebhookToProjectManagementStatusCallback()`，再进入标准 project-management status callback 链路。签名校验优先使用全局 `PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET`；未配置全局 secret 时，使用 Jira connector 的 `webhookSecret` 或 `webhookSecretRef`，后者可由 `secret://jira/webhook-secret` 解析到 `JIRA_WEBHOOK_SECRET`。

机器可读交接物：

- Callback JSON Schema: `docs/contracts/project-management-status-callback.schema.json`
- Jira needs-review example: `docs/examples/project-management-status-callback.jira.needs-review.json`
- TypeScript contract: `apps/cognitive-os/src/domain/projectManagementStatusCallback.ts`

JQL fallback：

```text
project = <projectKey> AND labels in ("cognitive-os") AND updated >= "<lastSyncAt>"
```

实现入口：`pollJiraProjectManagementStatusCallbacks()`。

独立 worker 入口：`npm run jira-status-poll`，对应 `server/jiraStatusPollingNodeService.ts`。该 worker 从环境变量读取 Jira 连接配置、`projectPackageId`、`externalProjectId` 和 `lastSyncAt`，调用 polling 函数后把每个结果通过标准 project-management status callback 命令回写 Cognitive OS。输出里的 `nextSyncAt` 是调度器下一轮推荐游标：全部回写成功才推进，否则保持 `lastSyncAt`。企业模式下使用 `COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID` 发送 `x-cognitive-os-service-account-id`，该服务账号至少需要 `connector.sync_callback`。

每轮 polling 结束后，worker 还会调用：

```http
POST /api/workspaces/:workspaceId/connectors/jira/status-polling-runs
```

body 为 `{ actor?, projectPackageId, externalProjectId?, lastSyncAt, nextSyncAt, callbackCount, succeededCount, failedCount }`，并建议每轮发送 `idempotency-key`，格式可使用 `jira-status-polling:{workspaceId}:{projectPackageId}:{lastSyncAt}:{nextSyncAt}:{runTimestamp}`。后端把它作为 `project_management.status_polling_run` 审计事件写入 `audit_events`，用于运营面板确认 polling worker 是否按计划运行、游标是否推进、是否存在 relay 失败。该端点和状态 callback 一样使用 `PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET` 签名，并在企业模式下要求 `connector.sync_callback`。

Webhook relay 实现入口：`mapJiraIssueWebhookToProjectManagementStatusCallback()`。它读取 Jira issue payload 中的 `issue.key`、`issue.fields.status.statusCategory.name`、`issue.fields.updated` 和可选的 `fieldMap.sourceId` 字段，输出同一个 `ProjectManagementStatusCallback`；当没有 `sourceId` custom field 时，回退使用 Jira issue key 作为 `externalKey`，只适合作为人工排查兜底。

字段要求：

- `fields=key,updated,status,<sourceIdField>`
- `<sourceIdField>` 来自 `fieldMap.sourceId`，用于把 Jira issue 映射回 Cognitive OS work item 的 `externalKey`。
- 如果没有配置 `fieldMap.sourceId`，回退使用 Jira issue key 作为 `externalKey`，但只能用于人工排查，不能保证自动更新 work order。
- 轮询结果统一输出 `ProjectManagementStatusCallback`，再通过 `POST /api/workspaces/:workspaceId/commands/project-management-status-callback` 进入回写链路。

## 6. 错误分类

| HTTP/场景 | receipt |
| --- | --- |
| 400 | `JIRA_FIELD_MAPPING_ERROR`, failed |
| createmeta 缺少配置字段 | `JIRA_FIELD_MAPPING_INVALID`, blocked |
| 401/403 | `JIRA_AUTHORIZATION_BLOCKED`, blocked |
| 404 | `JIRA_CONFIGURATION_NOT_FOUND`, blocked |
| 409 | `JIRA_IDEMPOTENCY_CONFLICT`, failed |
| 429 | `JIRA_RATE_LIMITED`, failed + retryAfter |
| 5xx/network | `JIRA_TRANSIENT_ERROR`, failed + retryAfter |

如果部分 issue 已创建，receipt 必须保留 `externalProjectId`、`externalItemIds` 和 `externalDocumentIds`；重试时跳过已知 external ids。

## 7. 部分成功续跑

Jira adapter 支持从上一轮 failed receipt 续跑：

- 如果 receipt 已有 `externalProjectId`，重试不会重新创建 Epic。
- 如果 receipt 已有某个 `externalItemIds[].externalKey`，重试不会重新创建对应 Story/Task。
- 如果 receipt 已有 `externalDocumentIds`，重试会沿用这些文档引用；否则在已有 Epic 上重新生成 description/document receipts。
- backend worker 和 `POST /api/connector-jobs/:jobId/run` 都会把失败 job 的上一轮 receipt 传给 Jira adapter，因此自动重试和手动重试具备相同行为。
- 重试仍会先执行 createmeta 校验；字段配置已失效时会在新增 issue 前阻断，保留上一轮 external ids 作为排障依据。

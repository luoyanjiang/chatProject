# Jira Cloud / Data Center Adapter Contract

## 1. 目标

Jira adapter 把 Cognitive OS 的立项包和生产 pipeline 写入企业已有 Jira 项目。首版不创建 Jira Project，而是在已配置 `projectKey` 下创建 Epic、Story/Task 和 Sub-task。文档先进入 issue description 或 attachment；Confluence 作为独立 adapter。

## 2. 配置

```ts
interface JiraProjectManagementAdapterConfig {
  deploymentKind: 'cloud' | 'data_center';
  baseUrl: string;
  cloudId?: string;
  authMode: 'api_token' | 'oauth_app' | 'pat';
  email?: string;
  apiToken?: string;
  personalAccessToken?: string;
  bearerToken?: string;
  projectKey: string;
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
}
```

## 3. API 路径

- Cloud：`/rest/api/3`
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

机器可读交接物：

- Callback JSON Schema: `docs/contracts/project-management-status-callback.schema.json`
- Jira needs-review example: `docs/examples/project-management-status-callback.jira.needs-review.json`
- TypeScript contract: `apps/cognitive-os/src/domain/projectManagementStatusCallback.ts`

JQL fallback：

```text
project = <projectKey> AND labels in ("cognitive-os") AND updated >= "<lastSyncAt>"
```

实现入口：`pollJiraProjectManagementStatusCallbacks()`。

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

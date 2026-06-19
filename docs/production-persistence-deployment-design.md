# 生产持久化与部署设计

## 1. 默认底座

- Postgres：主数据、资源表、审计、outbox、connector job。
- OIDC/JWT：企业身份认证。
- Durable queue：Redis/BullMQ 或等价托管队列。
- Object storage：外部扫描原文引用、附件、导出物。
- OpenTelemetry + Prometheus/Grafana：日志、指标、trace 和告警。

## 2. 数据库策略

第一阶段用 `resource_rows` JSONB 泛化表承接当前 resource repository：

```sql
CREATE TABLE resource_rows (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  table_name text NOT NULL,
  resource_id text NOT NULL,
  row_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, workspace_id, table_name, resource_id)
);
```

同时把高价值运营表强类型化：`audit_events`、`workflow_outbox_items`、`connector_jobs`、`role_bindings`、`service_credentials`，以及运行事实表 `knowledge_interaction_records`、`workflow_outbox_worker_runs`、`backend_worker_cycles`、`agent_runtime_runs`、`project_status_polling_runs`。

运营与运行强类型表采用镜像策略：`PostgresResourceRepository.upsert()` 仍先写 `resource_rows`，保证 API 和前端资源目录的兼容性；当写入审计事件、outbox item、connector job、role binding、service credential、知识交互、outbox worker run、backend worker cycle 或 agent runtime run 时，会同步镜像到对应强类型表。`project_management.status_polling_run` 审计事件会额外镜像到 `project_status_polling_runs`，保留 `projectPackageId`、`externalProjectId`、callback 成功/失败数、`lastSyncAt/nextSyncAt` 游标和原始审计载荷。授权决策以资源仓库中的 `role_bindings` 为事实来源，强类型表用于审计查询和运营分析，不成为另一套分叉授权配置。`claimPostgresWorkflowOutboxItems()`、`markPostgresWorkflowOutboxFailure()`、`markPostgresWorkflowOutboxDeadLetter()` 这些直接更新 outbox 状态的 helper 也会回填 `workflow_outbox_items` 强类型表。这样运营面板、Prometheus 指标、审计查询和后续分区/归档可以直接使用结构化列，而不用长期依赖 JSONB 扫描。

企业查询索引采用“typed fact 优先、`resource_rows` 补足权限范围”的策略：审计导出走 `audit_events` 的 workspace/time/action/target 索引；outbox、connector 和 backend worker operator 页面走强类型表的 status/due/latest 索引；频道权限过滤、Lists/Canvas/消息等频道内资源仍通过 `resource_rows_channel_scope_updated_idx` 先按 `tenant_id/workspace_id/table_name/channelId/updated_at` 收敛候选集。`resource_rows_workflow_run_status_idx` 预留给后续把 `channelWorkflowRuns` 正式纳入 normalized resource 时的 dashboard/status 查询。

迁移执行：

- `buildPostgresProductionMigrations()` 生成生产迁移 SQL。
- `runPostgresProductionMigrations()` 使用 `cognitive_os_schema_migrations` ledger 跳过已应用迁移。
- `npm run db:migrations:plan` 输出完整 SQL bundle，用于部署前审阅。
- `DATABASE_URL=postgres://... npm run db:migrate` 连接 Postgres 并应用 pending migration。
- `DATABASE_URL=postgres://... TENANT_ID=tenant-acme WORKSPACE_ID=demo npm run db:seed:demo` 会先执行 pending migration，再把当前 demo snapshot 写入 `resource_rows`，用于预生产验收或新环境 smoke test。
- 每条 pending migration 独立事务执行，失败时 rollback 并保留已完成迁移记录。
- `/api/health` 暴露迁移清单，API contract 中 `postgres-persistence` 状态为 `migration_runner_ready`。
- `/api/readiness` 暴露部署就绪检查：workspace store、resource repository、企业 RBAC、Generic/Jira/Plane connector、知识集成 API 配置状态。该接口只做本地配置检查，不访问外部项目管理平台或知识平台，也不返回任何密钥明文，适合作为 Kubernetes readiness probe 或托管平台健康门禁。

当前迁移清单：

- `001_resource_rows`：泛化资源表。
- `002_operational_tables`：审计、outbox item、connector job。
- `003_rbac_and_credentials`：角色绑定和服务凭证。
- `004_runtime_fact_tables`：知识交互、outbox worker run、backend worker cycle、agent runtime run 四类运行事实表。
- `005_outbox_claim_indexes`：为 Postgres outbox worker 的租户/工作区/status/nextAttemptAt/leaseExpiresAt claim 查询建立表达式索引。
- `006_tenant_workspace_rls_policies`：为所有带 `tenant_id/workspace_id` 的生产表安装可选 RLS policy scaffold，但不默认 `ENABLE ROW LEVEL SECURITY`，避免尚未设置 session scope 的连接被锁死。
- `007_project_status_polling_runs`：为 Jira project status polling worker 建立强类型运行事实表、按 workspace/project 的时间索引，以及对应租户/工作区 RLS policy scaffold。
- `008_role_binding_status`：为 RBAC binding 增加 status 列和按 workspace/status/role 的运营索引。
- `009_connector_job_claim_indexes`：为 Postgres connector worker 的租户/工作区/status/nextRunAt/leaseExpiresAt claim 查询建立表达式索引。
- `010_connector_worker_runs`：为 durable connector worker run 建立强类型运行事实表、心跳索引和 RLS policy scaffold。
- `011_workflow_outbox_worker_run_operational_counts`：为 workflow outbox worker run 增加 claimed/processed/succeeded/failed/blocked/dead-letter/retry/queue-depth 运营计数和 status 索引。
- `012_connector_worker_run_operational_counts`：为 connector worker run 增加 retry/queue-depth 运营计数和 status 索引。
- `013_connector_remediation_records`：为 connector dead-letter/failure remediation 建立强类型记录、job/status 索引和 RLS policy scaffold。
- `014_enterprise_query_indexes`：为 paginated audit export、operator dashboard、typed outbox/connector 查询、backend cycle 最新记录、频道权限过滤和 workflow run status 预留查询建立企业索引。

## 3. 租户隔离

- 所有表带 `tenant_id`、`workspace_id`。
- repository 强制 scope；migration `006_tenant_workspace_rls_policies` 预安装 policy，生产环境可在 API 连接层每次请求设置 `cognitive_os.tenant_id` 与 `cognitive_os.workspace_id` 后，对目标表执行 `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`。
- service account token 只能访问授权 workspace 和 operation。

## 4. Worker 队列

- outbox worker：消费 `workflow_outbox_items`，支持 claim、retry、dead-letter。
- Postgres outbox 持久化基线：`claimPostgresWorkflowOutboxItems()` 使用 tenant/workspace scope 和 `FOR UPDATE SKIP LOCKED` 把 due item 标记为 `running`；`markPostgresWorkflowOutboxFailure()` 原子递增 attempts，未耗尽时写入 `failed + nextAttemptAt`，耗尽时写入 `dead_letter + blockedReason=max_attempts_exceeded`；`markPostgresWorkflowOutboxDeadLetter()` 保留人工或策略触发的直接死信入口。
- `runPostgresWorkflowOutboxWorkerBatch()` 是生产 outbox worker 的最小运行时入口：先 claim due rows，再执行 outbox batch，成功项写回 `succeeded`，失败项走 retry/dead-letter helper，并把 `WorkflowOutboxWorkerRun` 写入 `workflow_outbox_worker_runs`。
- worker run 会持久化部署运行元数据：`workerId`、`heartbeatAt`、`leaseExpiresAt`、`queueDepthAtStart`、`queueDepthAtEnd`。运营概览据此计算最新心跳、最新 worker、队列深度、到期重试、死信数量、过期 worker 和活跃 lease；心跳超过 10 分钟未更新会被判定为 stale worker。
- `npm run worker:outbox:postgres` 是可部署的单批次 worker 入口，读取 `DATABASE_URL`、`TENANT_ID`、`WORKSPACE_ID`、`OUTBOX_WORKER_ID`、`OUTBOX_WORKER_LIMIT`、`OUTBOX_WORKER_LEASE_SECONDS`，执行后关闭 pg client 并输出批次摘要。该 standalone worker 默认不认领 `targetSystem: "agenthub"`；AgentHub outbound dispatch 由 backend worker cycle 负责，standalone worker run audit 会在存在 open AgentHub item 时记录保留说明。
- connector worker：执行 Jira/Plane/Generic/Feishu/Linear adapter。
- scanner worker：独立服务，拉取 source/job 并回写 result。
- knowledge relay：同步 intake 和 callback。

## 5. 部署拓扑

```text
web
api
outbox-worker
connector-worker
external-scanner-service
knowledge-callback-relay
Postgres
Redis/queue
object-storage
observability-stack
```

推荐入口保持同源：

- `web` 负责静态前端资源。
- `/api` 由 Nginx、Caddy 或云负载均衡反向代理到 `api`。
- `api` 容器内使用 `HOST=0.0.0.0` 监听。
- 只有在前后端不得不拆域时，才启用 `COGNITIVE_OS_ALLOWED_ORIGINS=https://signalhub.example.com` 这种明确白名单。

参考样例：

- Nginx reverse proxy: `apps/cognitive-os/ops/nginx.signalhub.conf.example`
- Compose service env: `apps/cognitive-os/ops/docker-compose.production.yml`

## 6. 告警

- readiness 中关键配置从 `configured/ready` 变为 `not_configured`
- outbox dead-letter > 0
- outbox worker stale count > 0 或 active lease 长时间为 0
- connector 5xx/429 激增
- scanner blocked/requires legal review 激增
- knowledge callback signature failure
- tenant scope violation
- worker cycle 延迟超过阈值
- Postgres migration ledger 异常或 pending 时间超过部署窗口

Prometheus scrape endpoint:

- `GET /api/workspaces/:workspaceId/metrics`
- `GET /api/workspaces/:workspaceId/worker-health`
- 格式：`text/plain; version=0.0.4`
- 标签：`tenant_id`、`workspace_id`，connector 指标额外带 `target_system/status`，worker health 指标额外带 `health`。
- 推荐告警直接使用 `ops/prometheus-alerts.yml`；核心规则覆盖 `cognitive_os_worker_health{health="critical"}`、`cognitive_os_workflow_outbox_dead_letters`、`cognitive_os_worker_stale_count`、`cognitive_os_connector_worker_failed_runs`、`cognitive_os_project_status_polling_failures` 和 `cognitive_os_authorization_denied_total` 的增长或非零状态。
- Worker loop 运维入口见 `apps/cognitive-os/docs/production-worker-runbook.md`，其中包含 `npm run worker:outbox:postgres:loop`、`npm run worker:connector:postgres:loop`、`WORKER_LOOP_MAX_FAILURES`、idle backoff 和 dead-letter 处理步骤。

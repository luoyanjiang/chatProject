# Cognitive OS Prototype

AI 原生组织认知操作台的前端原型与第一版后端服务骨架。

## Scripts

```bash
npm run dev      # Vite frontend
npm run backend  # Node backend service, default http://127.0.0.1:4180 unless HOST overrides it
npm run external-scanner  # Reference external scanner worker
npm run jira-status-poll  # Jira JQL polling fallback worker
npm run knowledge-intake-sync  # Outbound knowledge platform intake sync relay
npm run worker:outbox:postgres  # Durable Postgres workflow outbox worker
npm run worker:connector:postgres  # Durable Postgres project-management connector worker
npm run db:migrate  # Apply Postgres production migrations
npm test
npm run lint
npm run build
```

## Frontend Backend Mode

默认前端使用浏览器 localStorage mock。要让前端改走后端，推荐用同源 `/api`，这样局域网开发和正式环境都不用把浏览器直接指向 `127.0.0.1:4180`：

```bash
VITE_COGNITIVE_OS_API_BASE_URL=/ \
VITE_COGNITIVE_OS_WORKSPACE_ID=default \
npm run dev
```

Vite 会把 `/api` 代理到 `COGNITIVE_OS_PROXY_TARGET`；未显式配置时默认走 `http://127.0.0.1:4180`。

## LAN Development

当前仓库已经支持把前后端暴露到局域网：

```bash
npm run backend
npm run dev
```

本机默认通过 `apps/cognitive-os/.env.local` 使用：

```bash
HOST=0.0.0.0
COGNITIVE_OS_WEB_HOST=0.0.0.0
COGNITIVE_OS_WEB_ALLOWED_HOSTS=all
VITE_COGNITIVE_OS_API_BASE_URL=/
```

启动后，局域网其他设备可以直接访问：

```bash
http://<your-lan-ip>:5173
```

如果想验证构建产物，也可以：

```bash
npm run build
npm run preview
```

然后访问：

```bash
http://<your-lan-ip>:4173
```

## Backend

后端入口在 `server/nodeServer.ts`。当前使用内存或文件型 workspace store，提供 snapshot、资源目录、Workflow Command API、Backend Worker cycle 和 Generic HTTP connector adapter。

已接入前端的命令包括：频道知识/Idea 评审、调研完成、行动审批、立项提交、立项批准、生产工单流转和学习回流；未配置后端时仍自动回到本地 mock 领域命令。

Generic connector 环境变量：

```bash
HOST=0.0.0.0
PORT=4180
COGNITIVE_OS_ALLOWED_ORIGINS=https://signalhub.example.com
WORKSPACE_STORE_FILE=.cognitive-os/workspaces.json
BACKEND_WORKER_INTERVAL_MS=30000
GENERIC_PM_CONNECTOR_URL=http://127.0.0.1:9000/projects
GENERIC_PM_CONNECTOR_TOKEN=optional-token
```

设置 `WORKSPACE_STORE_FILE` 后，后端会使用文件型 workspace store，服务重启后仍能恢复工作区 snapshot。设置 `BACKEND_WORKER_INTERVAL_MS` 后，Node 服务会周期性调用 backend worker cycle，自动扫描 outbox 与 connector jobs；也可在后台运营页手动触发 `POST /api/backend-worker/run-cycle`，并通过 `GET /api/backend-worker/cycles` 查看 cycle history。连接器作业在 backend mode 下会调用 `POST /api/connector-jobs/:jobId/run`，成功后同步更新项目交接状态。

## Production Notes

正式环境建议保持前后端同源：

```bash
VITE_COGNITIVE_OS_API_BASE_URL=/
HOST=0.0.0.0
```

然后在 Nginx、Caddy 或云负载均衡层把：

```text
/
```

指向前端静态资源，把：

```text
/api
```

反向代理到 Node backend。只有在前后端必须跨域拆分时，才设置 `COGNITIVE_OS_ALLOWED_ORIGINS` 为明确的域名白名单，而不是 `*`。

Postgres production mode 已拆出两个可独立部署的 durable worker：`worker:outbox:postgres` 负责 workflow outbox 的 claim/lease/retry/dead-letter，`worker:connector:postgres` 负责 connector jobs 的 claim/lease、Jira/Plane/Generic adapter 执行、receipt 回写、失败重试、dead-letter 与审计事件。二者都使用 `DATABASE_URL`、`TENANT_ID`、`WORKSPACE_ID` 和各自的 `*_WORKER_ID`/`*_WORKER_LIMIT`/`*_LEASE_SECONDS` 环境变量。

## Docker Image

SignalHub ships a local Docker image definition at `Dockerfile`. The same image
is used by the API, release job, workers, smoke jobs, and optional frontend
preview container.

```bash
cd apps/cognitive-os
docker build -t cognitive-os:latest .
docker run --rm -p 4180:4180 --env-file .env.production cognitive-os:latest
```

Production compose can build the image directly:

```bash
cd apps/cognitive-os
docker compose -f ops/docker-compose.production.yml build
docker compose -f ops/docker-compose.production.yml up -d
```

To also serve the built frontend with Vite preview, enable the optional `web`
profile. The preview service serves `dist` and proxies `/api` to the API
service.

```bash
docker compose -f ops/docker-compose.production.yml --profile web up -d
```

更多细节见 `../../docs/cognitive-os-backend-service.md`。

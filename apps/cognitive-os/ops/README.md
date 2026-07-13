# SignalHub Ops — 部署与镜像构建

本目录存放 SignalHub 的生产部署与运维配置：

| 文件 | 用途 |
|---|---|
| `docker-compose.production.yml` | 生产镜像 bake / compose 定义 |
| `nginx.signalhub.conf.example` | Nginx 反代示例 |
| `prometheus.yml` · `prometheus-alerts.yml` | 监控与告警 |

镜像构建/推送由 GitHub Actions workflow `.github/workflows/build-images.yml`（"Build SignalHub images"）完成。

## 镜像构建 CI

**触发**：`push` 到 `main`、打 tag、或手动 `workflow_dispatch`。跑在 **self-hosted** runner 上，多架构构建（`linux/amd64,linux/arm64`）并推送到 Harbor 仓库 `registry.lan:8088`。

### 必需的仓库 Secret

要真正**构建并推送**镜像，需要在仓库配置两个 Harbor 机器人凭据：

| Secret | 说明 |
|---|---|
| `HARBOR_ROBOT_USERNAME` | Harbor 机器人账号名（如 `robot$signalhub+ci`） |
| `HARBOR_ROBOT_TOKEN` | 该机器人的令牌 |

**配置路径**：GitHub 仓库 → **Settings → Secrets and variables → Actions → New repository secret**，分别添加上面两个（名字必须完全一致）。

配好后，下一次 `push` 到 `main` / 打 tag / 手动触发即会执行真实的 `docker buildx bake --push`，把镜像推到 `registry.lan:8088`。

### 未配置时的行为（优雅降级）

若两个 Secret **任一缺失**，workflow **不会失败**：`Check Harbor credentials` 步骤会把后续的 QEMU/Buildx/登录/构建/推送步骤全部跳过，job 以**成功**结束，并在日志里给出一条 `::notice::` 说明如何启用。

> 设计原因：此前缺失凭据会让登录步骤 `exit 1`，导致每次合并 `main` 都变红（纯基础设施问题，与应用代码无关）。改为缺失即跳过后，缺一个运维 Secret 不再污染主干 CI 状态；补齐 Secret 即自动恢复真实构建推送。

### 本地手动构建（可选）

```bash
cd apps/cognitive-os/ops
touch ../.env.production   # bake 需要的占位 env 文件
REGISTRY=registry.lan:8088 TAG=$(git rev-parse --short HEAD) \
  docker buildx bake -f docker-compose.production.yml \
    --allow=fs.read=.. \
    --set '*.platform=linux/amd64,linux/arm64' \
    --push        # 省略 --push 则仅本地构建校验（多架构需配 --set '*.output=type=cacheonly'）
```

运行时环境变量（`ONTOCORE_*` / `AGENTHUB_*` / `POSTGRES_*` / Slack / OpenAI 等）见 `apps/cognitive-os/.env.production.example`。

## 构建期参数（VITE_*，编译进静态包，改了必须重新 bake）

| Build arg | 默认 | 说明 |
|---|---|---|
| `VITE_COGNITIVE_OS_API_BASE_URL` | `/` | 前端调后端的基址；`/` 经 `web`(preview) 代理到 `api:4180`。 |
| `VITE_COGNITIVE_OS_WORKSPACE_ID` | `default` | 默认工作区。 |
| `VITE_COGNITIVE_OS_REQUIRE_BACKEND` | `true` | **Phase 6 强制后端**：前端拒绝静默降级到 mock，后端不可达即报错。生产默认开;需 `API_BASE_URL` 非空(默认 `/` 满足)。设为空则关闭(回到可 mock 降级)。 |

> 这些是 VITE 编译期变量,写死在构建产物里。改任一项都要**重新构建镜像**(compose `build.args` / `docker buildx bake`),运行时改 env 无效。

## 横向扩展（多实例）注意事项

`server/redisRealtimeBus.ts`（Phase 10）提供跨实例的 Redis pub/sub 实时总线,但 `nodeServer` **默认用进程内实现**(`resolveRealtimeBus` 仅在传入 `redis` 选项时启用)。单实例部署无需改动;若要跑多个 `api` 副本做横向扩展,需把 realtimeBus 切到 Redis 实现(共享同一 `REDIS_URL`),否则 A 实例发布的实时事件不会扇给连在 B 实例上的 SSE 连接。

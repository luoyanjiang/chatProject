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

# SignalHub (cognitive-os) 部署与配置

两种方式,产物相同。详见 NexaOps `docs/deploy-and-config.md`。

## 组成
- compose:`apps/cognitive-os/ops/docker-compose.production.yml`(api/web/outbox-worker/connector-worker/db-release/postgres/redis/prometheus)。
- 端口:api `:4180`、prometheus `:9090`、postgres `${POSTGRES_PORT:-5432}`(与他栈冲突时设 `POSTGRES_PORT=5433`)。
- 前置:首次需 `apps/cognitive-os/.env.production` 存在(可空):`mkdir -p apps/cognitive-os && touch apps/cognitive-os/.env.production`。

## 方式 A:线上(NexaOps)
1. 接入目标机(enroll,自动注入 Consul 只读 token)。
2. **配置中心 `/config-center` → signalhub** 填密钥(见下)。
3. Build 页选 SignalHub + 目标机 →「构建并部署」(自动渲染 .env + extra_hosts + 起栈 + 注册)。

## 方式 B:线下手动
```bash
git clone <repo> && cd <repo>/apps/cognitive-os/ops
mkdir -p .. ; : > ../.env.production              # 前置文件
# 在本目录写 .env(见下「配置键」)
POSTGRES_PORT=5433 REGISTRY=registry.lan:8088 TAG=latest \
  docker compose -p ops -f docker-compose.production.yml up -d
```
跨产品逻辑名:compose 已支持 `extra_hosts`(`agenthub.lan` 等),或宿主 `/etc/hosts`。改配置:编辑 .env → 重跑 up。

## 配置键(KV `nexaops/signalhub/` 或 .env 同名)
- 验 AgentHub webhook:`AGENTHUB_WEBHOOK_SECRET`(= AgentHub `SIGNALHUB_WEBHOOK_SECRET` **同值**)
- 验 OntoCore 回调:`ONTOCORE_CALLBACK_SECRET`(= OntoCore 侧同值)
- 调 AgentHub:`AGENTHUB_URL`(+ 服务凭据,规划走 Keycloak client_credentials 自动刷新)
- 内部 DATABASE_URL/REDIS_URL 走 compose 默认,无需配。

## 集成入口
- 收 AgentHub 执行事件:`POST /api/webhooks/agenthub`(HMAC `X-AgentHub-Signature: v1=<HMAC-SHA256(secret, rawBody)>`)。

## 前端 / 兜底
`web` 是 compose 服务,随栈起,无需单独启动。跨产品对端没起→降级,SignalHub 独立启动;Consul 不可用→走方式 B。

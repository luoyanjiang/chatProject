# 后端收敛设计（Phase 9）：双后端 → 单一 Docmost NestJS

> 决策来源：用户「phase9 架构我希望合二为一，双基础设施太冗余了」。
> 本文是**方向建议 + 分阶段增量计划**，供确认大方向后再逐阶段执行。**尚未开始破坏性改动。**

## 0. 结论（建议）

**Docmost（NestJS）成为单一后端，SignalHub Node 的能力逐步并入，SignalHub Node 最终退役。**
不是反过来，也不另起炉灶。

一句话理由：Docmost 是**成熟框架**且带着最难复制的基建（协同文档 Hocuspocus/Yjs、会话鉴权 + EE SSO/MFA、Socket.IO 可横扩实时、BullMQ 队列），而 **PMO 已经完整并入 Docmost**，收敛模式已被验证；SignalHub Node 是裸 http server + 24k 行自研资源/命令引擎，属「可搬」的 CRUD + workers + 集成。反向把 Docmost 的协同编辑塞进裸 http server 是倒退。

## 1. 现状：两套后端（冗余源）

| | SignalHub Node（`apps/cognitive-os/server`） | Docmost NestJS（`/home/user/docmost` apps/server） |
|---|---|---|
| 框架 | 裸 `http` server（`nodeServer.ts`） | NestJS + Fastify |
| 核心 | `backendService.ts` **24k 行**：channels/messages/threads/canvas/lists/workflows/agent-runtime/governance/连接器/企业鉴权审计 | `core/*` 模块：attachment/auth/comment/**pmo**/page/search/session/share/space/user/workspace… |
| 存储 | WorkspaceStore（文件）/ Postgres 资源库（`postgresResourceRepository`） | Postgres via **Kysely**（迁移 + repos + 类型） |
| 实时 | **SSE**：`realtimeBus`/`realtimeStream`/`presenceRegistry`（消息/presence/typing/已读，本轮已加 Redis 版 bus） | **Socket.IO** `WsGateway`（rooms: `user-`/`workspace-`/`space-` + redis-adapter 横扩）+ **Hocuspocus/Yjs** `/collab` 协同 |
| 队列/worker | Postgres workflow outbox worker、connector jobs worker | **BullMQ**（email/attachment/search/ai/notification/audit… + `pmo-outbox-queue`） |
| 鉴权 | 自研 embed-token + 请求身份 | **session-backed JWT**（cookie）+ EE OIDC/SAML/LDAP/SCIM/MFA（schema 在 core，impl 在 ee 子模块） |
| 邮件 | 无（Phase 5 只做了 transport 抽象） | **`integrations/mail`**（真 SMTP 驱动） |
| 集成 | Jira / knowledge platform / nexaos / ontocore / external scanner | 各自散在 core/integrations |

**冗余**：两套 PG、两套 Redis 用法、两套鉴权、两套实时、两套运维/可观测，外加 iframe + REST + embed-token 的缝合面。

## 2. 收敛已经开始（先例）

Docmost `core/pmo/` 已并入完整一套：`pmo.controller`（portfolio 读模型）、`pmo-command.controller`（CASL 写路径 → `pmo_stage_transitions`）、`pmo-outbox.processor`（BullMQ 可靠性环）+ `pmo-connector`（真 Plane/Jira 目标接口）、`pmo-ai`（AI 建议）、`pmo-channel-doc`（channel→page 绑定 `pmo_channel_docs`）、`pmo-source-ref`（backlink 索引 `pmo_source_refs`）；6 张 `20260712` 迁移；repos 在 `database/repos/pmo/`。

→ 这确立了**收敛模式**：SignalHub 的资源/命令能力 = Docmost NestJS 模块 + Kysely repo + 迁移 + BullMQ outbox + CASL 鉴权。后续每一族照此搬。

## 3. 收敛的最大价值：三个悬空项「顺带」落地

之前标为「待外部基建」的三项，本质是**因为在错的后端上**。搬到 Docmost 即自带着落：

| 悬空项 | 收敛后的着落 |
|---|---|
| **Phase 5 真发邮件** | Docmost `integrations/mail` 已有真 SMTP 驱动 + `core/notification` 已走 WsGateway；我做的通知派发层 `dispatchNotificationIntents` 注入一个包 Docmost mail 的 transport 即真发 |
| **Phase 7 SSO/MFA** | Docmost EE 已有 OIDC/SAML/LDAP/SCIM/MFA（DB schema 已在 core 迁移；impl 在 ee 子模块，初始化子模块 + 配真 IdP 即用） |
| **Phase 10 横向扩展** | Docmost Socket.IO 已有 redis-adapter 横扩；实时收敛到 WsGateway 后自带多实例扇出（我自研的 SSE Redis bus 不再必要） |

这是「合二为一」除了去冗余之外最实的收益论证。

## 4. 目标架构（单一后端）

- **一套 NestJS（Fastify）** 后端；**一套 Postgres**（Kysely 迁移）；**一套 Redis**（BullMQ + cache + socket.io adapter）；**一套 session JWT 鉴权**（含 EE SSO/MFA）；**一套实时**（Socket.IO WsGateway rooms + Hocuspocus/Yjs 协同）；一套运维/可观测。
- SignalHub 前端从「iframe 嵌 Docmost + 双 REST 后端」变成**同源单后端**；embed-token 交换、iframe frame-header、SameSite=None cookie 这套缝合随之消失。

### 关键映射（SignalHub → Docmost 落点）

| SignalHub 能力 | Docmost 目标落点 |
|---|---|
| 消息/线程/canvas/lists 资源+命令（`backendService` 大头） | 新 NestJS 模块（`core/channel`、`core/message`…）+ Kysely repos + 迁移，**仿 pmo 模式** |
| SSE 实时（消息/presence/typing/已读） | **Socket.IO `WsGateway`** 事件（room `workspace-<id>`；DM 用 `user-<id>` 定向，天然对齐我做的 `targetUserIds` 语义）+ redis-adapter 横扩 |
| Postgres workflow outbox / connector worker | **BullMQ** processors（仿 `pmo-outbox.processor`） |
| 集成（Jira/knowledge/nexaos/ontocore/scanner）+ webhooks | `core/integrations` 下各模块 + webhook controllers（复用 Docmost throttle/security 中间件） |
| assistant / agent-runtime | NestJS 模块 + queue |
| 通知派发（Phase 5） | `core/notification` + `integrations/mail`（真发邮件） |
| 企业鉴权审计 | Docmost `integrations/audit` + EE 鉴权 |

## 5. 分阶段增量迁移（strangler-fig 绞杀者，全程保持可用）

不大爆炸。一族能力一族地搬进 Docmost，SignalHub Node 当代理兜底，最后才退役。每阶段可独立上线、可回滚。

- **9.1 数据面收敛**：SignalHub 核心资源（`channel_messages`/`channel_threads`/canvas/lists…）建 Kysely 迁移 + repos 到 Docmost；确定一套 Redis 实例服务两边。
- **9.2 统一鉴权会话**：SignalHub 前端改用 Docmost session（同源），**去掉 embed-token 交换**——解耦第一刀，立即减一套鉴权。
- **9.3 逐族搬命令/资源 API**：channels/messages 先行（对齐我本轮的 IM 实时）→ 逐族；SignalHub Node 对未迁族做**反向代理**兜底，直到每族迁完。
- **9.4 实时收敛**：SSE → Socket.IO 事件。前端 realtime hook 把传输从 `EventSource` 换成 `socket.io-client`；**我做的 store/reducer（`realtimeMessages`/`realtimePresenceStore`/`realtimeTypingStore`/`realtimeReadReceipts`/`realtimeDirectMessages`）几乎可全复用，只换传输层**。DM 定向用 `user-<id>` room。
- **9.5 搬 workers** 到 BullMQ。
- **9.6 搬集成 + webhooks**。
- **9.7 前端切同源单后端**；拆 iframe + REST + embed-token 桥。
- **9.8 退役 SignalHub Node** + 其 PG/Redis；单基建、单运维。

## 6. 风险 / 取舍

- **24k 行 `backendService`** 是最大工作量：按族切 + 代理兜底降风险，不一次性搬。
- **实时换传输**：SSE→socket.io 是前端传输层改动；但业务 store/reducer 可复用，且 Docmost 的 room 模型（`user-`/`workspace-`）天然承载频道广播 + DM 定向。
- **EE 子模块缺失**：本 checkout `apps/server/src/ee` 为空（submodule 未初始化），SSO/MFA impl 不在（schema 在 core）；Phase 7 真落地仍需初始化 ee 子模块 + 真 IdP 配置。
- **迁移期一致性**：过渡期用「代理兜底 + 单写」，避免双后端双写。

## 7. 建议的第一刀

两个候选起点，建议 **先 9.2（统一会话，去 embed-token）**：它是纯解耦、独立可上线、立刻减一套鉴权与 iframe 缝合，且不牵动 24k 行 service；做完再进 9.1/9.3 搬数据与 API。

> **待确认**：本方向（Docmost 吃掉 SignalHub、strangler 分阶段）认可后，我从 9.2 起逐阶段落地——每阶段一个可独立 review/回滚的 PR。跨 fuse（Docmost，私有）与 chatProject 两仓，需要 Docmost 仓在会话内可写。

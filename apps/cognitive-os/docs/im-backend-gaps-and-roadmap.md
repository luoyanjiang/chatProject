# SignalHub · IM 能力现状 / 全部后端 GAP / 补齐路线图

> 依据三方（当前系统 · Huly · Mattermost）源码与官方文档实读盘点，2026-07-12。
> 口径：各系统的**免费 / 自托管构建**。本文档是「按顺序实现」的施工蓝本。

---

## 0. TL;DR

- **IM 现状**：SignalHub 有一套 **Slack 级的消息功能面**（频道/线程/反应/编辑删除/置顶/@提及/斜杠命令，均带审计、可落 Postgres），但**底座三大硬伤**：① **没有任何实时层**（无 WebSocket/SSE/轮询，对端刷新才可见）；② **默认是单机 localStorage demo**（还会伪造 peer 回复）；③ **私信 DM 不落库**（刷新即丢）。→ 是「长得像 IM 的协作 UI」，不是生产级 IM。
- **最关键三条**（决定能否叫团队协作平台）：**G 双后端收敛 → A 实时层 → B 企业身份接线**。
- **实现顺序**见 §3（Phase 1…10），每阶段带范围 / 关键文件 / 完成判据（DoD）。

---

## 1. IM 能力现状（源码实证）

### 1.1 已具备（功能面）
频道（`public|private|restricted|external` + `dm|attention|channel_collection` 类型，`src/domain/types.ts`）、成员与邀请（`appChannelParticipantActions.ts`，`POST …/channels/:id/invitations|ai-roles`）、消息发/编辑/删除（**带审计**，`channelMessages.ts` + `PATCH/DELETE …/messages/:id`）、引用与结构化分享贴、投票、线程（建/关注/已读，`channelThreads.ts` + `…/threads*`）、表情反应、保存/稍后、置顶（`channelPins.ts`）、@提及（`@ai` 触发 Agent）、斜杠工作流命令、入站 webhook（agenthub/github/jira）、通知偏好（`all|mentions|digest|mute`）、未读收件箱（`signalHubInboxModel.ts`）、Huddle 笔记。

### 1.2 底座真相（两模式，均无实时）
- **默认 `local` 模式**（`resolveCognitiveOsApiMode`，`src/domain/backendApi.ts`）：消息存 `CognitiveOsSnapshot.channelMessages` → `localStorage`（`mockApi.ts`），并**伪造 peer 广播回复**（`appChannelMessageSendActions.ts` 的 `createProjectPriorityBroadcastMessages`）。**单机单用户**。
- **可选 `backend` 模式**（配 `VITE_COGNITIVE_OS_API_BASE_URL`）：POST 到 SignalHub Node 服务 → 落 Postgres `channel_messages`（`server/resourceRepository.ts`, `postgresResourceRepository.ts`），**真·多用户持久化**，但对端靠**重新拉取快照**（`backendResourceHydration.ts`）才看得到——**拉取投递，无推送**。
- **实时层：全仓 `websocket/socket.io/EventSource/SSE` 零命中**（消息侧）。`nodeServer.ts` 是纯 `http.createServer` 单分发器（唯一例外是 AI 助理的 SSE 流式，`assistantService.ts`——这恰好是实时层可复用的范式）。Docmost 的 Socket.IO 只跑文档协同，SignalHub 聊天**未接**。
- **私信 DM**：`SignalHubDirectMessagesView.tsx` 纯组件 `useState`（`createdAt:'刚刚'`），**无表、无端点、刷新即丢**；群 DM 只有形状。
- **在线状态**：`member.presence` 是**写死示例数据**（`sampleData.ts`）；**无 typing**；读回执仅 pull 事件日志 stub（`readReceiptEvents.ts`，端点 `GET …/read-receipts/events` 自称 "realtime-**ready**"）。
- **消息通知**：仅站内 inbox，**无 email/移动推送**。

---

## 2. 全部 GAP（分类 · 严重度）

| # | 分类 | 严重度 | 现状 → 要补 |
|---|---|---|---|
| A | **IM / 实时** | 🔴 | 无实时投递；默认单机 localStorage（伪造 peer）；DM 不落库；无 presence/typing；读回执仅 pull stub；消息无 email/push；消息无全文搜索索引；富媒体薄（无 unfurl/代码块/音视频） |
| B | **身份与访问安全** | 🔴 | SSO/SAML/OIDC/LDAP/SCIM/MFA 依赖+迁移已备，但 Docmost `ee/` 空壳未接线；活的仅本地密码+API Key+embed 交换；通用审计写入器 noop |
| C | **搜索** | 🟠 | 仅 Postgres FTS 生效；Typesense 索引器 + pgvector 向量检索 EE 未接；聊天消息无索引 |
| D | **通知** | 🟠 | Docmost 邮件仅文档/评论；SignalHub 聊天无 email/push；全系统无移动推送 |
| E | **扩展性** | 🟠 | 无正式第三方插件系统（靠 Nest 模块+迁移+连接器 DI）；MCP 端点在但 EE/可选未接；无通用第三方 IM 集成生态 |
| F | **规模化 / HA** | 🟠 | 无公开大规模压测；无 HA 集群参考架构；SignalHub Node 服务扩展性/HA 未验证 |
| G | **架构 / 交付** | 🔴 | 「双后端」割裂：Docmost NestJS（文档+PMO）+ SignalHub Node（消息+工作流+连接器），两套 Postgres/Redis/鉴权/运维；默认 local 是单机 demo；DM 不落库 |
| H | **AI** | 🟡 | 后端 AI 仅 PMO 一个只读接地建议端点；广义 AI/embedding/向量 EE 未接；与 Docmost AI 割裂。（无 AI 写路径是刻意人工闸门设计，非缺陷） |
| I | **合规 / 许可** | 🟡 | Docmost 内核 AGPL-3.0（分发合规注意）；无企业级合规导出/数据保留 |
| J | **可观测 / 运维** | 🟡 | Docmost 有 pino+terminus+限流；SignalHub Node 观测面待确认；两系统各自监控，无统一 |

---

## 3. 补齐路线图（按依赖顺序实现）

> 每阶段独立可上线、可验证。前置依赖决定顺序：实时层（A）是 presence/typing/receipt 的地基；DM（A）依赖实时层；默认切后端（G）依赖实时层稳定。

### Phase 1 — 消息实时投递（SSE）🔴 · 地基
- **范围**：SignalHub Node 服务加一条 SSE 广播通道，消息 create/edit/delete/reaction 事件实时扇出到订阅的其他客户端；进程内事件总线（Redis-ready 接口，多实例可换 Redis pub/sub）。前端 `backend` 模式下用 `EventSource` 订阅并合并进 `channelMessages` 状态。
- **关键文件**：新增 `server/realtimeBus.ts`、`server/realtimeStream.ts`；`server/nodeServer.ts`（SSE 端点，仿 `assistantService` 流式）；`server/backendService.ts`（消息 create 处 `persistChannelMessageResources` 后 publish，`~11728`）；前端 `src/domain/backendApi.ts` / send-actions 订阅合并。
- **DoD**：两个浏览器（backend 模式）互相**实时**看到对方消息，无需刷新；单测 + 双客户端集成测试通过。
- **进展**：
  - ✅ **1a 后端已落地**（本次）：`realtimeBus`（进程内 pub/sub，Redis-ready）+ `realtimeStream`（SSE 写帧/心跳/清理）+ `GET /api/workspaces/:id/realtime/stream` 端点（`nodeServer` 直写原始管道）+ 消息 create 处 `realtimePublish` 扇出。测试 15 项含**真机 SSE 端到端**（起真服务→SSE 订阅→POST 消息→流实时收到 `channel-message`）。
  - ✅ **1b 前端订阅合并 + 全事件扩展**（本次）：后端 `edit/delete/reaction` 各扇出对应事件（`channel-message-updated/-deleted/-reaction`）；前端 `src/domain/realtimeMessages.ts` 纯合并（按 id upsert/删除，幂等去重不覆盖本地乐观态，带单测）+ `src/app/useRealtimeChannelMessages.ts`（`backend` 模式 `EventSource` 订阅，`EventSource` 自动重连，卸载清理）+ `App.tsx` 接线。测试共 23 项过、tsc/eslint 干净。
  - ✅ **前端集成验证**（本次）：`useRealtimeChannelMessages.test.tsx` 用 jsdom + 假 `EventSource` + `renderHook` 断言 presence/typing/read-receipt/message 帧真正路由进各自 store、首次心跳 POST、typing 发送端按当前用户配置、卸载清理连接与 presence——覆盖 Phase 1b/3b/4b 浏览器侧接线（不必起全栈）。
  - ⬜ **1c 收尾**（后续）：含工作流生成消息的统一 publish（收敛到 `persistChannelMessageResources`）；真机双浏览器 DoD 验证需以 backend 模式部署（`VITE_COGNITIVE_OS_API_BASE_URL` + Node 服务 memory/postgres 仓）。

### Phase 2 — 私信 DM 落库 🔴
- **范围**：DM 会话 + 消息进资源模型 + 端点；`SignalHubDirectMessagesView` 从组件态改接后端；刷新不丢；复用 Phase 1 实时投递。
- **DoD**：DM 跨刷新持久 + 实时送达。
- **进展**：
  - ✅ **2a DM 落库（快照持久）**（本次）：私信消息从视图组件态迁进 `CognitiveOsSnapshot.directMessages`（沿用 `projectInitiationSnapshots` 快照持久化范式），**跨刷新不丢**（local 模式落 localStorage、backend 模式落快照）。`directMessageConversations.ts` 加 `DirectMessageRecord` + `selectConversationDirectMessages` + `createOutgoingDirectMessageRecord`（纯函数带单测）；`mockApi`（接口 + createInitial + normalize arrayOr）；`useAppSnapshotState`（state/assembly/hydration/return）；`AppSignalHubRoutes` 发送 handler；`SignalHubDirectMessagesView` 改接 props。测试 35 项过、tsc/eslint 干净。
  - **架构取舍记录**：未走「DM = `kind:'dm'` 频道 + 复用 `channel_messages`」的大改（面过宽、牵动发送/水合全链），先用快照字段最小改造把「刷新即丢」这一最痛点闭合，可增量上线。
  - ✅ **2b DM 实时中继（定向投递）**（本次）：DM 接入 Phase 1 实时通道并加**定向投递**基座——
    - 后端：`realtimeBus` 加 `direct-message` 事件 + `targetUserIds` 白名单；`realtimeStream` 从 `?userId=` 取 viewer 身份，`shouldDeliverToViewer` 只把定向事件推给白名单连接（**DM 不外泄给整个工作区**，广播事件 targetUserIds 缺省照旧全发）；`POST …/realtime/direct-message` 端点扇出记录。测试 20 项含**真机 e2e**（收件人 SSE 收到、无关者收不到）。
    - 前端：`realtimeDirectMessages`（纯 `applyRealtimeDirectMessageEvent` 按 id 幂等 upsert + `coerceDirectMessageRecord` 容错，带单测）；`useRealtimeChannelMessages` 订阅 `direct-message` 写 `setDirectMessages` + stream URL 带 `userId`；`handleSendDirectMessage` backend 模式发「带真实发件人姓名」的同 id 中继记录（本端保留乐观「我」记录，回环幂等不覆盖），`targetUserIds` = 会话人类成员 + 本人。
    - tsc/eslint/vitest 全绿（realtime 全套 53 项）。
  - **仍待（后续）**：DM 会话当前是工作区内**共享的角色会话**（`dm-general-ai`/`dm-human-sales`/`dm-group-product`，从成员派生），非真正的按用户对（per-user-pair）私域会话；真正的一对一 DM 需把会话模型改成按用户对建键（评估是否收敛到 `channel_messages`）。本次先把「实时到达 + 定向不外泄」这条链路打通。

### Phase 3 — 在线状态 presence + 正在输入 typing 🟠
- **范围**：presence（在线/离开）与 typing 走 Phase 1 通道；presence 心跳 + 断线回收。
- **DoD**：成员在线态真实、对端可见 typing。
- **进展**：
  - ✅ **3a 后端已落地**（本次）：`realtimeBus` 加 `presence`/`typing` 事件类型；`presenceRegistry`（内存心跳 + TTL 过期 + 清扫，纯逻辑带单测，Redis-ready）；`POST …/realtime/presence`（心跳→变化时广播最新快照）+ `POST …/realtime/typing`（广播易逝 typing）；SSE 连接即下发当前 presence 快照（`initialEvents`）；周期清扫过期 presence 并广播离线扩散。测试 20 项含**真机 presence/typing e2e**（起服务→SSE 订阅→POST 心跳/typing→流实时收到）。
  - 🟡 **3b 前端 · presence 已落地**（本次）：`realtimePresenceStore`（模块级 `userId→status` store + 纯 `reducePresenceSnapshot` + 订阅者，带单测）；`useRealtimePresence`（`useSyncExternalStore` 暴露在线态 map / 单用户查询）；`useRealtimeChannelMessages` 扩展为订阅 `presence` 事件写 store + 按当前用户身份每 20s 发心跳（服务端 TTL 30s）+ 卸载清理；`ChannelParticipantsCard` 成员徽章改用实时在线态（`presenceMap[member.id] ?? member.presence`，替换写死示例数据的回落）。tsc/eslint/vitest 干净。
  - ✅ **3b 前端 · typing 已落地**（本次）：`realtimeTypingStore`（每频道 `userId→{userName,expiresAt}` + 纯 `applyRealtimeTypingEvent`/`sweepExpiredTyping`/`selectTypingUsers`，带本地 6s TTL，带单测）；`realtimeTypingSender`（输入时 POST typing，2.5s 节流，带单测）；`useRealtimeTyping`（`useSyncExternalStore` + `formatTypingIndicator` 折叠计数）；`useRealtimeChannelMessages` 订阅 `typing` 事件写 store + 每 2s 清扫过期 + 注入发送端身份；`ChannelsView` 输入框 `onInput→notifyRealtimeTyping`，composer 顶部渲染带动画圆点的「X 正在输入…」（排除自己，`prefers-reduced-motion` 降级）。tsc/eslint/vitest 干净（typing store+sender 8 项单测）。至此 Phase 3 **前端全部完成**。

### Phase 4 — 实时送达 / 已读回执 🟠
- **范围**：把现有 read-receipt 事件日志接上 Phase 1 实时；送达/已读实时回传。
- **DoD**：已读状态实时同步多端。
- **进展**：
  - ✅ **4a 后端已落地**（本次）：`realtimeBus` 加 `read-receipt` 事件；线程「标记已读」处理器落库后扇出 `read-receipt`（threadId/channelId/userId/readAt），其他设备/成员实时收到已读态。测试含 create→建线程→标已读→断言 read-receipt 扇出。tsc/eslint 干净。
  - ✅ **4b 前端已落地**（本次）：`realtimeReadReceipts`（纯 `applyRealtimeReadReceiptEvent` 复用 `markChannelThreadRead` 把已读回执合并进 `channelThreads` + 幂等；`selectThreadReadByUserIds` 按已读时间排序，带单测）；`useRealtimeChannelMessages` 订阅 `read-receipt` 事件写 `setChannelThreads`；`ChannelThreadDrawer` meta 行渲染「N 人已读 · 名字」徽章（实时回执驱动，排除自己）。tsc/eslint/vitest 干净（5 项单测）。至此 Phase 4 **前端完成**。

### Phase 5 — 消息推送通知 🟠
- **范围**：@提及 / DM 触发 email（复用 Docmost 邮件驱动或 SignalHub 侧新增）+ Web Push；移动推送代理留接口。
- **DoD**：离线用户收到 @ / DM 通知。
- **进展**：
  - ✅ **决策 + 意图 + 回执层已在**（现状核查）：`signalHubNotificationDeliveryModel.ts` 按频道偏好（mute/digest/mentions/all）判定 immediate/digest/suppressed，幂等生成 intent + receipt（`buildSignalHubNotificationDeliveryBatch`），已接持久化（`appSignalHubNotificationDeliveryPersistence.ts`）。
  - ✅ **派发层（transport 抽象）已落地**（本次）：`signalHubNotificationDispatch.ts` —— 可注入的 `NotificationTransport` 接口 + `dispatchNotificationIntents`（只发 immediate、按序尝试多通道首个成功即止、全失败记 failed、按幂等键去重）。带 7 项单测。
  - ✅ **不伪造**：默认只提供诚实的 `log` transport —— 如实把通知写进日志通道并标注「未接入真实邮件/推送」，**绝不谎称已发邮件**。
  - ✅ **真实 email transport 已落地（可注入、可测，凭证到位即真发）**（本次）：`signalHubNotificationTransports.ts` —— `createEmailNotificationTransport`（把 intent 经 `buildNotificationEmail` 格式化成邮件，交给注入的 `sendEmail`；解析不到收件人邮箱明确记 failed，**不谎称已送达**）+ `resolveNotificationTransports`（有 email 配置则 email 优先、log 兜底；无则仅诚实 log）。17 项单测含**端到端 dispatch + email**（注入 mock sender 断言真把邮件交出去；无收件人时回退 log 并如实标注未真发）。生产注入一个包住真实 SMTP（或 Docmost 邮件驱动）的 `sendEmail` 适配器即从「仅日志」升级为「真发邮件」。
  - 🔎 **落地真发还缺两块输入（如实标注）**：① **SMTP 主机/凭证**（经环境变量注入 `sendEmail` 适配器）；② **收件人邮箱映射**（`resolveRecipient`：由 userId/成员 → 邮箱，当前 intent 不含收件人邮箱）。二者由部署方提供，本环境无法 provision 也无法诚实验证，故 email transport 只建到「注入即真发」为止，未 stub 假凭证。
  - ⬜ **Web Push / 移动推送**（需外部基建）：VAPID 密钥 + 前端 Service Worker + PushManager 订阅（headless 无法真验证）；移动推送需推送代理。同样各实现一个 `NotificationTransport` 注入即插。

### Phase 6 — 默认走后端 + 去伪造 peer + 单一真源 🔴 · 架构收敛①
- **范围**：backend 模式成为默认；移除伪造 peer 回复；localStorage 降为缓存而非真源。
- **DoD**：默认多用户真实；无伪造消息。
- **进展 / 现状核查（本次）**：
  - ✅ **「默认走后端」已由 resolver 满足并有测试**：`resolveCognitiveOsApiMode`（`backendApi.ts`）**只要配置了 `VITE_COGNITIVE_OS_API_BASE_URL` 就走 backend**，未配置才回落 local（已被 `backendApi.test.ts` 的「selects backend mode only when a backend base url is configured」用例锁定）。即部署方给了后端地址即自动多用户真实，无需再改代码。
  - 🔎 **「伪造 peer」定性修正**：`appChannelMessageSendActions.ts` 里 `createProject*BroadcastMessages`（共 10+ 个）**只在 local 组合路径触发**（backend 路径走 `commandApi` 提前返回，不生成），且所生成的跨频道同步消息**由当前用户 `humanActor` 署名**——是「PMO 公告向下游项目频道扇出」的**演示联动**，并非伪装「别人回复了你」的欺骗性 peer 回复。
  - ✅ **可开关的强制后端已落地**（本次）：`resolveCognitiveOsApiMode` 加 `requireBackend` 选项——为 true 且无 `backendBaseUrl` 时**快速失败抛错**（不静默降级单机 demo），默认 false 保持「有地址走后端、否则回落 local」不打断无后端演示；`appRuntime` 从 `VITE_COGNITIVE_OS_REQUIRE_BACKEND==='true'` 注入。单测覆盖三分支（有地址仍 backend / 强制+无地址报错 / 默认回落 local）。**部署方生产设该 env=true + 真实后端地址即杜绝降级**，开发/演示不设则照旧。
  - ⬜ **仍待（属部署/产品决策，慎动）**：「零模拟」纯真源需为 local 增加显式「演示模拟」开关并把扇出联动收敛到后端逻辑——影响 10+ 生成器与大量测试，须先定产品口径。经核查 local 联动为署名本人的演示联动、非欺骗性伪造，故不做破坏性 rip。

### Phase 7 — 企业身份接线 🔴
- **范围**：接 Docmost `ee/`（或自研）OIDC/SAML/LDAP + MFA；SignalHub 与 Docmost 统一会话。
- **DoD**：企业 SSO 登录 + MFA 生效。

### Phase 8 — 搜索第二引擎 + 消息全文索引 🟠
- **范围**：接 Typesense 或 ES；消息进索引；跨频道消息搜索。
- **DoD**：消息全文搜索可用。
- **进展**：
  - ✅ **消息全文索引已到位**（现状核查）：`buildSignalHubSearchIndex`（`signalHubSearch.ts`）已把**频道消息 + 线程回复**（回复即带 `threadId` 的 `channelMessages`，同源被索引）+ 附件 + 线程摘要纳入索引，`searchSignalHub` 支持 title/summary 加权评分与权限（可见频道）过滤，跨频道消息搜索可用。
  - ✅ **私信进索引**（本次）：`buildSignalHubSearchIndex` 增加 `snapshot.directMessages` 索引循环（`kind: message`、`sourceRef: direct-message:<id>`、标题带「私信」前缀、`searchableText` 含会话/作者/私信标记），沿用同频道可见性过滤**不越权**；单测断言可见频道 DM 可搜到、不可见频道 DM 被过滤。tsc/eslint/vitest 干净。
  - ⬜ **第二引擎（Typesense/ES）**（后续，需外部基建）：当前是**进程内倒排/加权**实现，规模化再接专用搜索引擎；in-process 版对当前数据量足够，且无需额外运维。

### Phase 9 — 双后端收敛 🔴 · 架构收敛②（长期）
- **范围**：统一鉴权 / 存储 / 可观测；减少 iframe+REST 缝合面。
- **性质**：跨 Docmost（NestJS）与 SignalHub（Node）两套后端的**多周期架构收敛**，牵动鉴权/存储/运维统一，属长期路线，非单次代码增量；需先定收敛目标态（谁并入谁 / 保留 iframe 边界与否）再拆阶段。

### Phase 10 — HA / 规模化压测 🟠
- **范围**：多实例 + Redis 扇出压测；HA 参考架构 + 基准数字。
- **进展**：
  - ✅ **Redis 版 realtimeBus 已落地（多实例横向扩展）**（本次）：`server/redisRealtimeBus.ts` —— `createRedisRealtimeBus`（实现 `RealtimeBus` 接口，Redis pub/sub 跨实例扇出：publish→`${prefix}:${workspaceId}` 频道；每实例订阅其「有本地订阅者」的 workspace 频道，收到即扇给本地；单一投递路径经 Redis 回环，跨实例语义一致）+ `resolveRealtimeBus` 工厂（注入 redis 客户端走 Redis，否则回落进程内）。Redis 客户端经接口注入（node-redis/ioredis 各写薄适配器），用**假 broker 模拟双实例**的 8 项单测：跨实例扇出 / workspace 频道隔离 / 本实例自投 / 首个订阅者订频道·末位退订 / 畸形消息 onError / 自定义前缀。`nodeServer` 加可选 `realtimeBus` 注入点（默认进程内，非破坏）。
  - ⬜ **真实压测（需外部基建）**：把注入的 Redis 客户端换成连真 Redis 的 node-redis（publish 连接 + 独立 subscribe 连接），起 ≥2 实例共享 Redis，跑并发 SSE + 消息压测采 P50/P99/丢帧率。见 `docs/im-deploy-verification-prompts.md` §3。本环境无多实例 + Redis + 压测环境，属部署/压测工程。

---

## 4. 状态

- [x] Phase 1 — 消息实时投递（SSE）  ← 1a 后端 + 1b 前端合并/全事件已落地（1c 收尾 + 真机双浏览器验证待 backend 部署）
- [x] Phase 2 — 私信 DM 落库  ← 2a 快照持久化 + 2b 实时定向中继已落地（收件人实时收、不外泄）；真·per-user-pair 会话模型待后续
- [x] Phase 3 — presence + typing  ← 3a 后端 + 3b 前端全部落地（在线圆点 + 「X 正在输入…」）
- [x] Phase 4 — 实时读回执  ← 4a 后端 + 4b 前端全部落地（线程「N 人已读」实时徽章）
- [~] Phase 5 — 消息推送通知  ← 决策/意图/回执 + 派发层 + **真实 email transport（注入即真发）**已落地；仅缺 SMTP 凭证 + 收件人邮箱映射两项外部输入；WebPush/移动推送待外部基建
- [~] Phase 6 — 默认后端 + 去伪造 peer  ← 「默认走后端」已达成 + **可开关的强制后端**（requireBackend/VITE_COGNITIVE_OS_REQUIRE_BACKEND，生产置 true 杜绝降级）已落地；「零模拟」纯真源属部署决策，慎动
- [ ] Phase 7 — 企业身份接线  ← 需接 OIDC/SAML/LDAP + MFA（外部基建）
- [~] Phase 8 — 第二搜索引擎 + 消息索引  ← 消息/线程/私信全文索引已到位（进程内加权，权限过滤）；专用引擎（Typesense/ES）待规模化
- [ ] Phase 9 — 双后端收敛  ← 长期架构收敛，需先定收敛目标态
- [~] Phase 10 — HA / 压测  ← **Redis 版 realtimeBus（跨实例扇出，8 项单测）+ nodeServer 注入点**已落地；真实压测需多实例 + Redis + 压测环境

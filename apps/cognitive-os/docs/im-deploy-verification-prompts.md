# IM 能力 · 部署后验证 Prompt 集

本 PR 的 IM 能力（实时消息/在线态/输入中/已读回执/私信实时/通知派发+邮件/消息搜索）
已在**代码层**完成并通过单测 + 进程内真机 SSE e2e（起真 Node 服务→SSE 订阅→POST→流实时收到）。

但有几项 DoD **必须在真实部署环境里验证**——需要跑起 Postgres/Redis/后端/前端并用两个浏览器，
或需要 SMTP 凭证 / 收件人邮箱映射。这些**本开发环境（headless、无外部凭证）摸不到**，
故把验证步骤写成可直接执行的 prompt，交给能访问真实环境的人/agent 逐条跑。

> 端口约定（可按部署改）：SignalHub 前端 vite 5173、SignalHub Node 后端 4180、
> Postgres 5433、Redis 6379。前端进 backend 模式需设 `VITE_COGNITIVE_OS_API_BASE_URL=http://<host>:4180`。

---

## 1. 实时投递双浏览器验证（Phase 1–4 + 2b 的 DoD）

**前置**：backend 模式部署（后端连真 Postgres/Redis），两个浏览器（或一个正常窗 + 一个隐身窗）
以两个不同成员身份登录同一 workspace、同一频道。

**Prompt（贴给有环境访问权的 agent）：**
```
起 SignalHub 后端（连 Postgres+Redis）与前端（VITE_COGNITIVE_OS_API_BASE_URL 指向后端）。
开两个浏览器 A、B，都进入同一 workspace 的同一频道（以不同成员身份）。逐项验证并各截一张图：

1. 实时消息：A 发一条消息 → 不刷新，B 的频道内 3 秒内出现该消息。B 编辑/删除/加表情 →
   A 侧同步更新。
2. 在线态 presence：A 打开频道 → B 的成员列表里 A 显示「在线」圆点；A 关闭标签 30s 后 →
   B 侧 A 变离线。
3. 正在输入 typing：A 在输入框打字（不发送）→ B 的输入框上方出现「A 正在输入…」；
   A 停敲约 6s → 指示器自动消失；A 不应看到自己「正在输入」。
4. 已读回执：A 在某线程回复 → B 打开该线程点「标记已读」→ A 侧该线程 meta 行出现
   「1 人已读 · B」徽章。
5. 私信实时 + 定向不外泄：A 给 B 发私信 → B 的对应会话 3 秒内出现该私信（显示 A 真实姓名）；
   同 workspace 的第三个成员 C 的 SSE 不应收到这条私信内容（可在 C 浏览器 DevTools
   Network 里查 realtime/stream 事件流确认无该 direct-message 帧）。
6. 断线重连：B 断网 10s 再恢复 → EventSource 自动重连，期间 A 发的消息在 B 重连后补上。

把 6 项的结果（通过/异常）+ 截图汇总回来。任何一项异常，附上后端日志与浏览器
Network 里 realtime/stream 的原始 SSE 帧。
```

**判定**：6 项全绿即 Phase 1–4 + 2b 的真机 DoD 达成。第 5 项的「C 收不到」是私信定向投递
（`targetUserIds` 白名单 + SSE viewer 过滤）的关键隐私断言，务必确认。

---

## 2. Phase 5 真实邮件外发验证（需 SMTP 凭证 + 收件人邮箱映射）

**前置**：拿到 SMTP 主机/凭证（或复用 Docmost 邮件驱动），并能把 userId → 邮箱映射注入
`resolveRecipient`。代码里 `createEmailNotificationTransport` + `resolveNotificationTransports`
已就绪，缺的就是这两项注入。

**Prompt（贴给有 SMTP 凭证的 agent）：**
```
在 SignalHub 侧注入真实 email transport：
- 实现一个 sendEmail 适配器包住真实 SMTP 客户端（用环境变量里的 SMTP host/port/user/pass），
  返回 { delivered, detail } 反映 SMTP 结果（不要谎称成功）。
- 实现 resolveRecipient(intent)：从 intent.inboxItemId/sourceRefs 反查目标用户，再查
  用户目录得到邮箱；查不到返回 undefined。
- 用 resolveNotificationTransports({ email: { from, resolveRecipient, sendEmail } }) 组装
  transports，接到通知派发流程里对 immediate intent 调 dispatchNotificationIntents。

然后端到端验证：
1. 让用户 U 的频道偏好为 immediate（非 mute/digest）。
2. 另一成员在该频道 @提及 U（U 处于离线/未读）。
3. 确认 U 的邮箱真实收到一封主题为「[SignalHub] …」的通知邮件，正文含标题/类型/来源。
4. 重复触发同一提及（同 idempotencyKey）→ 确认不重复发第二封（幂等）。
5. 故意把 resolveRecipient 对某用户返回 undefined → 确认该条记 failed 且日志明确
   「无收件人邮箱」，绝不显示「已送达」。

把 SMTP 投递回执（如 250 OK）、收件箱截图、幂等验证结果汇总回来。
```

**判定**：真实收到邮件 + 幂等不重发 + 无收件人时诚实记 failed，三者齐即 Phase 5 email 真发达成。
Web Push（VAPID + Service Worker + PushManager）与移动推送同理各实现一个 `NotificationTransport`
注入，但需浏览器推送服务/移动推送代理，另行验证。

---

## 3. Phase 10 多实例 + Redis 扇出压测（需多实例环境）

**前置**：把 `realtimeBus`（当前进程内实现）换成 Redis pub/sub 版（接口不变），起 ≥2 个后端实例
共享 Redis，前端连负载均衡入口。

**Prompt：**
```
将 realtimeBus 换成 Redis pub/sub 实现（保持 RealtimeBus 接口），presenceRegistry 换成
Redis 版。起 2+ 后端实例 + 共享 Redis。验证：
1. 浏览器 A 连实例1、浏览器 B 连实例2，A 发消息 → B 实时收到（跨实例扇出通）。
2. 压测：N 个并发 SSE 连接 + M msg/s，采集 P50/P99 端到端延迟、丢帧率、实例 CPU/内存。
把跨实例扇出结论 + 压测基准数字汇总回来。
```

---

## 备注

- Phase 6「生产强制后端」是部署口径决策（无 `VITE_COGNITIVE_OS_API_BASE_URL` 即报错而非回落
  local demo），拍板后再切；`resolveCognitiveOsApiMode` 已「有地址即走后端」，改动点小但会打断
  无后端演示。
- Phase 7 企业身份 SSO（OIDC/SAML + MFA）需真实 IdP 配置，按真实发行方/client 建接线，勿空建。

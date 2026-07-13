import type { SignalHubNotificationDeliveryIntent } from './types';

// SignalHub · Phase 5 消息推送通知 —— 派发层（transport 抽象）。
//
// 现状：通知的「决策 + 意图 + 回执」层已在 signalHubNotificationDeliveryModel.ts 完成
// （按频道偏好判定 immediate/digest/suppressed，幂等 intent/receipt）。缺的是把一条
// immediate intent 真正「送出去」的 transport。这里补上**可注入的派发层**：
//   - 纯逻辑：按序尝试多个 transport，首个成功即止；全失败记 failed；按幂等键去重。
//   - transport 是接口：真实 email(SMTP) / Web Push(VAPID) 各实现一个即可插入，
//     无需改派发逻辑。移动推送同理留接口。
//
// 不伪造：默认只提供 `log` transport —— 它**如实**把通知写进日志通道并标注
// 「未接入真实邮件/推送」，绝不谎称已发邮件。真实外发需接 SMTP/VAPID 凭证后
// 注入对应 transport。

export type NotificationTransportChannel = 'email' | 'webpush' | 'log';

export interface NotificationTransportResult {
  delivered: boolean;
  detail?: string;
}

export interface NotificationTransport {
  channel: NotificationTransportChannel;
  send: (intent: SignalHubNotificationDeliveryIntent) => NotificationTransportResult;
}

export interface NotificationDeliveryAttempt {
  id: string;
  attemptedAt: string;
  channel: NotificationTransportChannel;
  detail?: string;
  idempotencyKey: string;
  inboxItemId: string;
  intentId: string;
  status: 'delivered' | 'failed';
}

/**
 * 诚实的日志 transport：把通知写进日志通道并如实标注「未接入真实邮件/推送」。
 * 用于未配置真实外发通道时——让派发链路端到端可跑、可观测，但不谎称已发邮件。
 */
export function createLogNotificationTransport(
  log: (message: string) => void = () => {},
): NotificationTransport {
  return {
    channel: 'log',
    send: (intent) => {
      log(`[notification:${intent.deliveryMode}] ${intent.title} (${intent.idempotencyKey})`);
      return { delivered: true, detail: '已写入日志通道（未接入真实邮件/推送）' };
    },
  };
}

export interface DispatchNotificationIntentsInput {
  /** 既有派发记录，用于幂等去重（已 delivered 的幂等键不再重发）。 */
  existingAttempts?: NotificationDeliveryAttempt[];
  intents: SignalHubNotificationDeliveryIntent[];
  now: string;
  /** 按优先级排列的 transport 列表；首个 delivered 即止。空列表 → 记 failed。 */
  transports: NotificationTransport[];
}

export interface DispatchNotificationIntentsResult {
  attempts: NotificationDeliveryAttempt[];
  skippedCount: number;
}

/**
 * 派发即时通知：只处理 deliveryMode==='immediate'（digest 走批量摘要，不在此实时发）。
 * 按幂等键跳过已送达；对每条 intent 依次尝试 transport，首个成功记 delivered，
 * 否则记 failed。纯函数，便于测试与注入不同 transport。
 */
export function dispatchNotificationIntents({
  existingAttempts = [],
  intents,
  now,
  transports,
}: DispatchNotificationIntentsInput): DispatchNotificationIntentsResult {
  const deliveredKeys = new Set(
    existingAttempts.filter((attempt) => attempt.status === 'delivered').map((attempt) => attempt.idempotencyKey),
  );
  const attempts: NotificationDeliveryAttempt[] = [];
  let skippedCount = 0;

  for (const intent of intents) {
    if (intent.deliveryMode !== 'immediate') {
      continue;
    }
    if (deliveredKeys.has(intent.idempotencyKey)) {
      skippedCount += 1;
      continue;
    }

    let delivered = false;
    let usedChannel: NotificationTransportChannel = transports[0]?.channel ?? 'log';
    let detail: string | undefined = transports.length === 0 ? '无可用发送通道' : undefined;
    for (const transport of transports) {
      const result = transport.send(intent);
      usedChannel = transport.channel;
      detail = result.detail;
      if (result.delivered) {
        delivered = true;
        break;
      }
    }

    attempts.push({
      id: `notification-delivery-attempt-${intent.inboxItemId}`,
      attemptedAt: now,
      channel: usedChannel,
      detail,
      idempotencyKey: intent.idempotencyKey,
      inboxItemId: intent.inboxItemId,
      intentId: intent.id,
      status: delivered ? 'delivered' : 'failed',
    });
    if (delivered) {
      deliveredKeys.add(intent.idempotencyKey);
    }
  }

  return { attempts, skippedCount };
}

import type { SignalHubNotificationDeliveryIntent } from './types';
import {
  createLogNotificationTransport,
  type NotificationTransport,
  type NotificationTransportResult,
} from './signalHubNotificationDispatch';

// SignalHub · Phase 5 消息推送通知 —— 真实 email transport（可注入、可测）。
//
// 承接 signalHubNotificationDispatch 的 transport 抽象：这里给出一个**真实 email 通道**
// 实现。它把 intent 格式化成邮件，交给注入的 `sendEmail`：
//   - 测试注入一个 mock sendEmail，断言格式与投递语义；
//   - 生产注入一个包住真实 SMTP 客户端（或 Docmost 邮件驱动）的适配器，SMTP 主机/凭证
//     由部署方经环境变量提供 —— 配置到位即真发，无需改派发逻辑。
// 诚实：`delivered/detail` 如实反映 sendEmail 的结果；缺收件人邮箱映射时明确记 failed，
// 绝不谎称已送达。

export interface NotificationEmailMessage {
  from: string;
  subject: string;
  text: string;
  to: string;
}

/** 真实 SMTP/邮件驱动的注入点：返回该封邮件是否被邮件子系统接受。 */
export type NotificationEmailSender = (message: NotificationEmailMessage) => NotificationTransportResult;

export interface NotificationEmailContent {
  subject: string;
  text: string;
}

/** 把一条通知意图格式化成邮件正文（确定性、可测）。 */
export function buildNotificationEmail(
  intent: SignalHubNotificationDeliveryIntent,
  appName = 'SignalHub',
): NotificationEmailContent {
  const sources = intent.sourceRefs.length > 0 ? intent.sourceRefs.join(', ') : '（无）';
  return {
    subject: `[${appName}] ${intent.title}`,
    text: [
      intent.title,
      '',
      `通知类型：${intent.deliveryMode}`,
      `来源：${sources}`,
      '',
      `— ${appName}`,
    ].join('\n'),
  };
}

export interface EmailNotificationTransportConfig {
  appName?: string;
  from: string;
  /** 由 intent 解析收件人邮箱（需身份/邮箱映射；解析不到则该条记 failed，不谎称已送达）。 */
  resolveRecipient: (intent: SignalHubNotificationDeliveryIntent) => string | undefined;
  sendEmail: NotificationEmailSender;
}

/** 构造真实 email transport；插入 dispatchNotificationIntents 的 transports 列表即可生效。 */
export function createEmailNotificationTransport(
  config: EmailNotificationTransportConfig,
): NotificationTransport {
  return {
    channel: 'email',
    send: (intent) => {
      const to = config.resolveRecipient(intent);
      if (!to) {
        return { delivered: false, detail: '无收件人邮箱（未配置收件人映射）' };
      }
      const email = buildNotificationEmail(intent, config.appName);
      return config.sendEmail({ from: config.from, to, subject: email.subject, text: email.text });
    },
  };
}

export interface ResolveNotificationTransportsInput {
  /** email 通道配置；提供即把 email 排在首位（真发），否则不启用 email。 */
  email?: EmailNotificationTransportConfig;
  /** 是否附加诚实的 log 兜底通道（默认 true）。 */
  includeLogFallback?: boolean;
  log?: (message: string) => void;
}

/**
 * 按可用配置组装 transport 列表：有 email 配置则 email 优先，log 兜底（如实标注未真发）。
 * 部署方注入 email 配置（SMTP 到位）即从「仅日志」升级为「真发邮件 + 日志兜底」。
 */
export function resolveNotificationTransports(
  input: ResolveNotificationTransportsInput = {},
): NotificationTransport[] {
  const transports: NotificationTransport[] = [];
  if (input.email) {
    transports.push(createEmailNotificationTransport(input.email));
  }
  if (input.includeLogFallback !== false) {
    transports.push(createLogNotificationTransport(input.log));
  }
  return transports;
}

import { describe, expect, it, vi } from 'vitest';

import {
  buildNotificationEmail,
  createEmailNotificationTransport,
  resolveNotificationTransports,
  type NotificationEmailMessage,
} from './signalHubNotificationTransports';
import { dispatchNotificationIntents } from './signalHubNotificationDispatch';
import type { SignalHubNotificationDeliveryIntent } from './types';

function makeIntent(
  overrides: Partial<SignalHubNotificationDeliveryIntent> = {},
): SignalHubNotificationDeliveryIntent {
  return {
    id: 'intent-1',
    createdAt: '2026-07-13T00:00:00.000Z',
    deliveryItemId: 'item-1',
    deliveryMode: 'immediate',
    idempotencyKey: 'key-1',
    inboxItemId: 'inbox-1',
    sourceRefs: ['channel:channel-sales', 'message:m-1'],
    status: 'queued',
    title: '你在 #销售 被 @提及',
    ...overrides,
  };
}

describe('buildNotificationEmail', () => {
  it('确定性格式化主题与正文，含标题/类型/来源', () => {
    const email = buildNotificationEmail(makeIntent(), 'SignalHub');
    expect(email.subject).toBe('[SignalHub] 你在 #销售 被 @提及');
    expect(email.text).toContain('通知类型：immediate');
    expect(email.text).toContain('来源：channel:channel-sales, message:m-1');
  });

  it('无来源时占位', () => {
    expect(buildNotificationEmail(makeIntent({ sourceRefs: [] })).text).toContain('来源：（无）');
  });
});

describe('createEmailNotificationTransport', () => {
  it('解析到收件人 → 调 sendEmail 并透传结果', () => {
    const sent: NotificationEmailMessage[] = [];
    const transport = createEmailNotificationTransport({
      from: 'noreply@signalhub.test',
      resolveRecipient: () => 'sales@corp.test',
      sendEmail: (message) => {
        sent.push(message);
        return { delivered: true, detail: 'SMTP 250 OK' };
      },
    });
    const result = transport.send(makeIntent());
    expect(transport.channel).toBe('email');
    expect(result).toEqual({ delivered: true, detail: 'SMTP 250 OK' });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ from: 'noreply@signalhub.test', to: 'sales@corp.test' });
    expect(sent[0].subject).toContain('你在 #销售 被 @提及');
  });

  it('解析不到收件人邮箱 → 记 failed，不调 sendEmail（不谎称已送达）', () => {
    const sendEmail = vi.fn(() => ({ delivered: true }));
    const transport = createEmailNotificationTransport({
      from: 'noreply@signalhub.test',
      resolveRecipient: () => undefined,
      sendEmail,
    });
    const result = transport.send(makeIntent());
    expect(result.delivered).toBe(false);
    expect(result.detail).toContain('无收件人邮箱');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('sendEmail 失败透传 failed', () => {
    const transport = createEmailNotificationTransport({
      from: 'f',
      resolveRecipient: () => 'x@y.test',
      sendEmail: () => ({ delivered: false, detail: 'SMTP 550 拒收' }),
    });
    expect(transport.send(makeIntent())).toEqual({ delivered: false, detail: 'SMTP 550 拒收' });
  });
});

describe('resolveNotificationTransports', () => {
  it('无 email 配置 → 仅诚实 log 兜底', () => {
    const transports = resolveNotificationTransports();
    expect(transports.map((t) => t.channel)).toEqual(['log']);
  });

  it('有 email 配置 → email 优先 + log 兜底', () => {
    const transports = resolveNotificationTransports({
      email: { from: 'f', resolveRecipient: () => 'x@y.test', sendEmail: () => ({ delivered: true }) },
    });
    expect(transports.map((t) => t.channel)).toEqual(['email', 'log']);
  });

  it('可关闭 log 兜底', () => {
    const transports = resolveNotificationTransports({
      email: { from: 'f', resolveRecipient: () => 'x@y.test', sendEmail: () => ({ delivered: true }) },
      includeLogFallback: false,
    });
    expect(transports.map((t) => t.channel)).toEqual(['email']);
  });
});

describe('端到端：dispatch + email transport', () => {
  it('immediate 意图经 email transport 真发（注入 mock sender）', () => {
    const sent: NotificationEmailMessage[] = [];
    const transports = resolveNotificationTransports({
      email: {
        from: 'noreply@signalhub.test',
        resolveRecipient: () => 'sales@corp.test',
        sendEmail: (message) => {
          sent.push(message);
          return { delivered: true, detail: 'SMTP 250 OK' };
        },
      },
    });
    const { attempts } = dispatchNotificationIntents({
      intents: [makeIntent()],
      now: '2026-07-13T01:00:00.000Z',
      transports,
    });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ channel: 'email', status: 'delivered' });
    expect(sent).toHaveLength(1); // 真的把邮件交给了（mock）发送器
  });

  it('email 无收件人时回退到 log 兜底（如实记录未真发邮件）', () => {
    const transports = resolveNotificationTransports({
      email: { from: 'f', resolveRecipient: () => undefined, sendEmail: () => ({ delivered: true }) },
    });
    const { attempts } = dispatchNotificationIntents({
      intents: [makeIntent()],
      now: 'n',
      transports,
    });
    // email 失败 → log 兜底成功；最终 channel=log，如实标注未接入真实外发。
    expect(attempts[0]).toMatchObject({ channel: 'log', status: 'delivered' });
    expect(attempts[0].detail).toContain('未接入真实邮件/推送');
  });
});

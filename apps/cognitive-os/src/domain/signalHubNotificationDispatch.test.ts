import { describe, expect, it, vi } from 'vitest';

import {
  createLogNotificationTransport,
  dispatchNotificationIntents,
  type NotificationDeliveryAttempt,
  type NotificationTransport,
} from './signalHubNotificationDispatch';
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
    sourceRefs: [],
    status: 'queued',
    title: '你被 @提及',
    ...overrides,
  };
}

const failingTransport = (channel: NotificationTransport['channel'], detail: string): NotificationTransport => ({
  channel,
  send: () => ({ delivered: false, detail }),
});

const okTransport = (channel: NotificationTransport['channel']): NotificationTransport => ({
  channel,
  send: () => ({ delivered: true, detail: `${channel} 已送达` }),
});

describe('createLogNotificationTransport', () => {
  it('如实写日志并标注未接入真实外发', () => {
    const log = vi.fn();
    const transport = createLogNotificationTransport(log);
    const result = transport.send(makeIntent());
    expect(transport.channel).toBe('log');
    expect(result.delivered).toBe(true);
    expect(result.detail).toContain('未接入真实邮件/推送');
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('dispatchNotificationIntents', () => {
  it('immediate 意图经首个成功 transport 送达', () => {
    const { attempts, skippedCount } = dispatchNotificationIntents({
      intents: [makeIntent()],
      now: '2026-07-13T01:00:00.000Z',
      transports: [okTransport('email')],
    });
    expect(skippedCount).toBe(0);
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ channel: 'email', status: 'delivered', intentId: 'intent-1' });
  });

  it('前一个 transport 失败则回退到下一个', () => {
    const { attempts } = dispatchNotificationIntents({
      intents: [makeIntent()],
      now: 'n',
      transports: [failingTransport('email', 'SMTP 未配置'), okTransport('webpush')],
    });
    expect(attempts[0]).toMatchObject({ channel: 'webpush', status: 'delivered' });
  });

  it('全部 transport 失败记 failed', () => {
    const { attempts } = dispatchNotificationIntents({
      intents: [makeIntent()],
      now: 'n',
      transports: [failingTransport('email', 'SMTP 未配置'), failingTransport('webpush', 'VAPID 未配置')],
    });
    expect(attempts[0]).toMatchObject({ channel: 'webpush', status: 'failed', detail: 'VAPID 未配置' });
  });

  it('无 transport 时记 failed + 说明', () => {
    const { attempts } = dispatchNotificationIntents({ intents: [makeIntent()], now: 'n', transports: [] });
    expect(attempts[0]).toMatchObject({ status: 'failed', detail: '无可用发送通道' });
  });

  it('跳过 digest/suppressed，只发 immediate', () => {
    const { attempts } = dispatchNotificationIntents({
      intents: [
        makeIntent({ id: 'i-digest', idempotencyKey: 'k-digest', deliveryMode: 'digest' }),
        makeIntent({ id: 'i-immediate', idempotencyKey: 'k-immediate', deliveryMode: 'immediate' }),
      ],
      now: 'n',
      transports: [okTransport('log')],
    });
    expect(attempts).toHaveLength(1);
    expect(attempts[0].intentId).toBe('i-immediate');
  });

  it('按幂等键跳过已送达（重放不重发）', () => {
    const existingAttempts: NotificationDeliveryAttempt[] = [
      {
        id: 'a-1',
        attemptedAt: 'earlier',
        channel: 'email',
        idempotencyKey: 'key-1',
        inboxItemId: 'inbox-1',
        intentId: 'intent-1',
        status: 'delivered',
      },
    ];
    const send = vi.fn(() => ({ delivered: true }));
    const { attempts, skippedCount } = dispatchNotificationIntents({
      existingAttempts,
      intents: [makeIntent()],
      now: 'n',
      transports: [{ channel: 'email', send }],
    });
    expect(skippedCount).toBe(1);
    expect(attempts).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });
});

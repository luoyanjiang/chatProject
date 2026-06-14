/**
 * @vitest-environment jsdom
 */
import { createElement, useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  CognitiveOsBackendResourceMutationBatchRequest,
  CognitiveOsBackendResourceMutationBatchResult,
} from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
  BackendResourceMutationBatchReceipt,
} from '../domain/backendResourceMutations';
import type {
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from '../domain/types';
import {
  persistSignalHubNotificationDeliverySummary,
  useSignalHubNotificationDeliveryPersistence,
} from './appSignalHubNotificationDeliveryPersistence';

const createBatchApi = () => {
  const batchRequests: CognitiveOsBackendResourceMutationBatchRequest[] = [];
  const api: BackendResourceMutationApi = {
    deleteResource: vi.fn(async () => undefined),
    patchResource: vi.fn(async (_tableName, resourceId, patch) => ({ id: resourceId, ...patch })),
    upsertResource: vi.fn(async (_tableName, row) => row),
    runResourceMutationBatch: vi.fn(
      async (
        request: CognitiveOsBackendResourceMutationBatchRequest,
      ): Promise<CognitiveOsBackendResourceMutationBatchResult> => {
        batchRequests.push(request);

        return {
          id: request.id,
          idempotencyKey: request.idempotencyKey,
          operation: request.operation,
          status: 'succeeded',
          startedAt: request.startedAt ?? '2026-06-14T15:10:00.000Z',
          completedAt: request.startedAt ?? '2026-06-14T15:10:00.000Z',
          succeededCount: request.steps.length,
          failedCount: 0,
          skippedCount: 0,
          steps: request.steps.map((step) => ({
            id: step.id,
            operation: step.operation,
            resourceId: step.resourceId,
            tableName: step.tableName,
            status: 'succeeded',
            completedAt: request.startedAt ?? '2026-06-14T15:10:00.000Z',
          })),
        };
      },
    ),
  };

  return { api, batchRequests };
};

afterEach(() => {
  cleanup();
});

describe('persistSignalHubNotificationDeliverySummary', () => {
  it('persists new notification delivery intents and receipts through the backend mutation API', async () => {
    const { api, batchRequests } = createBatchApi();
    let intents: SignalHubNotificationDeliveryIntent[] = [];
    let receipts: SignalHubNotificationDeliveryReceipt[] = [];
    let mutationReceipts: BackendResourceMutationBatchReceipt[] = [];

    await persistSignalHubNotificationDeliverySummary({
      existingReceipts: [],
      isBackendMode: true,
      now: '2026-06-14T15:10:00.000Z',
      notificationDeliverySummary: {
        digestCount: 1,
        immediateCount: 0,
        items: [
          {
            id: 'notification-delivery-inbox-thread-support',
            channelId: 'channel-support',
            createdAt: '2026-06-14T15:03:00.000Z',
            deliveryMode: 'digest',
            inboxItemId: 'inbox-thread-support',
            priority: 'P1',
            sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
            status: 'scheduled',
            title: 'Thread has a new reply',
          },
        ],
        suppressedCount: 0,
        totalCount: 1,
      },
      resourceApi: api,
      setBackendResourceMutationReceipts: (updater) => {
        mutationReceipts = typeof updater === 'function' ? updater(mutationReceipts) : updater;
      },
      setNotificationDeliveryIntents: (updater) => {
        intents = typeof updater === 'function' ? updater(intents) : updater;
      },
      setNotificationDeliveryReceipts: (updater) => {
        receipts = typeof updater === 'function' ? updater(receipts) : updater;
      },
    });

    expect(batchRequests).toEqual([
      expect.objectContaining({
        id: 'resource-batch-notification-delivery-notification-delivery-intent-inbox-thread-support',
        steps: [
          expect.objectContaining({
            tableName: 'notification_delivery_intents',
            resourceId: 'notification-delivery-intent-inbox-thread-support',
          }),
          expect.objectContaining({
            tableName: 'notification_delivery_receipts',
            resourceId: 'notification-delivery-receipt-inbox-thread-support',
          }),
        ],
      }),
    ]);
    expect(intents).toEqual([
      expect.objectContaining({
        id: 'notification-delivery-intent-inbox-thread-support',
        status: 'scheduled',
      }),
    ]);
    expect(receipts).toEqual([
      expect.objectContaining({
        id: 'notification-delivery-receipt-inbox-thread-support',
        status: 'scheduled',
      }),
    ]);
    expect(mutationReceipts).toEqual([
      expect.objectContaining({
        id: 'resource-batch-notification-delivery-notification-delivery-intent-inbox-thread-support',
        status: 'succeeded',
      }),
    ]);
  });

  it('skips backend mutation when existing receipts already cover the delivery item', async () => {
    const existingReceipt: SignalHubNotificationDeliveryReceipt = {
      id: 'notification-delivery-receipt-inbox-thread-support',
      channelId: 'channel-support',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest',
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      recordedAt: '2026-06-14T15:05:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled',
    };
    const { api, batchRequests } = createBatchApi();

    await persistSignalHubNotificationDeliverySummary({
      existingReceipts: [existingReceipt],
      isBackendMode: true,
      now: '2026-06-14T15:10:00.000Z',
      notificationDeliverySummary: {
        digestCount: 1,
        immediateCount: 0,
        items: [
          {
            id: 'notification-delivery-inbox-thread-support',
            channelId: 'channel-support',
            createdAt: '2026-06-14T15:03:00.000Z',
            deliveryMode: 'digest',
            inboxItemId: 'inbox-thread-support',
            priority: 'P1',
            sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
            status: 'scheduled',
            title: 'Thread has a new reply',
          },
        ],
        suppressedCount: 0,
        totalCount: 1,
      },
      resourceApi: api,
      setBackendResourceMutationReceipts: vi.fn(),
      setNotificationDeliveryIntents: vi.fn(),
      setNotificationDeliveryReceipts: vi.fn(),
    });

    expect(batchRequests).toEqual([]);
  });

  it('runs the persistence hook once for a new notification delivery summary', async () => {
    const { api, batchRequests } = createBatchApi();

    function Harness() {
      const [intents, setIntents] = useState<SignalHubNotificationDeliveryIntent[]>([]);
      const [receipts, setReceipts] = useState<SignalHubNotificationDeliveryReceipt[]>([]);
      const [mutationReceipts, setMutationReceipts] = useState<BackendResourceMutationBatchReceipt[]>([]);

      useSignalHubNotificationDeliveryPersistence({
        existingReceipts: receipts,
        isBackendMode: true,
        notificationDeliverySummary: {
          digestCount: 0,
          immediateCount: 1,
          items: [
            {
              id: 'notification-delivery-inbox-mention-growth',
              channelId: 'channel-growth',
              createdAt: '2026-06-14T15:08:00.000Z',
              deliveryMode: 'immediate',
              inboxItemId: 'inbox-mention-growth',
              priority: 'P0',
              sourceRefs: ['channel:channel-growth', 'message:message-growth-1'],
              status: 'queued',
              title: 'Growth channel needs an answer',
            },
          ],
          latestImmediateAt: '2026-06-14T15:08:00.000Z',
          suppressedCount: 0,
          totalCount: 1,
        },
        resourceApi: api,
        setBackendResourceMutationReceipts: setMutationReceipts,
        setNotificationDeliveryIntents: setIntents,
        setNotificationDeliveryReceipts: setReceipts,
      });

      return createElement(
        'output',
        { 'data-testid': 'notification-delivery-counts' },
        `${intents.length}:${receipts.length}:${mutationReceipts.length}`,
      );
    }

    render(createElement(Harness));

    await waitFor(() => {
      expect(screen.getByTestId('notification-delivery-counts').textContent).toBe('1:1:1');
    });

    expect(batchRequests).toHaveLength(1);
    expect(batchRequests[0]).toEqual(expect.objectContaining({
      id: 'resource-batch-notification-delivery-notification-delivery-intent-inbox-mention-growth',
    }));
  });
});

import { useEffect, useRef } from 'react';
import {
  buildSignalHubNotificationDeliveryBatch,
  type SignalHubNotificationDeliverySummary,
} from '../components/signalHubNotificationDeliveryModel';
import type {
  BackendResourceMutationApi,
  BackendResourceMutationBatchReceipt,
} from '../domain/backendResourceMutations';
import {
  persistSignalHubNotificationDeliveryBatchResources,
} from '../domain/backendResourceMutations';
import type {
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

const upsertById = <Row extends { id: string }>(current: Row[], nextRows: Row[]) => [
  ...nextRows,
  ...current.filter((row) => !nextRows.some((nextRow) => nextRow.id === row.id)),
];

const deliverySummarySignature = (summary: SignalHubNotificationDeliverySummary) =>
  summary.items
    .map((item) => `${item.deliveryMode}:${item.inboxItemId}:${item.status}`)
    .sort()
    .join('|');

const receiptSignature = (receipts: SignalHubNotificationDeliveryReceipt[]) =>
  receipts
    .map((receipt) => receipt.idempotencyKey)
    .sort()
    .join('|');

export interface PersistSignalHubNotificationDeliverySummaryOptions {
  existingReceipts: SignalHubNotificationDeliveryReceipt[];
  isBackendMode: boolean;
  now: string;
  notificationDeliverySummary: SignalHubNotificationDeliverySummary;
  resourceApi?: BackendResourceMutationApi;
  setBackendResourceMutationReceipts: StateSetter<BackendResourceMutationBatchReceipt[]>;
  setNotificationDeliveryIntents: StateSetter<SignalHubNotificationDeliveryIntent[]>;
  setNotificationDeliveryReceipts: StateSetter<SignalHubNotificationDeliveryReceipt[]>;
}

export async function persistSignalHubNotificationDeliverySummary({
  existingReceipts,
  isBackendMode,
  now,
  notificationDeliverySummary,
  resourceApi,
  setBackendResourceMutationReceipts,
  setNotificationDeliveryIntents,
  setNotificationDeliveryReceipts,
}: PersistSignalHubNotificationDeliverySummaryOptions) {
  if (!isBackendMode || !resourceApi || notificationDeliverySummary.totalCount === 0) {
    return;
  }

  const batch = buildSignalHubNotificationDeliveryBatch({
    existingReceipts,
    items: notificationDeliverySummary.items,
    now,
  });

  if (batch.intents.length === 0 && batch.receipts.length === 0) {
    return;
  }

  const mutationReceipt = await persistSignalHubNotificationDeliveryBatchResources(
    resourceApi,
    {
      intents: batch.intents,
      receipts: batch.receipts,
    },
    { startedAt: now },
  );

  setNotificationDeliveryIntents((current) => upsertById(current, batch.intents));
  setNotificationDeliveryReceipts((current) => upsertById(current, batch.receipts));
  setBackendResourceMutationReceipts((current) => upsertById(current, [mutationReceipt]).slice(0, 30));
}

export function useSignalHubNotificationDeliveryPersistence({
  existingReceipts,
  isBackendMode,
  notificationDeliverySummary,
  resourceApi,
  setBackendResourceMutationReceipts,
  setNotificationDeliveryIntents,
  setNotificationDeliveryReceipts,
}: Omit<PersistSignalHubNotificationDeliverySummaryOptions, 'now'>) {
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const summarySignature = deliverySummarySignature(notificationDeliverySummary);
  const existingReceiptSignature = receiptSignature(existingReceipts);
  const persistenceKey = `${summarySignature}::${existingReceiptSignature}`;

  useEffect(() => {
    if (!isBackendMode || !resourceApi || !summarySignature || inFlightKeysRef.current.has(persistenceKey)) {
      return;
    }

    inFlightKeysRef.current.add(persistenceKey);
    void persistSignalHubNotificationDeliverySummary({
      existingReceipts,
      isBackendMode,
      now: new Date().toISOString(),
      notificationDeliverySummary,
      resourceApi,
      setBackendResourceMutationReceipts,
      setNotificationDeliveryIntents,
      setNotificationDeliveryReceipts,
    })
      .catch(() => undefined)
      .finally(() => {
        inFlightKeysRef.current.delete(persistenceKey);
      });
  }, [
    existingReceiptSignature,
    existingReceipts,
    isBackendMode,
    notificationDeliverySummary,
    resourceApi,
    setBackendResourceMutationReceipts,
    setNotificationDeliveryIntents,
    setNotificationDeliveryReceipts,
    persistenceKey,
    summarySignature,
  ]);
}

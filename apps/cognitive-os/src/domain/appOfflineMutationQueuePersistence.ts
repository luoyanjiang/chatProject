import type { CognitiveOsBackendResourceMutationBatchRequest } from './backendApi';
import type { SnapshotStorage } from './mockApi';

/**
 * 离线待同步队列的 localStorage 持久化（Task P5-2）。
 *
 * 队列元素是「可序列化 batch 请求 + 纯数据 RunOptions」，因此可跨页面刷新
 * 往返 localStorage；恢复联网后按序重放（后写胜出）。key 带 workspaceId 隔离，
 * 沿用 workspacePersistence 的 `cognitive-os:*:v*` 命名惯例。
 */
const OFFLINE_MUTATION_QUEUE_STORAGE_KEY_PREFIX = 'cognitive-os:offline-mutation-queue:v1';

export const buildOfflineMutationQueueStorageKey = (workspaceId: string) =>
  `${OFFLINE_MUTATION_QUEUE_STORAGE_KEY_PREFIX}:${workspaceId}`;

/** 队列元素：可序列化的 batch 请求（steps 去掉不可序列化的 run）+ 纯数据 RunOptions。 */
export interface SerializableOfflineMutation {
  options: {
    operation: string;
    resourceId?: string;
    resourceTable: string;
  };
  request: CognitiveOsBackendResourceMutationBatchRequest;
}

const isSerializableBatchRequest = (
  value: unknown,
): value is CognitiveOsBackendResourceMutationBatchRequest => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.idempotencyKey === 'string' &&
    typeof record.operation === 'string' &&
    Array.isArray(record.steps)
  );
};

const isSerializableOfflineMutation = (value: unknown): value is SerializableOfflineMutation => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  const options = record.options;
  if (!options || typeof options !== 'object') {
    return false;
  }

  const optionsRecord = options as Record<string, unknown>;
  return (
    typeof optionsRecord.operation === 'string' &&
    typeof optionsRecord.resourceTable === 'string' &&
    isSerializableBatchRequest(record.request)
  );
};

export const serializeOfflineMutationQueue = (queue: SerializableOfflineMutation[]): string =>
  JSON.stringify(queue);

/** 反序列化并逐条校验；损坏/格式异常一律降级为空队列（本地快照仍是零丢失真相）。 */
export const parseOfflineMutationQueue = (raw: string | undefined): SerializableOfflineMutation[] => {
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isSerializableOfflineMutation);
  } catch {
    return [];
  }
};

export const readOfflineMutationQueue = (storage: SnapshotStorage): SerializableOfflineMutation[] => {
  try {
    return parseOfflineMutationQueue(storage.read());
  } catch {
    return [];
  }
};

export const writeOfflineMutationQueue = (
  storage: SnapshotStorage,
  queue: SerializableOfflineMutation[],
): void => {
  try {
    if (queue.length === 0) {
      storage.clear();
      return;
    }

    storage.write(serializeOfflineMutationQueue(queue));
  } catch {
    // 持久化尽力而为：写失败不阻断内存队列与本地快照镜像。
  }
};

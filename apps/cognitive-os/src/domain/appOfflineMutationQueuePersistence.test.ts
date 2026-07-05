import { describe, expect, it } from 'vitest';
import { createMemorySnapshotStorage } from './mockApi';
import {
  buildOfflineMutationQueueStorageKey,
  parseOfflineMutationQueue,
  readOfflineMutationQueue,
  serializeOfflineMutationQueue,
  writeOfflineMutationQueue,
  type SerializableOfflineMutation,
} from './appOfflineMutationQueuePersistence';

const sampleQueue: SerializableOfflineMutation[] = [
  {
    options: { operation: 'channel_canvas.update', resourceId: 'canvas-1', resourceTable: 'channel_canvases' },
    request: {
      id: 'offline-mutation-channel_canvas.update-canvas-1',
      idempotencyKey: 'offline-mutation:channel_canvas.update:canvas-1',
      operation: 'channel_canvas.update',
      steps: [
        {
          id: 'step-0',
          operation: 'patch',
          patch: { updatedAt: '2026-07-05T10:00:00.000Z' },
          resourceId: 'canvas-1',
          tableName: 'channel_canvases',
        },
      ],
    },
  },
  {
    options: { operation: 'channel_list_item.create', resourceId: 'item-1', resourceTable: 'channel_list_items' },
    request: {
      id: 'offline-mutation-channel_list_item.create-item-1',
      idempotencyKey: 'offline-mutation:channel_list_item.create:item-1',
      operation: 'channel_list_item.create',
      steps: [
        {
          id: 'step-0',
          operation: 'upsert',
          resourceId: 'item-1',
          row: { id: 'item-1', title: 'ROI 材料' },
          tableName: 'channel_list_items',
        },
      ],
    },
  },
];

describe('appOfflineMutationQueuePersistence', () => {
  it('isolates storage keys per workspace', () => {
    expect(buildOfflineMutationQueueStorageKey('workspace-alpha')).toBe(
      'cognitive-os:offline-mutation-queue:v1:workspace-alpha',
    );
    expect(buildOfflineMutationQueueStorageKey('workspace-beta')).not.toBe(
      buildOfflineMutationQueueStorageKey('workspace-alpha'),
    );
  });

  it('round-trips a serializable queue through serialize/parse', () => {
    const serialized = serializeOfflineMutationQueue(sampleQueue);
    expect(parseOfflineMutationQueue(serialized)).toEqual(sampleQueue);
  });

  it('degrades corrupted or non-array payloads to an empty queue', () => {
    expect(parseOfflineMutationQueue(undefined)).toEqual([]);
    expect(parseOfflineMutationQueue('not json')).toEqual([]);
    expect(parseOfflineMutationQueue('{"not":"an-array"}')).toEqual([]);
    expect(parseOfflineMutationQueue('[{"missing":"request"}]')).toEqual([]);
  });

  it('round-trips through storage and clears the key when the queue drains', () => {
    const storage = createMemorySnapshotStorage();

    writeOfflineMutationQueue(storage, sampleQueue);
    expect(readOfflineMutationQueue(storage)).toEqual(sampleQueue);

    writeOfflineMutationQueue(storage, []);
    expect(storage.read()).toBeUndefined();
    expect(readOfflineMutationQueue(storage)).toEqual([]);
  });
});

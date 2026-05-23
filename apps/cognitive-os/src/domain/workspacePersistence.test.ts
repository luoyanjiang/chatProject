import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot, type CognitiveOsMockApi } from './mockApi';
import { persistWorkspaceSnapshot } from './workspacePersistence';

const createRecordingApi = () => {
  const calls: Array<{ method: string; body?: unknown }> = [];
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
  const api: CognitiveOsMockApi = {
    appendAuditEvent: async () => snapshot,
    clearSnapshot: async () => snapshot,
    loadSnapshot: async () => snapshot,
    patchSnapshot: async (patch) => {
      calls.push({ method: 'patchSnapshot', body: patch });
      return {
        ...snapshot,
        ...patch,
      };
    },
    saveSnapshot: async (nextSnapshot) => {
      calls.push({ method: 'saveSnapshot', body: nextSnapshot });
      return nextSnapshot;
    },
  };

  return { api, calls, snapshot };
};

describe('workspace persistence strategy', () => {
  it('saves the full workspace snapshot in local mode', async () => {
    const { api, calls, snapshot } = createRecordingApi();

    await persistWorkspaceSnapshot(
      api,
      {
        mode: 'local',
        workspaceId: 'ws-local',
      },
      {
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
        },
      },
    );

    expect(calls).toEqual([
      {
        method: 'saveSnapshot',
        body: expect.objectContaining({
          uiState: expect.objectContaining({
            activeView: 'ideas',
          }),
          ideas: snapshot.ideas,
        }),
      },
    ]);
  });

  it('patches only uiState in backend mode so resource writes are not overwritten by autosave', async () => {
    const { api, calls, snapshot } = createRecordingApi();

    await persistWorkspaceSnapshot(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      {
        ...snapshot,
        ideas: [
          {
            ...snapshot.ideas[0],
            title: '不应该通过 autosave 覆盖后端资源',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'package',
        },
      },
    );

    expect(calls).toEqual([
      {
        method: 'patchSnapshot',
        body: {
          uiState: expect.objectContaining({
            activeView: 'package',
          }),
        },
      },
    ]);
  });
});

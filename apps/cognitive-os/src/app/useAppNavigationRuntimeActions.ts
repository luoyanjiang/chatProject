import { useMemo } from 'react';
import { buildOfflineMutationQueueStorageKey } from '../domain/appOfflineMutationQueuePersistence';
import { buildAppOfflineMutationsReplayedAuditEvent } from '../domain/appOfflineSyncModel';
import { createBrowserSnapshotStorage } from '../domain/mockApi';
import type { AuditEvent, Channel } from '../domain/types';
import { createAppNavigationActions } from './appNavigationActions';
import {
  cognitiveOsApi,
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsResourceApi,
} from './appRuntime';
import { createWorkflowRuntimeActions } from './appWorkflowRuntimeActions';
import { useAppOfflineSync } from './useAppOfflineSync';
import type { useAppSnapshotState } from './useAppSnapshotState';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;

export function useAppNavigationRuntimeActions({
  selectedChannel,
  snapshotState,
}: {
  selectedChannel: Channel;
  snapshotState: AppSnapshotState;
}) {
  const {
    activeChannelTab,
    applySnapshotToState,
    channelRows,
    ideaRows,
    organizationScope,
    selectedIdeaId,
    setActiveChannelLifecycleStage,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAuditEvents,
    setBackendResourceMutationReceipts,
    setChannelTreeExpansion,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setOrganizationScope,
    setSelectedChannelId,
    setSelectedIdeaId,
    setUserChannelPreferences,
    setWorkflowOutboxItems,
    userChannelPreferences,
  } = snapshotState;
  const canUseBackendWrites = cognitiveOsApiMode.mode === 'backend' && !snapshotState.isBackendOfflineFallback;

  // 离线编辑保护：仅 backend 模式启用（mock 模式本地快照即真相，不显示离线条）。
  const isOfflineSyncEnabled = cognitiveOsApiMode.mode === 'backend';
  // 待同步队列的 localStorage 载体：key 带 workspaceId 隔离，跨页面刷新持久化。
  const offlineQueueStorage = useMemo(
    () =>
      isOfflineSyncEnabled
        ? createBrowserSnapshotStorage(buildOfflineMutationQueueStorageKey(cognitiveOsApiMode.workspaceId))
        : undefined,
    [isOfflineSyncEnabled],
  );
  const offlineSync = useAppOfflineSync({
    isBackendOfflineFallback: snapshotState.isBackendOfflineFallback,
    isEnabled: isOfflineSyncEnabled,
    queueStorage: offlineQueueStorage,
    onReplaySynced: (syncedCount, operations) => {
      const replayAuditEvent = buildAppOfflineMutationsReplayedAuditEvent({
        actor: 'Cognitive OS Client',
        now: new Date().toISOString(),
        operations,
        syncedCount,
      });
      setAuditEvents((current) => [replayAuditEvent, ...current].slice(0, 8));
      void cognitiveOsResourceApi
        ?.upsertResource<AuditEvent>('audit_events', replayAuditEvent, replayAuditEvent.id)
        .catch(() => undefined);
    },
    resourceApi: cognitiveOsResourceApi,
  });

  const navigationActions = createAppNavigationActions({
    activeChannelTab,
    channelRows,
    ideaRows,
    organizationScope,
    selectedChannel,
    selectedIdeaId,
    userChannelPreferences,
    setActiveChannelLifecycleStage,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setChannelTreeExpansion,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setOrganizationScope,
    setSelectedChannelId,
    setSelectedIdeaId,
    setUserChannelPreferences,
  });
  const workflowRuntimeActions = createWorkflowRuntimeActions({
    api: cognitiveOsApi,
    applySnapshotToState,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: canUseBackendWrites,
    offlineSync: isOfflineSyncEnabled
      ? {
          enqueueOfflineMutation: offlineSync.enqueueOfflineMutation,
          isOffline: offlineSync.isOffline,
        }
      : undefined,
    openWorkspaceView: navigationActions.openWorkspaceView,
    resourceApi: cognitiveOsResourceApi,
    setAuditEvents,
    setBackendResourceMutationReceipts,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setSelectedIdeaId,
    setWorkflowOutboxItems,
  });

  return {
    ...navigationActions,
    ...workflowRuntimeActions,
    /** 文档区离线提示条数据源：mock 模式为 undefined（不显示离线条）。 */
    offlineSync: isOfflineSyncEnabled
      ? {
          onRetrySync: offlineSync.retrySync,
          state: offlineSync.state,
        }
      : undefined,
  };
}

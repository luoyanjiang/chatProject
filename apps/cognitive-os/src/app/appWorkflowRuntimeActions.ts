import {
  isBackendResourceMutationBatchReceipt,
  type BackendResourceMutationRunOptions,
} from './appBackendMutationHelpers';
import type { AppOfflineQueuedMutation } from './useAppOfflineSync';
import { isLikelyOfflineNetworkError } from '../domain/appOfflineSyncModel';
import type { CognitiveOsBackendCommandApi, CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import {
  captureSerializableBackendResourceMutationBatch,
  type BackendResourceMutationApi,
  type BackendResourceMutationBatchReceipt,
} from '../domain/backendResourceMutations';
import { createBackendResourceMutationFailureAuditEvent } from '../domain/backendResourceMutationTelemetry';
import type { CognitiveOsMockApi, CognitiveOsSnapshot } from '../domain/mockApi';
import { isAiEventPanelTriggerEvent } from '../domain/selectors';
import type { AuditEvent } from '../domain/types';
import type { WorkspaceViewKey } from '../domain/workspaceNavigation';
import type { WorkflowEffect } from '../domain/workflowCommands';
import {
  enqueueWorkflowOutboxItems,
  type WorkflowOutboxItem,
} from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateWorkflowRuntimeActionsOptions {
  api: Pick<CognitiveOsMockApi, 'appendAuditEvent'>;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  /** 离线编辑保护：离线（含离线快照回退）时 backend mutation 进待同步队列而非丢弃。 */
  offlineSync?: {
    enqueueOfflineMutation: (mutation: AppOfflineQueuedMutation) => void;
    isOffline: () => boolean;
  };
  openWorkspaceView: (view: WorkspaceViewKey, options?: { focusIdeaId?: string }) => void;
  resourceApi?: BackendResourceMutationApi;
  setAuditEvents: StateSetter<AuditEvent[]>;
  setBackendResourceMutationReceipts: StateSetter<BackendResourceMutationBatchReceipt[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
  setSelectedIdeaId: (ideaId: string) => void;
  setWorkflowOutboxItems: StateSetter<WorkflowOutboxItem[]>;
}

export function createWorkflowRuntimeActions({
  api,
  applySnapshotToState,
  commandApi,
  isBackendMode,
  offlineSync,
  openWorkspaceView,
  resourceApi,
  setAuditEvents,
  setBackendResourceMutationReceipts,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
  setSelectedIdeaId,
  setWorkflowOutboxItems,
}: CreateWorkflowRuntimeActionsOptions) {
  const addAuditEvent = (event: AuditEvent, options: { openPanel?: boolean } = {}) => {
    setAuditEvents((current) => [event, ...current].slice(0, 8));

    if (options.openPanel === true) {
      setIsAiEventPanelOpen(true);
      setIsAiEventPanelDismissed(false);
      return;
    }

    const shouldNotify = isAiEventPanelTriggerEvent(event) && options.openPanel !== false;
    if (!shouldNotify) {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      return;
    }

    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(false);
  };

  // 离线入队：把 mutation 闭包「捕获」成可序列化 batch 请求再压队（跨刷新持久化），
  // 不再压入不可序列化的裸闭包。fallback 描述符仅用于裸 api 调用（非 batch）闭包。
  const enqueueSerializableOfflineMutation = (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => {
    if (!offlineSync) {
      return;
    }

    const resourceKey = options.resourceId ?? 'workspace';
    const request = captureSerializableBackendResourceMutationBatch(mutation, {
      id: `offline-mutation-${options.operation}-${resourceKey}`,
      idempotencyKey: `offline-mutation:${options.operation}:${resourceKey}`,
      operation: options.operation,
    });
    if (!request) {
      return;
    }

    offlineSync.enqueueOfflineMutation({ options, request });
  };

  const persistBackendResourceMutation = (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => {
    if (!resourceApi) {
      return;
    }

    // 离线中（断网 / 初始离线快照回退）：本地状态已写入且整快照持续镜像
    // localStorage（零丢失），backend mutation 进待同步队列，重连按序重放。
    if (offlineSync?.isOffline()) {
      enqueueSerializableOfflineMutation(mutation, options);
      return;
    }

    if (!isBackendMode) {
      return;
    }

    void mutation(resourceApi)
      .then((result) => {
        if (!isBackendResourceMutationBatchReceipt(result)) {
          return;
        }

        setBackendResourceMutationReceipts((current) =>
          [result, ...current.filter((receipt) => receipt.id !== result.id)].slice(0, 30),
        );
      })
      .catch((error: unknown) => {
        // 网络类失败＝离线信号：转入待同步队列并亮起离线提示条（不弹失败审计，
        // 重放完成后统一记 workspace.offline_mutations_replayed）。
        if (offlineSync && isLikelyOfflineNetworkError(error)) {
          enqueueSerializableOfflineMutation(mutation, options);
          return;
        }

        const auditEvent = createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation: options.operation,
          resourceId: options.resourceId,
          resourceTable: options.resourceTable,
        });

        // 后端写入失败以「非阻断徽标/toast」方式浮现（用户点开才进抽屉），不再对每条
        // 失败强制弹开 AI 事件面板——避免未部署/半部署后端时失败审计刷屏并反复自动弹窗。
        // 真实后端已配置时失败仍会浮现（toast + triggerCount），只是不抢占。
        addAuditEvent(auditEvent);
        void api.appendAuditEvent(auditEvent).catch(() => undefined);
      });
  };

  const applyWorkflowEffects = (effects: WorkflowEffect[]) => {
    let focusIdeaId: string | undefined;

    effects.forEach((effect) => {
      if (effect.type === 'focus_idea') {
        focusIdeaId = effect.ideaId;
      }

      if (effect.type === 'open_view') {
        openWorkspaceView(effect.view, focusIdeaId ? { focusIdeaId } : undefined);
      }
    });

    if (focusIdeaId) {
      setSelectedIdeaId(focusIdeaId);
    }
  };

  const runBackendWorkflowCommand = (command: CognitiveOsBackendWorkflowCommand) => {
    if (!commandApi) {
      return false;
    }

    void commandApi
      .runCommand(command)
      .then((response) => {
        applySnapshotToState(response.snapshot);
        applyWorkflowEffects(response.effects);
        setIsAiEventPanelOpen(true);
        setIsAiEventPanelDismissed(false);
      })
      .catch(() => undefined);

    return true;
  };

  const enqueueOutboxItems = (items: WorkflowOutboxItem[]) => {
    if (items.length === 0) {
      return;
    }

    setWorkflowOutboxItems((current) => enqueueWorkflowOutboxItems(current, items));
  };

  return {
    addAuditEvent,
    applyWorkflowEffects,
    enqueueOutboxItems,
    persistBackendResourceMutation,
    runBackendWorkflowCommand,
  };
}

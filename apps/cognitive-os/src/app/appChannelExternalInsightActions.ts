import type {
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
  BackendResourceMutationBatchReceipt,
} from '../domain/backendResourceMutations';
import {
  persistExternalInformationSourceResources,
  persistExternalScanJobResources,
} from '../domain/backendResourceMutations';
import { createDailyCognitiveDiff } from '../domain/dailyCognitiveDiffs';
import {
  createChannelExternalInformationSource,
  queueExternalScanJob,
} from '../domain/externalSourceGovernance';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AuditEvent,
  Channel,
  ChannelMessage,
  ChannelSmartLinkKey,
  ChannelWorkspace,
  CognitiveDiff,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
} from '../domain/types';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateChannelExternalInsightActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelMessageRows: ChannelMessage[];
  channelWorkspace: ChannelWorkspace;
  cognitiveDiffRows: CognitiveDiff[];
  externalInformationScanRunRows: ExternalInformationScanRun[];
  externalInformationSourceRows: ExternalInformationSource[];
  externalScannerJobRows: ExternalScannerJob[];
  isBackendMode: boolean;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  resourceApi?: CognitiveOsBackendResourceApi;
  selectedChannel: Channel;
  setActiveChannelSmartLink: StateSetter<ChannelSmartLinkKey>;
  setBackendResourceMutationReceipts: StateSetter<BackendResourceMutationBatchReceipt[]>;
  setCognitiveDiffRows: StateSetter<CognitiveDiff[]>;
  setExternalInformationSourceRows: StateSetter<ExternalInformationSource[]>;
  setExternalScannerJobRows: StateSetter<ExternalScannerJob[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

export function createChannelExternalInsightActions({
  addAuditEvent,
  applySnapshotToState,
  channelMessageRows,
  channelWorkspace,
  cognitiveDiffRows,
  externalInformationScanRunRows,
  externalInformationSourceRows,
  externalScannerJobRows,
  isBackendMode,
  persistBackendResourceMutation,
  resourceApi,
  selectedChannel,
  setActiveChannelSmartLink,
  setBackendResourceMutationReceipts,
  setCognitiveDiffRows,
  setExternalInformationSourceRows,
  setExternalScannerJobRows,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateChannelExternalInsightActionsOptions) {
  const resolveChannelHumanActor = () =>
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

  const handleCreateChannelExternalSource = () => {
    const actor = resolveChannelHumanActor();

    if (!actor) {
      return;
    }

    const result = createChannelExternalInformationSource({
      actorName: actor.name,
      channel: selectedChannel,
      existingSources: externalInformationSourceRows,
      now: new Date().toISOString(),
    });

    setExternalInformationSourceRows((current) =>
      current.some((source) => source.id === result.source.id) ? current : [...current, result.source],
    );
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistExternalInformationSourceResources(api, result), {
      operation: '创建外部信息源',
      resourceId: result.source.id,
      resourceTable: 'external_information_sources/audit_events',
    });
    setActiveChannelSmartLink('summary');
  };

  const handleQueueChannelExternalScanJob = (sourceId?: string) => {
    const actor = resolveChannelHumanActor();
    const source =
      externalInformationSourceRows.find((item) => item.id === sourceId) ??
      externalInformationSourceRows.find((item) => item.channelId === selectedChannel.id && item.enabled);

    if (!actor || !source) {
      return;
    }

    const result = queueExternalScanJob({
      actorName: actor.name,
      existingJobs: externalScannerJobRows,
      now: new Date().toISOString(),
      source,
    });

    const queuedJob = result.job;
    if (queuedJob) {
      setExternalScannerJobRows((current) =>
        current.some((job) => job.idempotencyKey === queuedJob.idempotencyKey) ? current : [queuedJob, ...current],
      );
    }
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistExternalScanJobResources(api, result), {
      operation: queuedJob ? '派发外部扫描任务' : result.wasLegalReviewRequired ? '暂停外部扫描任务' : '阻止外部扫描任务',
      resourceId: queuedJob?.id ?? result.auditEvent.targetId,
      resourceTable: 'external_scanner_jobs/audit_events',
    });
    setActiveChannelSmartLink('summary');
  };

  const handleCreateChannelDailyDiff = () => {
    const actor = resolveChannelHumanActor();

    if (!actor) {
      return;
    }

    if (resourceApi && isBackendMode) {
      void resourceApi
        .createDailyCognitiveDiff(selectedChannel.id, {
          actorId: actor.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          const { receipt } = response;
          if (receipt) {
            setBackendResourceMutationReceipts((current) =>
              [receipt, ...current.filter((item) => item.id !== receipt.id)].slice(0, 30),
            );
          }
          setActiveChannelSmartLink('diff');
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = createDailyCognitiveDiff({
      actor,
      channel: selectedChannel,
      channelMessages: channelMessageRows,
      cognitiveDiffs: cognitiveDiffRows,
      externalInformationScanRuns: externalInformationScanRunRows,
      now: new Date().toISOString(),
    });

    setCognitiveDiffRows((current) =>
      current.some((diff) => diff.id === result.diff.id)
        ? current.map((diff) => (diff.id === result.diff.id ? result.diff : diff))
        : [result.diff, ...current],
    );
    addAuditEvent(result.auditEvent, { openPanel: false });
    setActiveChannelSmartLink('diff');
  };

  return {
    handleCreateChannelDailyDiff,
    handleCreateChannelExternalSource,
    handleQueueChannelExternalScanJob,
  };
}

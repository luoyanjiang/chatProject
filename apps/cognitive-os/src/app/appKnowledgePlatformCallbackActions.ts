import type { CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import type { KnowledgePlatformCallback } from '../domain/knowledgePlatformContract';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AuditEvent,
  Channel,
  KnowledgeInteractionRecord,
  Opportunity,
  Signal,
} from '../domain/types';
import {
  applyKnowledgePlatformCallback,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateKnowledgePlatformCallbackActionsOptions {
  activeWorkflowOpportunity?: Opportunity;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  baseSnapshot: CognitiveOsSnapshot;
  channelRows: Channel[];
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  openKnowledgeWorkspace: () => void;
  opportunityRows: Opportunity[];
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  selectedChannel: Channel;
  setKnowledgeInteractionRecords: StateSetter<KnowledgeInteractionRecord[]>;
  setOpportunityRows: StateSetter<Opportunity[]>;
  setSignalRows: StateSetter<Signal[]>;
  signalRows: Signal[];
}

export function createKnowledgePlatformCallbackActions({
  activeWorkflowOpportunity,
  addAuditEvent,
  baseSnapshot,
  channelRows,
  enqueueOutboxItems,
  knowledgeInteractionRecords,
  openKnowledgeWorkspace,
  opportunityRows,
  runBackendWorkflowCommand,
  selectedChannel,
  setKnowledgeInteractionRecords,
  setOpportunityRows,
  setSignalRows,
  signalRows,
}: CreateKnowledgePlatformCallbackActionsOptions) {
  const handleSimulateKnowledgePlatformCallback = () => {
    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const opportunity =
      activeWorkflowOpportunity ??
      opportunityRows.find((item) => item.channelIds.includes(selectedChannel.id)) ??
      opportunityRows[0];
    const callback: KnowledgePlatformCallback = {
      id: `callback-demo-${selectedChannel.id}-${compactNow}`,
      kind: 'ontologyConflictDetected',
      channelId: selectedChannel.id,
      opportunityId: opportunity?.id,
      knowledgeBaseRef: 'knowledge-budget-approval',
      summary: `知识平台回调：${selectedChannel.name} 的预算审批本体与当前 ROI 证明材料存在定义冲突，需要频道管理员确认。`,
      ontologyRefs: opportunity?.ontologyRefs.length ? opportunity.ontologyRefs.slice(0, 2) : ['ontology:budget-approval'],
      sourceRefs: opportunity ? [`opportunity:${opportunity.id}`] : [`channel:${selectedChannel.id}`],
      occurredAt: now,
    };

    if (
      runBackendWorkflowCommand({
        type: 'knowledge_platform_callback',
        actor: 'Knowledge OS',
        callback,
      })
    ) {
      openKnowledgeWorkspace();
      return;
    }

    const result = applyKnowledgePlatformCallback({
      actor: 'Knowledge OS',
      callback,
      knowledgeInteractionRecords,
      opportunityRows,
      signalRows,
      snapshot: {
        ...baseSnapshot,
        channels: channelRows,
        knowledgeInteractionRecords,
        opportunities: opportunityRows,
        signals: signalRows,
      },
    });

    setKnowledgeInteractionRecords(result.patch.knowledgeInteractionRecords);
    setOpportunityRows(result.patch.opportunityRows);
    setSignalRows(result.patch.signalRows);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent);
    openKnowledgeWorkspace();
  };

  return {
    handleSimulateKnowledgePlatformCallback,
  };
}

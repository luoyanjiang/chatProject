import { getRecordText } from './appBackendMutationHelpers';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import {
  applyGovernanceApprovalDecision,
  type GovernanceApprovalDecision,
} from '../domain/governanceApproval';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type { ChannelMember } from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

interface CreateGovernanceApprovalActionsOptions {
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  buildCurrentSnapshot: () => CognitiveOsSnapshot;
  channelMemberRows: ChannelMember[];
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  selectedChannelId: string;
  workflowOutboxItems: WorkflowOutboxItem[];
}

export function createGovernanceApprovalActions({
  applySnapshotToState,
  buildCurrentSnapshot,
  channelMemberRows,
  commandApi,
  isBackendMode,
  selectedChannelId,
  workflowOutboxItems,
}: CreateGovernanceApprovalActionsOptions) {
  const resolveGovernanceApprovalActor = (item: WorkflowOutboxItem) => {
    const channelId =
      getRecordText(item.payload, 'channelId') ??
      (item.sourceType === 'ActionItem' ? selectedChannelId : undefined);
    return (
      channelMemberRows.find((member) => member.channelId === channelId && member.isAdmin) ??
      channelMemberRows.find((member) => member.channelId === channelId && member.kind === 'human')
    );
  };

  const handleGovernanceApprovalDecision = async (
    outboxItemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => {
    const item = workflowOutboxItems.find((candidate) => candidate.id === outboxItemId);

    if (!item) {
      return;
    }

    const actor = resolveGovernanceApprovalActor(item);
    if (!actor) {
      return;
    }

    const normalizedRejectionReason = rejectionReason?.trim();
    if (decision === 'reject' && !normalizedRejectionReason) {
      return;
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.decideGovernanceApproval(outboxItemId, {
          actorId: actor.id,
          decision,
          rejectionReason: normalizedRejectionReason,
        });
        applySnapshotToState(response.snapshot);
      } catch {
        return;
      }
      return;
    }

    try {
      const result = applyGovernanceApprovalDecision({
        actorId: actor.id,
        decision,
        now: new Date().toISOString(),
        outboxItemId,
        rejectionReason: normalizedRejectionReason,
        snapshot: buildCurrentSnapshot(),
      });
      applySnapshotToState(result.snapshot);
    } catch {
      return;
    }
  };

  return {
    handleGovernanceApprovalDecision,
  };
}

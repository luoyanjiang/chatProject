import { commandBody } from './backendApiCommandBody';
import {
  agentRuntimeRunPath,
  backendWorkerRunCyclePath,
  channelAiRolePath,
  channelCanvasBlockFromDiscussionPath,
  channelDiscussionPath,
  channelHuddleListItemsPath,
  channelHuddleNotePath,
  channelHuddleOpportunityDraftsPath,
  channelWorkflowDraftPath,
  channelWorkflowDraftRunPath,
  channelWorkflowRunAgentEvaluationsPath,
  channelWorkflowRunAgentManagementReceiptPath,
  channelWorkflowRunAgentRunsPath,
  channelWorkflowRunCheckpointDecisionPath,
  channelWorkflowRunExternalReceiptPath,
  channelWorkflowRunFormResponsesPath,
  channelWorkflowRunRetryPath,
  channelInvitationDecisionPath,
  channelInvitationPath,
  channelListItemFromMessagePath,
  channelMessageDetailPath,
  channelMessageReactionPath,
  channelMessageUserFlagPath,
  channelMemberPath,
  channelPinPath,
  channelThreadFollowPath,
  channelThreadPath,
  channelThreadReadPath,
  channelWorkflowCommandPath,
  commandPath,
  connectorJobRunPath,
  connectorRemediationPath,
  defaultWorkspaceId,
  documentAgentDraftPath,
  governanceApprovalDecisionPath,
} from './backendApiPaths';
import { readJson, writeJson } from './backendHttp';
import { normalizeCognitiveOsSnapshot } from './mockApi';
import type { BackendWorkerCycleRun } from './types';
import type {
  CognitiveOsBackendAgentRuntimeRunResponse,
  CognitiveOsBackendApiOptions,
  CognitiveOsBackendChannelCanvasBlockResponse,
  CognitiveOsBackendChannelDiscussionResponse,
  CognitiveOsBackendChannelHuddleListItemsResponse,
  CognitiveOsBackendChannelHuddleNoteResponse,
  CognitiveOsBackendChannelHuddleOpportunityDraftsResponse,
  CognitiveOsBackendChannelWorkflowDraftResponse,
  CognitiveOsBackendChannelWorkflowRunResponse,
  CognitiveOsBackendChannelInvitationResponse,
  CognitiveOsBackendChannelListItemResponse,
  CognitiveOsBackendChannelMessageDeletionResponse,
  CognitiveOsBackendChannelMessageResponse,
  CognitiveOsBackendChannelPinnedItemResponse,
  CognitiveOsBackendChannelThreadResponse,
  CognitiveOsBackendChannelWorkflowCommandResponse,
  CognitiveOsBackendChannelWorkflowAgentEvaluationResponse,
  CognitiveOsBackendChannelWorkflowAgentManagementReceiptResponse,
  CognitiveOsBackendChannelWorkflowAgentRunResponse,
  CognitiveOsBackendChannelWorkflowCheckpointDecisionResponse,
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendChannelWorkflowExternalReceiptResponse,
  CognitiveOsBackendConnectorJobRunResponse,
  CognitiveOsBackendConnectorRemediationResponse,
  CognitiveOsBackendDocumentAgentDraftResponse,
  CognitiveOsBackendGovernanceApprovalDecisionResponse,
  CognitiveOsBackendWorkflowCommandResponse,
} from './backendApi';

export function createCognitiveOsBackendCommandApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendCommandApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;

  return {
    runCommand: async (command) => {
      const payload = await readJson<Omit<CognitiveOsBackendWorkflowCommandResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(commandPath(options.baseUrl, workspaceId, command), {
          method: 'POST',
          ...writeJson(commandBody(command)),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runConnectorJob: async (jobId, commandOptions = {}) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendConnectorJobRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(connectorJobRunPath(options.baseUrl, jobId), {
          method: 'POST',
          ...writeJson({
            workspaceId,
            actor: commandOptions.actor,
          }),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    applyConnectorRemediation: async (jobId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendConnectorRemediationResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(connectorRemediationPath(options.baseUrl, workspaceId, jobId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runBackendWorkerCycle: async (cycleOptions = {}) =>
      readJson<BackendWorkerCycleRun>(
        await fetchFn(backendWorkerRunCyclePath(options.baseUrl), {
          method: 'POST',
          ...writeJson({
            triggeredBy: cycleOptions.triggeredBy,
            workspaceIds: cycleOptions.workspaceIds,
          }),
        }),
      ),
    runAgentRuntimeTask: async (task) => {
      const payload = await readJson<Omit<CognitiveOsBackendAgentRuntimeRunResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(agentRuntimeRunPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(task),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    generateDocumentAgentDraft: async (request) =>
      readJson<CognitiveOsBackendDocumentAgentDraftResponse>(
        await fetchFn(documentAgentDraftPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    executeChannelWorkflowCommand: async (channelId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowCommandResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowCommandPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelThread: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelThreadResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelThreadPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    toggleChannelThreadFollow: async (channelId, threadId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelThreadResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelThreadFollowPath(options.baseUrl, workspaceId, channelId, threadId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    markChannelThreadRead: async (channelId, threadId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelThreadResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelThreadReadPath(options.baseUrl, workspaceId, channelId, threadId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelDiscussion: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelDiscussionResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelDiscussionPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    pinChannelItem: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelPinnedItemResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelPinPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelHuddleNote: async (channelId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelHuddleNoteResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelHuddleNotePath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    saveChannelWorkflowDraft: async (channelId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowDraftResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowDraftPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    recordChannelWorkflowRun: async (channelId, draftId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowDraftRunPath(options.baseUrl, workspaceId, channelId, draftId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    retryChannelWorkflowRun: async (channelId, runId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunRetryPath(options.baseUrl, workspaceId, channelId, runId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runChannelWorkflowAgentStep: async (channelId, runId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowAgentRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunAgentRunsPath(options.baseUrl, workspaceId, channelId, runId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    decideChannelWorkflowCheckpoint: async (channelId, runId, checkpointId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowCheckpointDecisionResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunCheckpointDecisionPath(options.baseUrl, workspaceId, channelId, runId, checkpointId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    collectChannelWorkflowAgentEvaluation: async (channelId, runId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowAgentEvaluationResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunAgentEvaluationsPath(options.baseUrl, workspaceId, channelId, runId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    recordChannelWorkflowAgentManagementReceipt: async (channelId, runId, outboxItemId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowAgentManagementReceiptResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(
          channelWorkflowRunAgentManagementReceiptPath(options.baseUrl, workspaceId, channelId, runId, outboxItemId),
          {
            method: 'POST',
            ...writeJson(input),
          },
        ),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    recordChannelWorkflowExternalReceipt: async (channelId, runId, outboxItemId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowExternalReceiptResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunExternalReceiptPath(options.baseUrl, workspaceId, channelId, runId, outboxItemId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    submitChannelWorkflowFormResponse: async (channelId, runId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowRunFormResponsesPath(options.baseUrl, workspaceId, channelId, runId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelListItemsFromHuddleNote: async (channelId, noteId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelHuddleListItemsResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelHuddleListItemsPath(options.baseUrl, workspaceId, channelId, noteId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelOpportunityDraftsFromHuddleNote: async (channelId, noteId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelHuddleOpportunityDraftsResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelHuddleOpportunityDraftsPath(options.baseUrl, workspaceId, channelId, noteId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    toggleChannelMessageReaction: async (channelId, messageId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelMessageResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMessageReactionPath(options.baseUrl, workspaceId, channelId, messageId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    toggleChannelMessageUserFlag: async (channelId, messageId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelMessageResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMessageUserFlagPath(options.baseUrl, workspaceId, channelId, messageId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    editChannelMessage: async (channelId, messageId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelMessageResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMessageDetailPath(options.baseUrl, workspaceId, channelId, messageId), {
          method: 'PATCH',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    deleteChannelMessage: async (channelId, messageId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelMessageDeletionResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelMessageDetailPath(options.baseUrl, workspaceId, channelId, messageId), {
          method: 'DELETE',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelListItemFromMessage: async (channelId, listId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelListItemResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelListItemFromMessagePath(options.baseUrl, workspaceId, channelId, listId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelCanvasBlockFromDiscussion: async (channelId, canvasId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelCanvasBlockResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelCanvasBlockFromDiscussionPath(options.baseUrl, workspaceId, channelId, canvasId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    inviteChannelMember: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelInvitationPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    addChannelAiRole: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelAiRolePath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    decideChannelInvitation: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelInvitationDecisionPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    updateChannelMemberRole: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMemberPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'PATCH',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    removeChannelMember: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMemberPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'DELETE',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    decideGovernanceApproval: async (outboxItemId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendGovernanceApprovalDecisionResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(governanceApprovalDecisionPath(options.baseUrl, workspaceId, outboxItemId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
  };
}

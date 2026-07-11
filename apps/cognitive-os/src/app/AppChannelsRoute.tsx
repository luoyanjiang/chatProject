import { type ComponentProps, useMemo, useState } from 'react';
import { ChannelsView, type ChannelComposerDraftRequest } from '../components/ChannelsView';
import type { ProjectRetrospectiveNoteDraft } from '../components/ProjectPriorityWorkbench';
import { ProjectAiHintDigestDock } from '../components/project-management/ProjectAiHintDigestDock';
import { SlackWorkflowBuilderWorkspace } from '../components/SlackWorkflowBuilderWorkspace';
import {
  createClientScenarioAdviceApi,
  resolveClientLlmConnection,
} from '../domain/clientLlmScenarioAdvice';
import { getNextChannelCanvasDocumentWidthKey } from '../domain/channelCanvasDocumentWidthModel';
import { emptyIdeaCandidateFeedbackCounts } from '../domain/channelInsights';
import { buildChannelWorkflowDraftSave } from '../domain/channelWorkflowDrafts';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import type { ProjectInitiationSnapshot } from '../domain/projectChannelGovernance';
import {
  createDemoProjectPriorityItems,
  rankProjectPriorityItems,
  type ProjectManagementScenarioKey,
  type ProjectPriorityModelId,
} from '../domain/projectPriority';
import { workflowTemplateRegistry } from '../domain/workflowCommands';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelWorkflowDraft,
  ChannelWorkflowRunStatus,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowStepDetail,
} from '../domain/types';
import type { ChannelNotificationLevel, ChannelToolDraftKey, ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import { cognitiveOsApiMode, cognitiveOsCommandApi, cognitiveOsResourceApi } from './appRuntime';
import type { useAppChannelWorkspaceActions } from './useAppChannelWorkspaceActions';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppSignalHubActions } from './useAppSignalHubActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

interface AppChannelsRouteProps {
  activeChannelToolDraft?: ChannelToolDraftKey;
  channelWorkspaceActions: ReturnType<typeof useAppChannelWorkspaceActions>;
  models: ReturnType<typeof useAppWorkspaceModels>;
  onCloseChannelToolDraft?: () => void;
  onComposerDraftSettled?: (draftId: string) => void;
  onEnsureProjectRequirementList?: (snapshot: ProjectInitiationSnapshot) => string | undefined;
  onOpenChannelToolDraft?: (draft: ChannelToolDraftKey) => void;
  onOpenProjectManagementPriority?: () => void;
  onProjectManagementScenarioChange?: (scenario: ProjectManagementScenarioKey) => void;
  onProjectManagementSelectedProjectIdChange?: (projectId: string) => void;
  onProjectPriorityModelChange: (modelId: ProjectPriorityModelId) => void;
  onUpsertProjectInitiationSnapshot?: (snapshot: ProjectInitiationSnapshot) => void;
  onThreadFocusSettled?: (rootMessageId: string) => void;
  pendingComposerDraft?: ChannelComposerDraftRequest;
  pendingThreadRootMessageId?: string;
  projectInitiationSnapshots: ProjectInitiationSnapshot[];
  projectManagementScenario?: ProjectManagementScenarioKey;
  projectManagementSelectedProjectId?: string;
  projectPriorityModelId: ProjectPriorityModelId;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  signalHubActions: ReturnType<typeof useAppSignalHubActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

const normalizeProjectRetrospectiveDocumentIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'retrospective';

export function AppChannelsRoute({
  activeChannelToolDraft,
  channelWorkspaceActions,
  models,
  onCloseChannelToolDraft,
  onComposerDraftSettled,
  onEnsureProjectRequirementList,
  onOpenChannelToolDraft,
  onOpenProjectManagementPriority,
  onProjectManagementScenarioChange,
  onProjectManagementSelectedProjectIdChange,
  onProjectPriorityModelChange,
  onUpsertProjectInitiationSnapshot,
  onThreadFocusSettled,
  pendingComposerDraft,
  pendingThreadRootMessageId,
  projectInitiationSnapshots,
  projectManagementScenario,
  projectManagementSelectedProjectId,
  projectPriorityModelId,
  runtimeActions,
  signalHubActions,
  snapshotState,
}: AppChannelsRouteProps) {
  const [pendingWorkflowBuilderDraftId, setPendingWorkflowBuilderDraftId] = useState<string | undefined>();
  const {
    actions,
    activeChannelLifecycleStage,
    activeChannelSmartLink,
    activeChannelTab,
    channelIdeaCandidateFeedbackCounts,
    knowledgeCandidates,
    managedAgents,
    pendingChannelCanvasFocusBlockId,
    pendingChannelCanvasFocusCanvasId,
    pendingChannelListFocusListId,
    pendingChannelListFocusItemId,
    setPendingChannelCanvasFocusBlockId,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusListId,
    setPendingChannelListFocusItemId,
  } = snapshotState;
  const {
    channelActor,
    channelExternalScanDigest,
    channelExternalScannerJobs,
    channelExternalSources,
    channelGovernancePolicy,
    channelIdeaCandidate,
    channelKnowledgePacket,
    channelSummary,
    channelWorkspace,
    learningLoopReview,
    signalLinkedChannelMessageIds,
    signalLinkedChannelThreadSummaries,
  } = models;
  const { handleChannelSelect, handleChannelSmartLinkChange, handleChannelTabSelect } = runtimeActions;
  const {
    handlePromoteApprovedActionToIdea,
    handlePromoteDailyDiffAction,
    handleQueueWorkflowTemplateIntent,
  } = signalHubActions;
  const {
    handleAddChannelAiRole,
    handleChannelIdeaCandidateReview,
    handleChannelKnowledgePacketReview,
    handleChannelMessageSend,
    handleCopyChannelCanvas,
    handleCreateBrdSectionBlockFromMessage,
    handleCreateCanvasBlockFromDiscussion,
    handleCreateCanvasBlockFromMessage,
    handleCreateCanvasBlockFromThread,
    handleCreateChannelCanvas,
    handleCreateChannelCanvasBlock,
    handleCreateChannelCanvasFromTemplate,
    handleCreateChannelDailyDiff,
    handleCreateChannelDiscussion,
    handleCreateChannelExternalSource,
    handleCreateChannelList,
    handleCreateChannelListItem,
    handleCreateChannelThread,
    handleCastProjectInitiationReviewVote,
    handleCreateExperimentListItemFromMessage,
    handleCreateExperimentListItemFromThread,
    handleCreateHuddleNote,
    handleDecideChannelInvitation,
    handleDeleteChannelMessage,
    handleEditChannelMessage,
    handleDeleteChannelCanvas,
    handleDeleteChannelCanvasBlock,
    handleDeleteChannelListItem,
    handleEvaluateChannelAgentOutput,
    handleExecuteChannelWorkflowCommand,
    handleIdeaCandidateFeedback,
    handleInviteChannelMember,
    handleMarkChannelMessageAsSignal,
    handleMarkChannelThreadAsSignal,
    handleMarkChannelThreadRead,
    handlePinChannelMessage,
    handleExecuteChannelCanvasActionPacketDownstream,
    handlePersistProjectKnowledgeReturn,
    handleQueueChannelExternalScanJob,
    handleRecommendChannelAgent,
    handleRecordChannelCanvasActionPacketDecision,
    handleRecordChannelCanvasAgentDraftApplied,
    handleRecordChannelCanvasExported,
    handleRecordChannelCanvasRecent,
    handleToggleChannelCanvasDefault,
    handleToggleChannelCanvasFavorite,
    handleToggleChannelCanvasPin,
    handleToggleChannelThreadFollow,
    handleTriggerAgentHubMessageShortcut,
    handleRemoveChannelMember,
    handleToggleChannelMessageReaction,
    handleToggleChannelMessageUserFlag,
    handleVoteChannelMessagePoll,
    handleSuggestChannelAgentImprovement,
    handleUpdateChannelCanvas,
    handleUpdateChannelCanvasBlock,
    handleUpdateChannelList,
    handleUpdateChannelListItem,
    handleUpdateChannelMemberRole,
  } = channelWorkspaceActions;
  const commandApi = cognitiveOsCommandApi;
  // 前端直连大模型：若设置里为某 OpenAI 兼容厂商填了明文 API Key（自托管/内网），用它从浏览器直调网关，
  // 覆盖 documentAgentApi 的 generateScenarioAdvice，让「AI 建议」真的由模型生成（无需后端）；否则走原路径。
  const clientLlmConnection = useMemo(
    () =>
      resolveClientLlmConnection({
        credentials: snapshotState.serviceCredentials,
        providers: snapshotState.agentModelProviders,
        routes: snapshotState.agentModelRoutes,
      }),
    [snapshotState.serviceCredentials, snapshotState.agentModelProviders, snapshotState.agentModelRoutes],
  );
  const documentAgentApi = useMemo(
    () =>
      clientLlmConnection
        ? { ...cognitiveOsCommandApi, ...createClientScenarioAdviceApi(clientLlmConnection) }
        : cognitiveOsCommandApi,
    [clientLlmConnection],
  );
  const canUseBackendWrites = cognitiveOsApiMode.mode === 'backend' && !snapshotState.isBackendOfflineFallback;
  const workflowDraftActor = channelActor;
  const workflowDrafts = snapshotState.channelWorkflowDrafts.filter(
    (draft) => draft.channelId === channelWorkspace.channel.id,
  );
  const workflowRuns = snapshotState.channelWorkflowRuns.filter(
    (run) => run.channelId === channelWorkspace.channel.id,
  );
  // 项目优先级排名（回喂给文档 Agent 的优先级 / 证据信号来源）：与 ProjectPriorityWorkbench 共用同一
  // 优先级项基座，按当前评分模型排序得到（工作台另会并入其本地已通过的立项快照，不在本回喂范围）。
  const projectPriorityRankedItems = useMemo(
    () =>
      rankProjectPriorityItems(
        createDemoProjectPriorityItems(channelWorkspace.channel.id),
        projectPriorityModelId,
      ),
    [channelWorkspace.channel.id, projectPriorityModelId],
  );
  const handleCloseChannelToolDraft = () => {
    setPendingWorkflowBuilderDraftId(undefined);
    onCloseChannelToolDraft?.();
  };
  const handleOpenChannelToolDraft = (draft: ChannelToolDraftKey) => {
    if (draft === 'workflow') {
      setPendingWorkflowBuilderDraftId(undefined);
    }

    onOpenChannelToolDraft?.(draft);
  };
  const handleOpenWorkflowDraft = (workflowDraftId?: string) => {
    setPendingWorkflowBuilderDraftId(workflowDraftId);
    onOpenChannelToolDraft?.('workflow');
  };
  const handleOpenProjectChannel = (channelId: string, tab: ChannelWorkspaceTabKey = 'canvas') => {
    handleChannelSelect(channelId);
    handleChannelTabSelect(tab);
  };
  const handleCreateProjectRetrospectiveDocument = (draft: ProjectRetrospectiveNoteDraft) => {
    const placement = draft.documentPlacement;

    if (!placement) {
      return;
    }

    const now = new Date().toISOString();
    const actorId = channelActor?.id ?? 'member-pmo';
    const documentSourceRef =
      draft.sourceRefs.find((sourceRef) => sourceRef.startsWith('project-retrospective-document:')) ??
      `project-retrospective-document:${placement.channelId}`;
    const existingCanvas = snapshotState.channelCanvases.find(
      (canvas) => canvas.channelId === placement.channelId && canvas.sourceRefs.includes(documentSourceRef),
    );
    const canvasId =
      existingCanvas?.id ??
      `canvas-${placement.channelId}-post-launch-review-${normalizeProjectRetrospectiveDocumentIdPart(
        placement.documentTitle,
      )}`;
    const blockId = `canvas-block-${canvasId}-agent-draft`;
    const sourceRefs = Array.from(new Set([...draft.sourceRefs, documentSourceRef, `channel:${placement.channelId}`]));
    const nextCanvas: ChannelCanvas = {
      ...(existingCanvas ?? {
        channelId: placement.channelId,
        createdAt: now,
        createdBy: actorId,
        id: canvasId,
        purpose: 'post_launch_review',
        status: 'active',
      }),
      directoryPath: ['频道文档', '复盘记录'],
      sourceRefs: Array.from(new Set([...(existingCanvas?.sourceRefs ?? []), ...sourceRefs])),
      title: placement.documentTitle,
      updatedAt: now,
      updatedBy: actorId,
    };
    const nextBlock: ChannelCanvasBlock = {
      body: draft.body,
      canvasId,
      channelId: placement.channelId,
      createdAt: now,
      createdBy: actorId,
      id: blockId,
      kind: 'note',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order: 1,
      sourceRefs: Array.from(new Set([...sourceRefs, `canvas:${canvasId}`])),
      title: '项目管理 Agent 初步复盘材料',
      updatedAt: now,
    };

    snapshotState.setChannelCanvases((current) => [
      nextCanvas,
      ...current.filter((canvas) => canvas.id !== canvasId),
    ]);
    snapshotState.setChannelCanvasBlocks((current) => [
      nextBlock,
      ...current.filter((block) => block.id !== blockId),
    ]);
    setPendingChannelCanvasFocusCanvasId(canvasId);
    setPendingChannelCanvasFocusBlockId(blockId);
    handleChannelSelect(placement.channelId);
    handleChannelTabSelect('canvas');
  };
  const channelNotificationLevel =
    snapshotState.userChannelPreferences[channelWorkspace.channel.id]?.notificationLevel ?? 'all';
  const channelNotificationKeywords =
    snapshotState.userChannelPreferences[channelWorkspace.channel.id]?.notificationKeywords ?? [];
  const handleUpdateChannelNotificationPreference = async (input: {
    notificationKeywords: string[];
    notificationLevel: ChannelNotificationLevel;
  }) => {
    if (!workflowDraftActor) {
      return '当前频道缺少可用操作者，无法保存通知偏好。';
    }

    if (commandApi) {
      const response = await commandApi.updateChannelNotificationPreference(channelWorkspace.channel.id, {
        actorId: workflowDraftActor.id,
        notificationKeywords: input.notificationKeywords,
        notificationLevel: input.notificationLevel,
      });
      snapshotState.applySnapshotToState(response.snapshot);
      return undefined;
    }

    snapshotState.setUserChannelPreferences((current) => ({
      ...current,
      [channelWorkspace.channel.id]: {
        ...(current[channelWorkspace.channel.id] ?? {
          channelId: channelWorkspace.channel.id,
          isFollowed: false,
          isJoined: true,
          isPinned: false,
        }),
        channelId: channelWorkspace.channel.id,
        notificationKeywords: input.notificationKeywords,
        notificationLevel: input.notificationLevel,
      },
    }));
    return undefined;
  };
  const handleSubmitAgentHubHumanInput =
    commandApi && workflowDraftActor && canUseBackendWrites
      ? async (submission: { comment?: string; decision: 'approve' | 'reject'; executionId: string }) => {
          const response = await commandApi.submitAgentHubHumanInput(submission.executionId, {
            actorId: workflowDraftActor.id,
            comment: submission.comment,
            decision: submission.decision,
          });
          snapshotState.applySnapshotToState(response.snapshot);

          return {
            receiptId: response.receipt?.id,
            statusLabel: submission.decision === 'approve' ? '已提交批准' : '已提交拒绝',
          };
        }
      : undefined;
  const handleSaveWorkflowDraft =
    workflowDraftActor
      ? async (draft: {
          executionPermissions?: ChannelWorkflowDraft['executionPermissions'];
          schedule?: ChannelWorkflowScheduleConfig;
          scope?: ChannelWorkflowDraft['scope'];
          sourceRefs?: string[];
          status?: ChannelWorkflowDraft['status'];
          stepDetails?: ChannelWorkflowStepDetail[];
          steps: string[];
          title?: string;
          trigger: string;
        }) => {
          if (commandApi && canUseBackendWrites) {
            const response = await commandApi.saveChannelWorkflowDraft(channelWorkspace.channel.id, {
              actorId: workflowDraftActor.id,
              ...(draft.executionPermissions ? { executionPermissions: draft.executionPermissions } : {}),
              ...(draft.schedule ? { schedule: draft.schedule } : {}),
              ...(draft.scope ? { scope: draft.scope } : {}),
              ...(draft.sourceRefs ? { sourceRefs: draft.sourceRefs } : {}),
              status: draft.status,
              stepDetails: draft.stepDetails,
              steps: draft.steps,
              title: draft.title,
              trigger: draft.trigger,
            });
            snapshotState.applySnapshotToState(response.snapshot);
            return;
          }

          const result = buildChannelWorkflowDraftSave({
            actor: workflowDraftActor,
            channel: channelWorkspace.channel,
            existingDrafts: snapshotState.channelWorkflowDrafts.filter(
              (candidate) => candidate.channelId === channelWorkspace.channel.id,
            ),
            executionPermissions: draft.executionPermissions,
            schedule: draft.schedule,
            scope: draft.scope,
            sourceRefs: draft.sourceRefs,
            status: draft.status,
            stepDetails: draft.stepDetails,
            steps: draft.steps,
            title: draft.title,
            trigger: draft.trigger,
          });
          snapshotState.setChannelWorkflowDrafts((current) => [
            result.draft,
            ...current.filter((candidate) => candidate.id !== result.draft.id),
          ]);
          snapshotState.setAuditEvents((current) =>
            [result.auditEvent, ...current.filter((event) => event.id !== result.auditEvent.id)].slice(0, 8),
          );
        }
      : undefined;
  const handleGenerateWorkflowCandidate =
    commandApi && workflowDraftActor
      ? async (input: { prompt: string; sourceRefs: string[] }) => {
          const response = await commandApi.generateChannelWorkflowDraftCandidate(channelWorkspace.channel.id, {
            actorId: workflowDraftActor.id,
            prompt: input.prompt,
            sourceRefs: input.sourceRefs,
          });
          snapshotState.applySnapshotToState(response.snapshot);

          return response.candidate;
        }
      : undefined;
  const handleRecordWorkflowRun =
    commandApi && workflowDraftActor
      ? async (
          draftId: string,
          status: ChannelWorkflowRunStatus = 'complete',
          inputVariables?: Record<string, string>,
        ) => {
          const response = await commandApi.recordChannelWorkflowRun(channelWorkspace.channel.id, draftId, {
            actorId: workflowDraftActor.id,
            ...(inputVariables ? { inputVariables } : {}),
            status,
          });
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleRunWorkflowLink =
    commandApi && workflowDraftActor
      ? async (draftId: string) => {
          const response = await commandApi.runChannelWorkflowLink(channelWorkspace.channel.id, draftId, {
            actorId: workflowDraftActor.id,
            sourceRefs: [`channel:${channelWorkspace.channel.id}`, `channel-workflow-draft:${draftId}`],
          });
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleRetryWorkflowRun =
    commandApi && workflowDraftActor
      ? async (runId: string) => {
          const response = await commandApi.retryChannelWorkflowRun(channelWorkspace.channel.id, runId, {
            actorId: workflowDraftActor.id,
          });
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleRunWorkflowAgentStep =
    commandApi && workflowDraftActor
      ? async (runId: string, stepId: string) => {
          const response = await commandApi.runChannelWorkflowAgentStep(channelWorkspace.channel.id, runId, {
            actorId: workflowDraftActor.id,
            kind: 'discussion_intervention',
            stepId,
          });
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleDecideWorkflowCheckpoint =
    commandApi && workflowDraftActor
      ? async (
          runId: string,
          checkpointId: string,
          input: {
            comment?: string;
            decision: 'approved' | 'needs_changes' | 'rejected';
            editedPayloadRefs?: string[];
            selectedActionSuggestionIds?: string[];
          },
        ) => {
          const response = await commandApi.decideChannelWorkflowCheckpoint(
            channelWorkspace.channel.id,
            runId,
            checkpointId,
            {
              actorId: workflowDraftActor.id,
              comment: input.comment,
              decision: input.decision,
              editedPayloadRefs: input.editedPayloadRefs,
              selectedActionSuggestionIds: input.selectedActionSuggestionIds,
            },
          );
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleCollectWorkflowAgentEvaluation =
    commandApi && workflowDraftActor
      ? async (
          runId: string,
          input: {
            agentRunId: string;
            critique?: string;
            improvementSuggestion?: string;
            rating?: string;
            recommendation?: string;
          },
        ) => {
          const response = await commandApi.collectChannelWorkflowAgentEvaluation(
            channelWorkspace.channel.id,
            runId,
            {
              actorId: workflowDraftActor.id,
              agentRunId: input.agentRunId,
              critique: input.critique,
              improvementSuggestion: input.improvementSuggestion,
              rating: input.rating,
              recommendation: input.recommendation,
            },
          );
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;
  const handleSubmitWorkflowFormResponse =
    commandApi && workflowDraftActor
      ? async (
          runId: string,
          input: {
            answers: Array<{
              questionId: string;
              value: string;
            }>;
            stepId?: string;
          },
        ) => {
          const response = await commandApi.submitChannelWorkflowFormResponse(channelWorkspace.channel.id, runId, {
            actorId: workflowDraftActor.id,
            answers: input.answers,
            stepId: input.stepId,
          });
          snapshotState.applySnapshotToState(response.snapshot);
        }
      : undefined;

  if (activeChannelToolDraft === 'workflow') {
    return (
      <SlackWorkflowBuilderWorkspace
        activeCanvasCount={channelWorkspace.canvases.length}
        activeListCount={channelWorkspace.lists.length}
        agentRuntimeRuns={snapshotState.agentRuntimeRuns}
        auditEvents={snapshotState.auditEvents}
        channelId={channelWorkspace.channel.id}
        channelMembers={channelWorkspace.participants}
        channelName={getChannelNavigationLabel(channelWorkspace.channel)}
        currentActorId={workflowDraftActor?.id}
        initialWorkflowDraftId={pendingWorkflowBuilderDraftId}
        key={pendingWorkflowBuilderDraftId ?? `${channelWorkspace.channel.id}:new-workflow`}
        workflowOutboxItems={snapshotState.workflowOutboxItems}
        workflowDrafts={workflowDrafts}
        workflowRuns={workflowRuns}
        onClose={handleCloseChannelToolDraft}
        onCollectAgentEvaluation={handleCollectWorkflowAgentEvaluation}
        onDecideCheckpoint={handleDecideWorkflowCheckpoint}
        onGenerateWorkflowCandidate={handleGenerateWorkflowCandidate}
        onRecordRun={handleRecordWorkflowRun}
        onRetryRun={handleRetryWorkflowRun}
        onRunWorkflowLink={handleRunWorkflowLink}
        onRunAgentStep={handleRunWorkflowAgentStep}
        onSubmitFormResponse={handleSubmitWorkflowFormResponse}
        onSaveDraft={handleSaveWorkflowDraft}
      />
    );
  }

  return (
    <>
    <ChannelsView
      activeTab={activeChannelTab}
      activeLifecycleStage={activeChannelLifecycleStage}
      activeSmartLink={activeChannelSmartLink}
      actions={actions}
      activeToolDraft={activeChannelToolDraft}
      documentAgentApi={documentAgentApi as ComponentProps<typeof ChannelsView>['documentAgentApi']}
      documentOfflineSync={runtimeActions.offlineSync}
      ideaCandidate={channelIdeaCandidate}
      knowledgeCandidates={knowledgeCandidates}
      knowledgePacket={channelKnowledgePacket}
      externalScanDigest={channelExternalScanDigest}
      externalScannerJobs={channelExternalScannerJobs}
      externalSources={channelExternalSources}
      governancePolicy={channelGovernancePolicy}
      ideaCandidateFeedbackCounts={
        channelIdeaCandidateFeedbackCounts[channelIdeaCandidate.id] ?? emptyIdeaCandidateFeedbackCounts
      }
      learningReview={learningLoopReview}
      managedAgents={managedAgents}
      signalLinkedChannelThreadSummaries={signalLinkedChannelThreadSummaries}
      signalLinkedChannelMessageIds={signalLinkedChannelMessageIds}
      channelNotificationKeywords={channelNotificationKeywords}
      channelNotificationLevel={channelNotificationLevel}
      channelMemberDirectory={snapshotState.channelMemberRows}
      allChannelMessages={snapshotState.channelMessageRows}
      key={channelWorkspace.channel.id}
      currentActorId={channelActor?.id ?? ''}
      contextSignals={snapshotState.contextSignals}
      contextSnapshots={snapshotState.contextSnapshots}
      documentCanvasWidth={snapshotState.documentCanvasWidth}
      onToggleDocumentCanvasWidth={() =>
        snapshotState.setDocumentCanvasWidth((current) => getNextChannelCanvasDocumentWidthKey(current))
      }
      setActiveSmartLink={handleChannelSmartLinkChange}
      summary={channelSummary}
      workspace={channelWorkspace}
      onAddAiRole={handleAddChannelAiRole}
      onCreateCanvas={handleCreateChannelCanvas}
      onCreateCanvasFromTemplate={handleCreateChannelCanvasFromTemplate}
      onCreateBrdSectionBlockFromMessage={handleCreateBrdSectionBlockFromMessage}
      onCreateCanvasBlockFromDiscussion={handleCreateCanvasBlockFromDiscussion}
      onCreateCanvasBlockFromMessage={handleCreateCanvasBlockFromMessage}
      onCreateCanvasBlockFromThread={handleCreateCanvasBlockFromThread}
      onCreateDailyDiff={handleCreateChannelDailyDiff}
      onCreateDiscussion={handleCreateChannelDiscussion}
      onCreateExperimentListItem={handleCreateExperimentListItemFromMessage}
      onCreateExperimentListItemFromThread={handleCreateExperimentListItemFromThread}
      onCreateExternalSource={handleCreateChannelExternalSource}
      onCreateHuddleNote={handleCreateHuddleNote}
      onCreateCanvasBlock={handleCreateChannelCanvasBlock}
      onCreateList={handleCreateChannelList}
      onCreateListItem={handleCreateChannelListItem}
      onCopyCanvas={handleCopyChannelCanvas}
      onDeleteCanvas={handleDeleteChannelCanvas}
      onDeleteCanvasBlock={handleDeleteChannelCanvasBlock}
      onDeleteListItem={handleDeleteChannelListItem}
      onDeleteMessage={handleDeleteChannelMessage}
      onCreateThread={handleCreateChannelThread}
      onDecideInvitation={handleDecideChannelInvitation}
      onEditMessage={handleEditChannelMessage}
      onEvaluateAgentOutput={handleEvaluateChannelAgentOutput}
      onExecuteWorkflowCommand={handleExecuteChannelWorkflowCommand}
      onInviteMember={handleInviteChannelMember}
      onMarkMessageAsSignal={handleMarkChannelMessageAsSignal}
      onMarkThreadAsSignal={handleMarkChannelThreadAsSignal}
      onOpenCanvasArtifact={(canvasId) => {
        setPendingChannelCanvasFocusCanvasId(canvasId);
        handleChannelTabSelect('canvas');
      }}
      onOpenListItemArtifact={(itemId) => {
        setPendingChannelListFocusItemId(itemId);
        handleChannelTabSelect('lists');
      }}
      onOpenProjectChannel={handleOpenProjectChannel}
      onOpenProjectManagementPriority={onOpenProjectManagementPriority}
      onAppendAuditEvent={(event) =>
        snapshotState.setAuditEvents((current) =>
          [event, ...current.filter((candidate) => candidate.id !== event.id)].slice(0, 8),
        )
      }
      onCreateProjectRetrospectiveDocument={handleCreateProjectRetrospectiveDocument}
      onPersistProjectKnowledgeReturn={handlePersistProjectKnowledgeReturn}
      onPinMessage={handlePinChannelMessage}
      onExecuteCanvasActionPacketDownstream={handleExecuteChannelCanvasActionPacketDownstream}
      onRecordCanvasActionPacketDecision={handleRecordChannelCanvasActionPacketDecision}
      onRecordCanvasAgentDraftApplied={handleRecordChannelCanvasAgentDraftApplied}
      onRecordCanvasExported={handleRecordChannelCanvasExported}
      onRecordCanvasRecent={handleRecordChannelCanvasRecent}
      onResolveOntoCoreRefs={cognitiveOsResourceApi?.resolveOntoCoreRefs}
      onToggleCanvasDefault={handleToggleChannelCanvasDefault}
      onToggleCanvasFavorite={handleToggleChannelCanvasFavorite}
      onToggleCanvasPin={handleToggleChannelCanvasPin}
      onQueueExternalScanJob={handleQueueChannelExternalScanJob}
      onRecommendAgent={handleRecommendChannelAgent}
      onReadThread={handleMarkChannelThreadRead}
      onToggleThreadFollow={handleToggleChannelThreadFollow}
      onPromoteApprovedActionToIdea={handlePromoteApprovedActionToIdea}
      onPromoteDailyDiffAction={handlePromoteDailyDiffAction}
      onQueueWorkflowTemplate={handleQueueWorkflowTemplateIntent}
      onProjectPriorityModelChange={onProjectPriorityModelChange}
      onEnsureProjectRequirementList={onEnsureProjectRequirementList}
      onUpsertProjectInitiationSnapshot={onUpsertProjectInitiationSnapshot}
      onRemoveMember={handleRemoveChannelMember}
      onCloseToolDraft={handleCloseChannelToolDraft}
      onOpenToolDraft={handleOpenChannelToolDraft}
      onOpenWorkflowDraft={handleOpenWorkflowDraft}
      onSelectTab={handleChannelTabSelect}
      onReviewIdeaCandidate={handleChannelIdeaCandidateReview}
      onReviewKnowledgePacket={handleChannelKnowledgePacketReview}
      onSendMessage={handleChannelMessageSend}
      onSubmitAgentHubHumanInput={handleSubmitAgentHubHumanInput}
      onTriggerAgentHubMessageShortcut={
        canUseBackendWrites
          ? async (message, prompt) => {
              const response = await handleTriggerAgentHubMessageShortcut(message, prompt);

              return {
                executionId: response?.agentHubTrigger?.executionId,
                receiptId: response?.agentHubTrigger?.receipt?.id,
                statusLabel: response?.agentHubTrigger?.mode === 'local' ? '本地 Agent 已接收' : 'AgentHub 已接收',
              };
            }
          : undefined
      }
      onSuggestAgentImprovement={handleSuggestChannelAgentImprovement}
      onRecordIdeaCandidateFeedback={handleIdeaCandidateFeedback}
      onToggleMessageReaction={handleToggleChannelMessageReaction}
      onToggleMessageLater={(message) => handleToggleChannelMessageUserFlag(message, 'laterByUserIds')}
      onVoteMessagePoll={handleVoteChannelMessagePoll}
      onCastInitiationReviewVote={handleCastProjectInitiationReviewVote}
      onToggleMessageSaved={(message) => handleToggleChannelMessageUserFlag(message, 'savedByUserIds')}
      onUpdateChannelNotificationPreference={handleUpdateChannelNotificationPreference}
      onUpdateCanvas={handleUpdateChannelCanvas}
      onUpdateCanvasBlock={handleUpdateChannelCanvasBlock}
      onUpdateList={handleUpdateChannelList}
      onUpdateListItem={handleUpdateChannelListItem}
      onUpdateMemberRole={handleUpdateChannelMemberRole}
      pendingCanvasFocusCanvasId={pendingChannelCanvasFocusCanvasId}
      pendingCanvasFocusBlockId={pendingChannelCanvasFocusBlockId}
      pendingListFocusListId={pendingChannelListFocusListId}
      pendingListFocusItemId={pendingChannelListFocusItemId}
      pendingComposerDraft={pendingComposerDraft}
      pendingThreadRootMessageId={pendingThreadRootMessageId}
      projectChannelListItems={snapshotState.channelListItems}
      projectChannelLists={snapshotState.channelLists}
      projectInitiationSnapshots={projectInitiationSnapshots}
      projectManagementScenario={projectManagementScenario}
      projectManagementSelectedProjectId={projectManagementSelectedProjectId}
      projectPriorityModelId={projectPriorityModelId}
      projectPriorityRankedItems={projectPriorityRankedItems}
      strategyLiveOpportunities={snapshotState.opportunityRows}
      strategyLiveIdeas={snapshotState.ideaRows}
      onProjectManagementScenarioChange={onProjectManagementScenarioChange}
      onProjectManagementSelectedProjectIdChange={onProjectManagementSelectedProjectIdChange}
      workflowDrafts={workflowDrafts}
      workflowOutboxItems={snapshotState.workflowOutboxItems}
      workflowRuns={workflowRuns}
      workflowTemplates={workflowTemplateRegistry}
      onCanvasBlockFocusSettled={(blockId) => {
        setPendingChannelCanvasFocusBlockId((current) => (current === blockId ? undefined : current));
      }}
      onCanvasFocusSettled={(canvasId) => {
        setPendingChannelCanvasFocusCanvasId((current) => (current === canvasId ? undefined : current));
      }}
      onComposerDraftSettled={onComposerDraftSettled}
      onListFocusListSettled={(listId) => {
        setPendingChannelListFocusListId((current) => (current === listId ? undefined : current));
      }}
      onListFocusSettled={(itemId) => {
        setPendingChannelListFocusItemId((current) => (current === itemId ? undefined : current));
      }}
      onThreadFocusSettled={onThreadFocusSettled}
      showTabbar
    />
    {/* 「全部 AI 建议」跨频道常驻入口：浮在 ChannelsView（key={channel.id}）之外，切频道不重挂。 */}
    <ProjectAiHintDigestDock
      onOpenEntry={(entry) => {
        onOpenProjectManagementPriority?.();
        onProjectManagementScenarioChange?.(entry.hint.scenarioKey as ProjectManagementScenarioKey);
      }}
    />
    </>
  );
}

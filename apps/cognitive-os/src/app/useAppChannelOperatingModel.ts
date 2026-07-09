import { useMemo } from 'react';

import { p0LifecycleViews } from './appNavigationModel';
import { buildChannelAttentionRail } from '../domain/channelAttention';
import {
  buildChannelDailyInsight,
  buildExternalScanDigest,
} from '../domain/channelInsights';
import { buildOpportunityLifecycleSpine } from '../domain/opportunityLifecycle';
import { selectRetrospectiveLearningSignals } from '../domain/projectKnowledgeReturn';
import {
  buildChannelGovernancePolicy,
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
} from '../domain/selectors';
import type {
  ActionItem,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelThread,
  CognitiveDiff,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ReviewKnowledgeIntakePackage,
  Signal,
  Topic,
  WorkOrderLearningEntry,
} from '../domain/types';
import type { UserChannelPreference, WorkspaceViewKey } from '../domain/workspaceNavigation';

export function useAppChannelOperatingModel({
  actions,
  activeView,
  activeWorkflowIdea,
  channelCanvasBlocks,
  channelCanvases,
  channelDiscussions,
  channelHuddleNotes,
  channelIdeaCandidateStatuses,
  channelKnowledgePacketStatuses,
  channelListItems,
  channelLists,
  channelMemberRows,
  channelMessageRows,
  channelPinnedItems,
  channelRows,
  channelScopedIdeas,
  channelThreads,
  cognitiveDiffRows,
  connectorJob,
  connectorReceipt,
  effectivePostLaunchAnalysis,
  effectivePostLaunchReviewSession,
  effectiveProductionStatusRecord,
  effectiveReviewKnowledgeIntakePackage,
  externalInformationScanRunRows,
  externalInformationSourceRows,
  externalScannerJobRows,
  ideaResearchDossier,
  ideaRows,
  knowledgeCandidates,
  projectHandoff,
  projectPackage,
  productionWorkOrders,
  selectedChannel,
  signalRows,
  topicRows,
  userChannelPreferences,
  workOrderLearningEntries,
}: {
  actions: ActionItem[];
  activeView: WorkspaceViewKey;
  activeWorkflowIdea: IdeaRecord;
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelCanvases: ChannelCanvas[];
  channelDiscussions: ChannelDiscussion[];
  channelHuddleNotes: ChannelHuddleNote[];
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  channelListItems: ChannelListItem[];
  channelLists: ChannelList[];
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  channelPinnedItems: ChannelPinnedItem[];
  channelRows: Channel[];
  channelScopedIdeas: IdeaRecord[];
  channelThreads: ChannelThread[];
  cognitiveDiffRows: CognitiveDiff[];
  connectorJob?: ProjectManagementConnectorJob;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  effectivePostLaunchAnalysis: PostLaunchAnalysisModel;
  effectivePostLaunchReviewSession: PostLaunchReviewSession;
  effectiveProductionStatusRecord: ProductionSystemStatusRecord;
  effectiveReviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  externalInformationScanRunRows: ExternalInformationScanRun[];
  externalInformationSourceRows: ExternalInformationSource[];
  externalScannerJobRows: ExternalScannerJob[];
  ideaResearchDossier: IdeaResearchDossier;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  projectHandoff: ProjectHandoffPayload;
  projectPackage: ProjectInitiationPackage;
  productionWorkOrders: ProductionWorkOrder[];
  selectedChannel: Channel;
  signalRows: Signal[];
  topicRows: Topic[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  workOrderLearningEntries: WorkOrderLearningEntry[];
}) {
  const signalLinkedChannelMessageIds = useMemo(
    () =>
      new Set(
        signalRows
          .filter((signal) => signal.sourceRef.type === 'channel_message')
          .map((signal) => signal.sourceRef.id),
      ),
    [signalRows],
  );
  const signalLinkedChannelThreadSummaries = useMemo(
    () =>
      signalRows
        .filter((signal) => signal.sourceRef.type === 'channel_thread')
        .map((signal) => ({
          id: signal.id,
          status: signal.status,
          threadId: signal.sourceRef.id,
          title: signal.title,
        })),
    [signalRows],
  );
  const channelWorkspace = buildChannelWorkspace(
    selectedChannel,
    channelMemberRows,
    channelMessageRows,
    topicRows,
    cognitiveDiffRows,
    actions,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
  );
  const channelActor =
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
  const channelAttentionRail = buildChannelAttentionRail({
    actions,
    actorId: channelActor?.id ?? '',
    channels: channelRows,
    discussions: channelDiscussions,
    preferences: userChannelPreferences,
    threads: channelThreads,
  });
  const channelSummary = buildChannelSummarySnapshot(channelWorkspace, ideaRows, knowledgeCandidates);
  const generatedChannelKnowledgePacket = buildChannelKnowledgePacket(
    channelWorkspace,
    channelSummary,
    ideaRows,
    knowledgeCandidates,
  );
  const channelKnowledgePacket: ChannelKnowledgePacket = {
    ...generatedChannelKnowledgePacket,
    reviewStatus:
      channelKnowledgePacketStatuses[generatedChannelKnowledgePacket.id] ?? generatedChannelKnowledgePacket.reviewStatus,
  };
  const generatedChannelIdeaCandidate = buildChannelIdeaCandidate(
    channelWorkspace,
    channelSummary,
    channelKnowledgePacket,
  );
  const channelIdeaCandidateStatus =
    channelIdeaCandidateStatuses[generatedChannelIdeaCandidate.id] ?? generatedChannelIdeaCandidate.reviewStatus;
  const channelIdeaCandidate: ChannelIdeaCandidate = {
    ...generatedChannelIdeaCandidate,
    reviewStatus: channelIdeaCandidateStatus,
    idea: {
      ...generatedChannelIdeaCandidate.idea,
      status:
        channelIdeaCandidateStatus === 'accepted_for_research'
          ? 'Researching'
          : channelIdeaCandidateStatus === 'rejected'
            ? 'Rejected'
            : generatedChannelIdeaCandidate.idea.status,
    },
  };
  const channelGovernancePolicy = buildChannelGovernancePolicy(channelWorkspace, channelKnowledgePacket);
  const channelExternalScanDigest = buildExternalScanDigest({
    channelId: selectedChannel.id,
    sources: externalInformationSourceRows,
    scanRuns: externalInformationScanRunRows,
  });
  const channelDailyInsightForSpine = buildChannelDailyInsight({
    candidate: channelIdeaCandidate,
    externalDigest: channelExternalScanDigest,
    externalSignals: channelExternalScanDigest.signals,
    now: channelSummary.updatedAt,
    retrospectiveLearnings: selectRetrospectiveLearningSignals(knowledgeCandidates, {
      channelId: selectedChannel.id,
    }),
    summary: channelSummary,
    workspace: channelWorkspace,
  });
  const opportunityLifecycleSpine = buildOpportunityLifecycleSpine({
    connectorJob,
    connectorReceipt,
    dailyInsight: channelDailyInsightForSpine,
    handoff: projectHandoff,
    idea: activeWorkflowIdea,
    learningEntries: workOrderLearningEntries,
    postLaunchAnalysis: effectivePostLaunchAnalysis,
    productionStatusRecord: effectiveProductionStatusRecord,
    projectPackage,
    researchDossier: ideaResearchDossier,
    reviewKnowledgeIntakePackage: effectiveReviewKnowledgeIntakePackage,
    reviewSession: effectivePostLaunchReviewSession,
    workOrders: productionWorkOrders,
  });
  const shouldShowOpportunityLifecycleSpine = p0LifecycleViews.includes(activeView) && channelScopedIdeas.length > 0;
  const channelExternalSources = externalInformationSourceRows.filter((source) => source.channelId === selectedChannel.id);
  const channelExternalScannerJobs = externalScannerJobRows.filter((job) => job.channelId === selectedChannel.id);

  return {
    channelActor,
    channelAttentionRail,
    channelExternalScanDigest,
    channelExternalScannerJobs,
    channelExternalSources,
    channelGovernancePolicy,
    channelIdeaCandidate,
    channelKnowledgePacket,
    channelSummary,
    channelWorkspace,
    opportunityLifecycleSpine,
    shouldShowOpportunityLifecycleSpine,
    signalLinkedChannelMessageIds,
    signalLinkedChannelThreadSummaries,
  };
}

import type { CognitiveOsSnapshot } from './mockApi';
import {
  buildLearningLoopReview,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionPipeline,
  buildProductionSystemStatusRecord,
  buildProductionWorkOrders,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildWorkOrderLearningEntries,
} from './selectors';
import type {
  IdeaRecord,
  PostLaunchReviewSession,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
} from './types';

export interface ChannelOpportunityObjectIndex {
  channelId: string;
  channelName: string;
  targetSystem: ProjectManagementTargetSystem;
  ideas: IdeaRecord[];
  projectPackages: ProjectInitiationPackage[];
  handoffPayloads: ProjectHandoffPayload[];
  reviewSessions: PostLaunchReviewSession[];
}

const buildProjectPackageForIdea = (
  snapshot: CognitiveOsSnapshot,
  idea: IdeaRecord,
): ProjectInitiationPackage => {
  const draftPackage = buildProjectInitiationPackage(idea);

  return {
    ...draftPackage,
    status: snapshot.projectStatuses[idea.id] ?? draftPackage.status,
  };
};

const buildHandoffForPackage = (
  snapshot: CognitiveOsSnapshot,
  projectPackage: ProjectInitiationPackage,
  targetSystem: ProjectManagementTargetSystem,
) => {
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const handoffKey = `${projectPackage.ideaId}:${targetSystem}`;

  return {
    ...handoff,
    status: snapshot.handoffStatuses[handoffKey] ?? handoff.status,
    blockedReason: snapshot.handoffStatuses[handoffKey] === 'sent' ? undefined : handoff.blockedReason,
  };
};

const buildReviewSessionForPackage = (
  snapshot: CognitiveOsSnapshot,
  projectPackage: ProjectInitiationPackage,
) => {
  const pipeline = buildProductionPipeline(projectPackage);
  const workOrders = buildProductionWorkOrders(pipeline).map(
    (workOrder) => snapshot.workOrderOverrides[workOrder.id] ?? workOrder,
  );
  const learningEntries = buildWorkOrderLearningEntries(workOrders).map(
    (entry) => snapshot.learningEntryOverrides[entry.id] ?? entry,
  );
  const learningReview = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
  const productionStatus = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
  const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);

  return buildPostLaunchReviewSession(projectPackage, analysis, learningReview);
};

export function buildChannelObjectIndex(
  snapshot: CognitiveOsSnapshot,
  channelId: string,
  targetSystem: ProjectManagementTargetSystem,
): ChannelOpportunityObjectIndex {
  const channel = snapshot.channels.find((item) => item.id === channelId);
  const ideas = snapshot.ideas.filter((idea) => idea.sourceChannelId === channelId);
  const projectPackages = ideas.map((idea) => buildProjectPackageForIdea(snapshot, idea));

  return {
    channelId,
    channelName: channel?.name ?? channelId,
    targetSystem,
    ideas,
    projectPackages,
    handoffPayloads: projectPackages.map((projectPackage) =>
      buildHandoffForPackage(snapshot, projectPackage, targetSystem),
    ),
    reviewSessions: projectPackages.map((projectPackage) => buildReviewSessionForPackage(snapshot, projectPackage)),
  };
}

export function buildChannelObjectIndexes(
  snapshot: CognitiveOsSnapshot,
  targetSystem: ProjectManagementTargetSystem,
): ChannelOpportunityObjectIndex[] {
  return snapshot.channels.map((channel) => buildChannelObjectIndex(snapshot, channel.id, targetSystem));
}

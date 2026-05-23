import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildChannelDailyInsight,
  buildExternalScanDigest,
} from './channelInsights';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildIdeaResearchDossier,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionPipeline,
  buildProductionSystemStatusRecord,
  buildProductionWorkOrders,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildReviewKnowledgeIntakePackage,
  buildWorkOrderLearningEntries,
} from './selectors';
import { buildOpportunityLifecycleSpine } from './opportunityLifecycle';
import type {
  IdeaRecord,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProductionWorkOrder,
  WorkOrderLearningEntry,
} from './types';

const buildFixture = (ideaPatch: Partial<IdeaRecord> = {}) => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T00:00:00.000Z');
  const baseIdea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
  const idea: IdeaRecord = {
    ...baseIdea,
    ...ideaPatch,
  };
  const channel = snapshot.channels.find((item) => item.id === idea.sourceChannelId) ?? snapshot.channels[0];
  const workspace = buildChannelWorkspace(
    channel,
    snapshot.channelMembers,
    snapshot.channelMessages,
    snapshot.topics,
    snapshot.cognitiveDiffs,
    snapshot.actions,
  );
  const channelSummary = buildChannelSummarySnapshot(
    workspace,
    snapshot.ideas,
    snapshot.knowledgeCandidates,
    '2026-05-22T00:00:00.000Z',
  );
  const knowledgePacket = buildChannelKnowledgePacket(
    workspace,
    channelSummary,
    snapshot.ideas,
    snapshot.knowledgeCandidates,
    '2026-05-22T00:00:00.000Z',
  );
  const ideaCandidate = buildChannelIdeaCandidate(
    workspace,
    channelSummary,
    knowledgePacket,
    '2026-05-22T00:00:00.000Z',
  );
  const externalDigest = buildExternalScanDigest({
    channelId: channel.id,
    scanRuns: snapshot.externalInformationScanRuns,
    sources: snapshot.externalInformationSources,
  });
  const dailyInsight = buildChannelDailyInsight({
    candidate: ideaCandidate,
    externalDigest,
    externalSignals: externalDigest.signals,
    now: channelSummary.updatedAt,
    summary: channelSummary,
    workspace,
  });
  const researchDossier = buildIdeaResearchDossier(
    idea,
    snapshot.cognitiveDiffs,
    snapshot.knowledgeCandidates,
    '2026-05-22T00:00:00.000Z',
  );
  const projectPackage = buildProjectInitiationPackage(idea);
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const workOrders = buildProductionWorkOrders(pipeline);
  const productionStatusRecord = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
  const learningEntries = buildWorkOrderLearningEntries(workOrders);
  const learningReview = {
    id: `learning-loop-${pipeline.id}`,
    projectTitle: projectPackage.summary.title,
    status: 'collecting' as const,
    healthScore: 0,
    totalLearningEntries: learningEntries.length,
    syncedLearningEntries: 0,
    narrative: '等待生产工单完成。',
    metricSignals: [],
    signals: [],
    suggestedActions: [],
    knowledgeSync: {
      status: 'not_started' as const,
      readyCount: 0,
      syncedCount: 0,
      targetZones: [],
    },
    failurePatterns: [],
    reusablePatterns: [],
  };
  const postLaunchAnalysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatusRecord);
  const reviewSession = buildPostLaunchReviewSession(projectPackage, postLaunchAnalysis, learningReview);
  const reviewKnowledgeIntakePackage = buildReviewKnowledgeIntakePackage(
    reviewSession,
    postLaunchAnalysis,
    learningEntries,
  );

  return {
    dailyInsight,
    handoff,
    idea,
    learningEntries,
    postLaunchAnalysis,
    productionStatusRecord,
    projectPackage,
    researchDossier,
    reviewKnowledgeIntakePackage,
    reviewSession,
    workOrders,
  };
};

const approvePackage = (projectPackage: ProjectInitiationPackage): ProjectInitiationPackage => ({
  ...projectPackage,
  status: 'approved',
});

const acceptedReceipt: ProjectManagementConnectorReceipt = {
  id: 'receipt-p0',
  adapterPayloadId: 'adapter-p0',
  attempt: 1,
  externalDocumentIds: [
    { externalKey: 'page', externalId: 'PAGE-1' },
    { externalKey: 'requirement', externalId: 'REQ-1' },
    { externalKey: 'design', externalId: 'DESIGN-1' },
  ],
  externalItemIds: [],
  externalProjectId: 'PLANE-P0-1',
  idempotencyKey: 'project_handoff:p0:plane',
  requestId: 'request-p0',
  status: 'accepted',
  submittedAt: '2026-05-22T00:10:00.000Z',
  targetSystem: 'plane',
};

describe('opportunity lifecycle spine', () => {
  it('starts from the Idea owner step after daily insight produces a candidate', () => {
    const fixture = buildFixture({ ownerName: undefined, status: 'Enriched Idea' });

    const spine = buildOpportunityLifecycleSpine(fixture);

    expect(spine.currentStep.key).toBe('idea');
    expect(spine.nextAction).toMatchObject({
      key: 'assign_owner',
      targetView: 'ideas',
      label: '指定 Owner',
    });
    expect(spine.steps.map((step) => [step.key, step.status])).toEqual([
      ['insight', 'completed'],
      ['idea', 'current'],
      ['research', 'pending'],
      ['package', 'pending'],
      ['handoff', 'pending'],
      ['production', 'pending'],
      ['review', 'pending'],
      ['knowledge', 'pending'],
    ]);
    expect(spine.blockers).toContain('Idea 还没有 Owner，无法稳定推进调研和立项。');
  });

  it('routes a researched Idea to the project package submission step', () => {
    const fixture = buildFixture({ status: 'Researched' });

    const spine = buildOpportunityLifecycleSpine({
      ...fixture,
      researchDossier: {
        ...fixture.researchDossier,
        status: 'completed',
      },
    });

    expect(spine.currentStep.key).toBe('package');
    expect(spine.nextAction).toMatchObject({
      key: 'submit_project_package',
      targetView: 'package',
      label: '提交立项审批',
    });
    expect(spine.steps.find((step) => step.key === 'research')?.status).toBe('completed');
    expect(spine.completedCount).toBe(3);
    expect(spine.resolvedIdeaStatus).toBe('Researched');
  });

  it('routes an approved package to project management handoff queueing', () => {
    const fixture = buildFixture({ status: 'Approved Project' });
    const projectPackage = approvePackage(fixture.projectPackage);

    const spine = buildOpportunityLifecycleSpine({
      ...fixture,
      handoff: {
        ...fixture.handoff,
        status: 'ready',
      },
      projectPackage,
      researchDossier: {
        ...fixture.researchDossier,
        status: 'completed',
      },
    });

    expect(spine.currentStep.key).toBe('handoff');
    expect(spine.nextAction).toMatchObject({
      key: 'queue_handoff',
      targetView: 'pipeline',
      label: '加入项目系统队列',
    });
    expect(spine.steps.find((step) => step.key === 'package')?.status).toBe('completed');
    expect(spine.resolvedIdeaStatus).toBe('Approved Project');
  });

  it('recognizes the closed loop after production, review, and knowledge sync are complete', () => {
    const fixture = buildFixture({ status: 'Completed' });
    const projectPackage = approvePackage(fixture.projectPackage);
    const completedWorkOrders: ProductionWorkOrder[] = fixture.workOrders.map((workOrder) => ({
      ...workOrder,
      status: 'completed',
      expectedArtifacts: workOrder.expectedArtifacts.map((artifact) => ({ ...artifact, status: 'accepted' })),
    }));
    const syncedLearningEntries: WorkOrderLearningEntry[] = buildWorkOrderLearningEntries(completedWorkOrders).map(
      (entry) => ({
        ...entry,
        syncStatus: 'synced',
      }),
    );
    const pipeline = buildProductionPipeline(projectPackage);
    const productionStatusRecord = buildProductionSystemStatusRecord(
      projectPackage,
      pipeline,
      acceptedReceipt,
      completedWorkOrders,
    );
    const postLaunchAnalysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatusRecord);
    const reviewSession = {
      ...fixture.reviewSession,
      status: 'ready_for_knowledge_intake' as const,
    };
    const reviewKnowledgeIntakePackage = buildReviewKnowledgeIntakePackage(
      reviewSession,
      postLaunchAnalysis,
      syncedLearningEntries,
    );

    const spine = buildOpportunityLifecycleSpine({
      ...fixture,
      connectorReceipt: acceptedReceipt,
      handoff: {
        ...fixture.handoff,
        status: 'sent',
      },
      learningEntries: syncedLearningEntries,
      postLaunchAnalysis,
      productionStatusRecord,
      projectPackage,
      researchDossier: {
        ...fixture.researchDossier,
        status: 'completed',
      },
      reviewKnowledgeIntakePackage,
      reviewSession,
      workOrders: completedWorkOrders,
    });

    expect(spine.currentStep.key).toBe('knowledge');
    expect(spine.nextAction).toMatchObject({
      key: 'closed_loop',
      label: '闭环完成',
    });
    expect(spine.completedCount).toBe(8);
    expect(spine.completionRatio).toBe(1);
    expect(spine.resolvedIdeaStatus).toBe('Completed');
  });

  it('uses a queued connector job as the next executable handoff action', () => {
    const fixture = buildFixture({ status: 'Approved Project' });
    const projectPackage = approvePackage(fixture.projectPackage);
    const connectorJob: ProjectManagementConnectorJob = {
      adapterPayloadId: 'adapter-p0',
      attempt: 0,
      id: 'connector-job-p0',
      idempotencyKey: 'project_handoff:p0:plane',
      maxAttempts: 3,
      nextRunAt: '2026-05-22T00:15:00.000Z',
      queuedAt: '2026-05-22T00:15:00.000Z',
      requestId: 'request-p0',
      retryable: true,
      status: 'queued',
      targetSystem: 'plane',
      updatedAt: '2026-05-22T00:15:00.000Z',
    };

    const spine = buildOpportunityLifecycleSpine({
      ...fixture,
      connectorJob,
      handoff: {
        ...fixture.handoff,
        status: 'ready',
      },
      projectPackage,
      researchDossier: {
        ...fixture.researchDossier,
        status: 'completed',
      },
    });

    expect(spine.currentStep.key).toBe('handoff');
    expect(spine.nextAction).toMatchObject({
      key: 'run_handoff',
      targetView: 'pipeline',
      label: '运行项目系统作业',
    });
  });
});

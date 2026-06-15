import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildIdeaResearchDossier,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionPipeline,
  buildProductionSystemStatusRecord,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildLearningLoopReview,
  buildWorkOrderLearningEntries,
  buildProductionWorkOrders,
  buildReviewKnowledgeIntakePackage,
} from './selectors';
import { buildIdeaDetailViewModel } from './ideaDetailView';

describe('idea detail view model', () => {
  it('collects the owner, discussion, evidence, research, handoff, analysis, and review state for one idea', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const channel = snapshot.channels.find((item) => item.id === idea.sourceChannelId)!;
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const workOrders = buildProductionWorkOrders(pipeline);
    const learningEntries = buildWorkOrderLearningEntries(workOrders);
    const learningLoop = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
    const productionStatus = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);
    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);

    const viewModel = buildIdeaDetailViewModel({
      analysis,
      channel,
      handoff,
      idea,
      messages: snapshot.channelMessages,
      researchDossier: buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates),
      reviewSession,
      reviewKnowledgeIntakePackage: intakePackage,
    });

    expect(viewModel.header).toMatchObject({
      ideaId: 'idea-roi',
      ownerName: '销售负责人',
      sourceChannelName: 'B2C',
    });
    expect(viewModel.discussion.messages.length).toBeGreaterThan(0);
    expect(viewModel.evidence.items.map((item) => item.label)).toContain('3 个客户反馈内部审批材料不足');
    expect(viewModel.evidenceGraph.nodeRefs).toContain('evidence:ev-1');
    expect(viewModel.evidenceGraph.links[0]).toMatchObject({
      relationship: 'supports',
    });
    expect(viewModel.hypothesisLedger.hypotheses.map((hypothesis) => hypothesis.statement)).toContain(
      '行业化 ROI 材料能提高 champion 内部推动能力',
    );
    expect(viewModel.hypothesisLedger.hypotheses[0].reactionSummary).toEqual({
      counterEvidence: expect.any(Number),
      questions: expect.any(Number),
      support: expect.any(Number),
    });
    expect(viewModel.maturity.dimensions.map((dimension) => dimension.key)).toEqual([
      'evidence_strength',
      'problem_clarity',
      'knowledge_support',
      'counter_evidence_coverage',
      'experiment_feasibility',
      'business_value',
    ]);
    expect(viewModel.maturity.overall).toBeGreaterThan(60);
    expect(viewModel.research.canRunAiResearch).toBe(true);
    expect(viewModel.handoff.documentCount).toBe(handoff.documents.length);
    expect(viewModel.analysis.metricSqlSnippets[0]).toContain('SELECT metric_date');
    expect(viewModel.review.knowledgeArtifactCount).toBe(intakePackage.artifacts.length);
  });

  it('models counter evidence as its own evidence graph node instead of a risk entry', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const channel = snapshot.channels.find((item) => item.id === idea.sourceChannelId)!;
    const ideaWithCounterEvidence = {
      ...idea,
      counterEvidence: [
        {
          id: 'ce-message-budget-committee',
          label: '预算委员会样本中有客户明确表示无需 ROI 材料',
          sourceMessageId: 'message-sales-1',
          strength: 0.64,
        },
      ],
    };
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const workOrders = buildProductionWorkOrders(pipeline);
    const learningEntries = buildWorkOrderLearningEntries(workOrders);
    const learningLoop = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
    const productionStatus = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);
    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);

    const viewModel = buildIdeaDetailViewModel({
      analysis,
      channel,
      handoff,
      idea: ideaWithCounterEvidence,
      messages: snapshot.channelMessages,
      researchDossier: buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates),
      reviewSession,
      reviewKnowledgeIntakePackage: intakePackage,
    });

    expect(viewModel.evidenceGraph.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'counter_evidence:ce-message-budget-committee',
          label: '预算委员会样本中有客户明确表示无需 ROI 材料',
          type: 'counter_evidence',
        }),
      ]),
    );
    expect(viewModel.evidenceGraph.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fromRef: 'counter_evidence:ce-message-budget-committee',
          relationship: 'contradicts',
        }),
      ]),
    );
    expect(viewModel.hypothesisLedger.counterEvidenceCount).toBeGreaterThanOrEqual(1);
    expect(viewModel.maturity.dimensions.find((dimension) => dimension.key === 'counter_evidence_coverage')).toMatchObject({
      rationale: '已登记 1 条反证与 1 个风险入口。',
    });
  });

  it('keeps evidence graph node refs unique when counter evidence is replayed', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const channel = snapshot.channels.find((item) => item.id === idea.sourceChannelId)!;
    const replayedCounterEvidence = {
      id: 'ce-message-channel-sales-5',
      label: '预算委员会行业样本已出现三次明确需求',
      sourceMessageId: 'message-channel-sales-5',
      strength: 0.64,
    };
    const ideaWithReplayedCounterEvidence = {
      ...idea,
      counterEvidence: [replayedCounterEvidence, replayedCounterEvidence],
    };
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const workOrders = buildProductionWorkOrders(pipeline);
    const learningEntries = buildWorkOrderLearningEntries(workOrders);
    const learningLoop = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
    const productionStatus = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);
    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);

    const viewModel = buildIdeaDetailViewModel({
      analysis,
      channel,
      handoff,
      idea: ideaWithReplayedCounterEvidence,
      messages: snapshot.channelMessages,
      researchDossier: buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates),
      reviewSession,
      reviewKnowledgeIntakePackage: intakePackage,
    });

    expect(viewModel.evidenceGraph.nodeRefs.filter((nodeRef) => nodeRef === 'counter_evidence:ce-message-channel-sales-5')).toHaveLength(1);
    expect(new Set(viewModel.evidenceGraph.nodeRefs).size).toBe(viewModel.evidenceGraph.nodeRefs.length);
  });
});

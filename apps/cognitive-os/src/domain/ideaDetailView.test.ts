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
});

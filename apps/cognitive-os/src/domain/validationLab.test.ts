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
import {
  buildValidationExperimentAction,
  buildValidationDossier,
  reviewValidationDossier,
} from './validationLab';

describe('validation lab', () => {
  it('builds a structured dossier that separates facts, evidence-backed claims, AI inferences and unknowns', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const channel = snapshot.channels.find((item) => item.id === idea.sourceChannelId) ?? snapshot.channels[0];
    const researchDossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const projectPackage = buildProjectInitiationPackage(idea);
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const workOrders = buildProductionWorkOrders(pipeline);
    const learningEntries = buildWorkOrderLearningEntries(workOrders);
    const learningLoop = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
    const productionStatus = buildProductionSystemStatusRecord(projectPackage, pipeline, undefined, workOrders);
    const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);
    const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
    const intakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);
    const ideaDetail = buildIdeaDetailViewModel({
      analysis,
      channel,
      handoff,
      idea,
      messages: snapshot.channelMessages,
      researchDossier,
      reviewKnowledgeIntakePackage: intakePackage,
      reviewSession,
    });

    const dossier = buildValidationDossier({
      idea,
      ideaDetail,
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(dossier).toMatchObject({
      id: 'validation-dossier-idea-roi',
      ideaId: 'idea-roi',
      status: 'ready_for_review',
    });
    expect(dossier.facts.length).toBeGreaterThan(0);
    expect(dossier.evidenceBackedClaims.length).toBeGreaterThan(0);
    expect(dossier.aiInferences.length).toBeGreaterThan(0);
    expect(dossier.openQuestions).toEqual(researchDossier.researchQuestions);
    expect(dossier.counterEvidence).not.toEqual(expect.arrayContaining([expect.stringMatching(/^risk:/)]));
    expect(dossier.risks.length).toBeGreaterThan(0);
    expect(dossier.experimentCards.map((card) => card.status)).toContain('proposed');
  });

  it('keeps source refs for validation facts, claims, counter evidence, and risks', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const ideaWithCounterEvidence = {
      ...idea,
      counterEvidence: [
        {
          id: 'ce-no-roi-material-needed',
          label: '预算委员会样本中有客户明确表示无需 ROI 材料',
          strength: 0.64,
        },
      ],
    };
    const researchDossier = buildIdeaResearchDossier(ideaWithCounterEvidence, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);

    const dossier = buildValidationDossier({
      idea: ideaWithCounterEvidence,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [
            {
              id: 'hyp-idea-roi-asm-1',
              opportunityId: idea.id,
              statement: '行业化 ROI 材料能提高 champion 内部推动能力',
              status: 'supported',
              evidenceRefs: ['ev-1'],
              ontologyRefs: ['knowledge-budget-approval'],
              createdAt: '2026-05-23T11:00:00.000Z',
              updatedAt: '2026-05-23T11:00:00.000Z',
              counterEvidenceRefs: [],
              reactionSummary: {
                support: 1,
                questions: 0,
                counterEvidence: 0,
              },
            },
          ],
          counterEvidenceCount: 0,
          supportedCount: 1,
          unresolvedCount: 0,
        },
      },
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(dossier.sectionSources.facts).toEqual(
      expect.arrayContaining([
        {
          label: '3 个客户反馈内部审批材料不足',
          sourceRefs: ['idea:idea-roi', 'evidence:ev-1'],
        },
      ]),
    );
    expect(dossier.sectionSources.evidenceBackedClaims).toEqual(
      expect.arrayContaining([
        {
          label: '行业化 ROI 材料能提高 champion 内部推动能力',
          sourceRefs: ['hypothesis:hyp-idea-roi-asm-1', 'evidence:ev-1', 'knowledge:knowledge-budget-approval'],
        },
      ]),
    );
    expect(dossier.sectionSources.counterEvidence).toEqual([
      {
        label: '预算委员会样本中有客户明确表示无需 ROI 材料',
        sourceRefs: ['idea:idea-roi', 'counter_evidence:ce-no-roi-material-needed'],
      },
    ]);
    expect(dossier.sectionSources.risks).toEqual(
      expect.arrayContaining([
        {
          label: '客户可能不信任 ROI 模板中的假设',
          sourceRefs: ['idea:idea-roi', 'risk:idea-roi:1'],
        },
      ]),
    );
  });

  it('requires human confirmation before a dossier can advance Idea state', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const researchDossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const dossier = buildValidationDossier({
      idea,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [],
          counterEvidenceCount: 0,
          supportedCount: 0,
          unresolvedCount: 0,
        },
      },
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(reviewValidationDossier(dossier, { decision: 'advance', now: '2026-05-23T11:06:00.000Z' })).toMatchObject({
      canAdvanceIdea: false,
      blocker: '需要人类确认后才能推进 Idea 状态。',
      dossier: {
        status: 'ready_for_review',
      },
    });
    expect(
      reviewValidationDossier(dossier, {
        decision: 'confirm',
        reviewer: '频道管理员',
        now: '2026-05-23T11:07:00.000Z',
      }),
    ).toMatchObject({
      canAdvanceIdea: true,
      dossier: {
        reviewedBy: '频道管理员',
        status: 'confirmed',
      },
    });
  });

  it('marks the validation dossier as confirmed when the source research dossier is completed', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const researchDossier = {
      ...buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates),
      status: 'completed' as const,
      completedAt: '2026-05-23T11:07:00.000Z',
    };

    const dossier = buildValidationDossier({
      idea,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [],
          counterEvidenceCount: 0,
          supportedCount: 0,
          unresolvedCount: 0,
        },
      },
      now: '2026-05-23T11:08:00.000Z',
      researchDossier,
    });

    expect(dossier).toMatchObject({
      status: 'confirmed',
      reviewedAt: '2026-05-23T11:07:00.000Z',
    });
  });

  it('keeps structured counter evidence separate from operational risks', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const ideaWithCounterEvidence = {
      ...idea,
      counterEvidence: [
        {
          id: 'ce-no-roi-material-needed',
          label: '预算委员会样本中有客户明确表示无需 ROI 材料',
          strength: 0.64,
        },
      ],
      risks: ['客户可能不信任 ROI 模板中的假设'],
    };
    const researchDossier = buildIdeaResearchDossier(ideaWithCounterEvidence, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);

    const dossier = buildValidationDossier({
      idea: ideaWithCounterEvidence,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [],
          counterEvidenceCount: 0,
          supportedCount: 0,
          unresolvedCount: 0,
        },
      },
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(dossier.counterEvidence).toEqual(['预算委员会样本中有客户明确表示无需 ROI 材料']);
    expect(dossier.risks).toEqual(['客户可能不信任 ROI 模板中的假设']);
  });

  it('does not leak hypothesis risk refs into counter evidence', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const researchDossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);

    const dossier = buildValidationDossier({
      idea,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [
            {
              id: 'hyp-idea-roi-asm-2',
              opportunityId: idea.id,
              statement: '销售能稳定记录审批结果',
              status: 'draft',
              evidenceRefs: ['ev-1'],
              ontologyRefs: [],
              createdAt: '2026-05-23T11:00:00.000Z',
              updatedAt: '2026-05-23T11:00:00.000Z',
              counterEvidenceRefs: ['counter_evidence:ce-budget-sample', 'risk:idea-roi:1'],
              reactionSummary: {
                support: 0,
                questions: 1,
                counterEvidence: 2,
              },
            },
          ],
          counterEvidenceCount: 2,
          supportedCount: 0,
          unresolvedCount: 1,
        },
      },
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(dossier.counterEvidence).toContain('counter_evidence:ce-budget-sample');
    expect(dossier.counterEvidence).not.toContain('risk:idea-roi:1');
    expect(dossier.risks).toContain('客户可能不信任 ROI 模板中的假设');
  });

  it('deduplicates repeated counter evidence refs from multiple unresolved hypotheses', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const ideaWithCounterEvidence = {
      ...idea,
      counterEvidence: [
        {
          id: 'ce-message-channel-sales-5',
          label: '预算委员会行业样本已出现三次明确需求',
          sourceMessageId: 'message-channel-sales-5',
          strength: 0.64,
        },
      ],
    };
    const researchDossier = buildIdeaResearchDossier(ideaWithCounterEvidence, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);

    const dossier = buildValidationDossier({
      idea: ideaWithCounterEvidence,
      ideaDetail: {
        hypothesisLedger: {
          hypotheses: [
            {
              id: 'hyp-idea-roi-asm-1',
              opportunityId: idea.id,
              statement: '行业化 ROI 材料能提高 champion 内部推动能力',
              status: 'draft',
              evidenceRefs: ['ev-1'],
              ontologyRefs: [],
              createdAt: '2026-05-23T11:00:00.000Z',
              updatedAt: '2026-05-23T11:00:00.000Z',
              counterEvidenceRefs: ['counter_evidence:ce-message-channel-sales-5'],
              reactionSummary: {
                support: 0,
                questions: 1,
                counterEvidence: 1,
              },
            },
            {
              id: 'hyp-idea-roi-asm-2',
              opportunityId: idea.id,
              statement: '销售能稳定记录审批结果',
              status: 'draft',
              evidenceRefs: ['ev-1'],
              ontologyRefs: [],
              createdAt: '2026-05-23T11:00:00.000Z',
              updatedAt: '2026-05-23T11:00:00.000Z',
              counterEvidenceRefs: ['counter_evidence:ce-message-channel-sales-5'],
              reactionSummary: {
                support: 0,
                questions: 1,
                counterEvidence: 1,
              },
            },
          ],
          counterEvidenceCount: 2,
          supportedCount: 0,
          unresolvedCount: 2,
        },
      },
      now: '2026-05-23T11:05:00.000Z',
      researchDossier,
    });

    expect(dossier.counterEvidence.filter((item) => item === 'counter_evidence:ce-message-channel-sales-5')).toHaveLength(1);
    expect(dossier.sectionSources.counterEvidence.filter((source) => source.label === 'counter_evidence:ce-message-channel-sales-5')).toHaveLength(1);
  });

  it('turns an experiment card into a stable action queue item', () => {
    const action = buildValidationExperimentAction({
      card: {
        dossierId: 'validation-dossier-idea-roi',
        hypothesisId: 'hyp-idea-roi-asm-2',
        id: 'experiment-validation-dossier-idea-roi-1',
        method: '围绕“预算审批阶段推进率”设计小范围试点。',
        status: 'proposed',
        successMetric: '预算审批阶段推进率',
        title: '验证假设：销售能稳定记录审批结果',
      },
      idea: {
        id: 'idea-roi',
        sourceChannelId: 'channel-sales',
        title: '行业化 ROI 证明包',
      },
    });

    expect(action).toEqual({
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: {
        channelId: 'channel-sales',
        dossierId: 'validation-dossier-idea-roi',
        experimentId: 'experiment-validation-dossier-idea-roi-1',
        hypothesisId: 'hyp-idea-roi-asm-2',
        ideaId: 'idea-roi',
        label: '验证实验 · 行业化 ROI 证明包',
        sourceRefs: [
          'idea:idea-roi',
          'validation-dossier:validation-dossier-idea-roi',
          'validation-experiment:experiment-validation-dossier-idea-roi-1',
          'hypothesis:hyp-idea-roi-asm-2',
        ],
        type: 'ValidationExperiment',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '运行验证实验：验证假设：销售能稳定记录审批结果',
    });
  });
});

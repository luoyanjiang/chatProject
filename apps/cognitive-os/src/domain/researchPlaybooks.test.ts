import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildIdeaResearchDossier } from './selectors';
import {
  buildResearchArtifactQualityScorecard,
  buildIdeaResearchPlaybookSnapshot,
  buildResearchPlaybookExecutionPlan,
  listResearchSkills,
  recommendResearchPlaybookForIdea,
} from './researchPlaybooks';
import type { AgentRuntimeResearchArtifact } from './types';

describe('research skill registry', () => {
  it('curates external scientific-agent-skills patterns as safe internal research skills', () => {
    const skills = listResearchSkills();

    expect(skills.map((skill) => skill.id)).toEqual(
      expect.arrayContaining([
        'market-landscape-research',
        'hypothesis-generation',
        'evidence-review',
        'source-router',
        'counter-evidence-review',
        'feasibility-scorecard',
      ]),
    );
    expect(skills.find((skill) => skill.id === 'market-landscape-research')).toMatchObject({
      name: '市场格局研究',
      category: 'market_landscape',
      allowedTools: ['internal_knowledge', 'external_scan_digest', 'human_review'],
      riskLevel: 'L1',
      sourceSkillRefs: ['scientific-agent-skills:market-research-reports'],
    });
    expect(skills.find((skill) => skill.id === 'hypothesis-generation')?.evaluationCriteria).toEqual(
      expect.arrayContaining(['可证伪假设', '竞争性解释', '验证实验']),
    );
  });

  it('recommends a business feasibility deep dive for commercial opportunity ideas', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;

    const playbook = recommendResearchPlaybookForIdea(idea);

    expect(playbook).toMatchObject({
      id: 'business-feasibility-deep-dive',
      title: '商业可行性深评估',
    });
    expect(playbook.skillIds).toEqual(
      expect.arrayContaining([
        'market-landscape-research',
        'hypothesis-generation',
        'evidence-review',
        'source-router',
        'counter-evidence-review',
        'feasibility-scorecard',
      ]),
    );
    expect(playbook.outputSections).toEqual(expect.arrayContaining(['市场格局', '可证伪假设', '反证与风险', '立项门槛']));
  });

  it('binds the recommended research playbook snapshot to an idea research dossier', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;

    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-24T08:00:00.000Z',
    );
    const snapshotFromRegistry = buildIdeaResearchPlaybookSnapshot(idea, dossier);

    expect(dossier.researchPlaybook).toEqual(snapshotFromRegistry);
    expect(dossier.researchPlaybook).toMatchObject({
      id: 'business-feasibility-deep-dive',
      title: '商业可行性深评估',
    });
    expect(dossier.researchPlaybook?.skillSnapshots.map((skill) => skill.name)).toEqual(
      expect.arrayContaining(['市场格局研究', '假设生成', '证据综述', '数据源路由']),
    );
    expect(dossier.researchPlaybook?.evaluationCriteria).toEqual(
      expect.arrayContaining(['TAM/SAM/SOM', '可证伪假设', '反证', 'ROI']),
    );
    expect(dossier.researchPlaybook?.sourceRefs).toEqual(
      expect.arrayContaining([
        `idea:${idea.id}`,
        `idea-research-dossier:${dossier.id}`,
        'scientific-agent-skills:market-research-reports',
      ]),
    );
  });

  it('turns a recommended playbook into executable research tasks with source routing', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-24T08:00:00.000Z',
    );

    const plan = buildResearchPlaybookExecutionPlan({ dossier, idea });

    expect(plan).toMatchObject({
      id: `research-plan-${dossier.id}-business-feasibility-deep-dive`,
      ideaId: idea.id,
      playbookId: 'business-feasibility-deep-dive',
      status: 'planned',
      humanApprovalRequired: true,
    });
    expect(plan.tasks.map((task) => task.skillId)).toEqual(
      expect.arrayContaining([
        'market-landscape-research',
        'hypothesis-generation',
        'evidence-review',
        'source-router',
        'counter-evidence-review',
        'feasibility-scorecard',
      ]),
    );
    const marketTask = plan.tasks.find((task) => task.skillId === 'market-landscape-research')!;
    expect(marketTask).toMatchObject({
      id: `research-task-${dossier.id}-market-landscape-research`,
      title: '市场格局研究：行业化 ROI 证明材料',
      ownerRole: 'AI 研究员',
      priority: 'P1',
      riskLevel: 'L1',
    });
    expect(marketTask.sourceRoutes.map((route) => route.kind)).toEqual(
      expect.arrayContaining(['knowledge_platform', 'external_scan', 'human_review']),
    );
    expect(marketTask.inputRefs).toEqual(
      expect.arrayContaining([
        `idea:${idea.id}`,
        `idea-research-dossier:${dossier.id}`,
        'research-playbook:business-feasibility-deep-dive',
        'external-scan-digest:channel-sales',
        'knowledge:knowledge-budget-approval',
      ]),
    );
    expect(plan.sourceCoverage).toMatchObject({
      external_scan: expect.any(Number),
      human_review: expect.any(Number),
      knowledge_platform: expect.any(Number),
      ontology_context: expect.any(Number),
      project_data: expect.any(Number),
    });
    expect(plan.sourceCoverage.external_scan).toBeGreaterThan(0);
    expect(plan.tasks.find((task) => task.skillId === 'source-router')?.sourceRoutes.map((route) => route.kind)).toEqual(
      expect.arrayContaining(['ontology_context', 'project_data']),
    );
  });

  it('scores well-formed Agent research artifacts as ready for human review', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };

    const scorecard = buildResearchArtifactQualityScorecard(artifact);

    expect(scorecard).toMatchObject({
      artifactId: artifact.id,
      gate: 'ready_for_human_review',
      gateLabel: '可人工复核',
      overall: 87,
      blockers: [],
    });
    expect(scorecard.dimensions.map((dimension) => dimension.key)).toEqual([
      'source_coverage',
      'method_alignment',
      'counter_evidence',
      'actionability',
    ]);
  });

  it('blocks thin Agent research artifacts that lack sources and counter evidence', () => {
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-thin',
      confidence: 0.55,
      evidenceRefs: [],
      findings: ['客户可能需要新的 ROI 证明材料。'],
      nextActions: [],
      riskSignals: [],
      summary: '结论仍然偏薄，需要补充证据。',
      title: '薄弱调研结论',
    };

    const scorecard = buildResearchArtifactQualityScorecard(artifact);

    expect(scorecard.gate).toBe('needs_more_evidence');
    expect(scorecard.gateLabel).toBe('需要补证');
    expect(scorecard.overall).toBeLessThan(60);
    expect(scorecard.blockers).toEqual(expect.arrayContaining(['缺少可追溯证据来源', '缺少反证/风险信号']));
  });
});

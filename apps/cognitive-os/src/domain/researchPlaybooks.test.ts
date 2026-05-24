import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildIdeaResearchDossier } from './selectors';
import {
  buildIdeaResearchPlaybookSnapshot,
  buildResearchPlaybookExecutionPlan,
  listResearchSkills,
  recommendResearchPlaybookForIdea,
} from './researchPlaybooks';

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
});

import { describe, expect, it } from 'vitest';
import {
  buildDefaultProjectBrdDocument,
  buildProjectBrdDocumentFromCanvas,
  fixedProjectBrdSections,
} from './projectChannelGovernance';
import {
  buildInitiationBrdDraftFromFeasibility,
  deriveFeasibilityAssessment,
  type FeasibilitySubject,
} from './feasibilityAssessmentModel';
import type { Assumption, Evidence, IdeaRecord, Opportunity } from './types';

const NOW = '2026-07-05T00:00:00.000Z';

const makeOpportunity = (
  overrides: Partial<Opportunity> & Pick<Opportunity, 'id' | 'title' | 'businessImpact'>,
): Opportunity => ({
  summary: '',
  status: 'triaged',
  channelIds: ['channel-project-management'],
  signalIds: [],
  sourceRefs: [],
  evidenceRefs: [],
  ontologyRefs: [],
  relatedIdeaIds: [],
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  heatScore: 60,
  evidenceStrength: 0.6,
  knowledgeSupport: 0.6,
  riskLevel: 'L1',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

const makeIdea = (overrides: Partial<IdeaRecord> & Pick<IdeaRecord, 'id' | 'title'>): IdeaRecord => ({
  status: 'Validated',
  summary: '',
  sourceChannelId: 'channel-sales',
  relatedTopicIds: [],
  evidence: [],
  assumptions: [],
  successMetrics: [],
  risks: [],
  knowledgeLinks: [],
  productType: '运营实验型',
  ...overrides,
});

const evidence = (id: string, strength: number): Evidence => ({ id, label: id, strength });
const assumption = (id: string, status: Assumption['status']): Assumption => ({ id, label: id, status });

const strategyBetSubject: FeasibilitySubject = {
  id: 'strategy-2026-q3-bet-1',
  kind: 'strategy_bet',
  title: '做强自营收车履约效率',
  summary: '围绕自营收车履约打赢本季度必赢战役。',
  channelId: 'channel-project-management',
};

// 强候选：两条强机会 + L1 风险 + 无风险项 → go。
const strongOpportunities: Opportunity[] = [
  makeOpportunity({ id: 'opp-a', title: '自营收车履约机会', businessImpact: 82 }),
  makeOpportunity({ id: 'opp-b', title: '自营收车估价机会', businessImpact: 63 }),
];

describe('feasibility assessment model', () => {
  it('derives a stable, deterministic id from the subject id', () => {
    const first = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });
    const second = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });

    expect(first.id).toBe('feasibility-strategy-2026-q3-bet-1');
    expect(first.subjectId).toBe('strategy-2026-q3-bet-1');
    expect(first.subjectKind).toBe('strategy_bet');
    expect(first.createdAt).toBe(NOW);
    // 相同输入必须产生完全一致的评估（幂等、可重放）。
    expect(first).toEqual(second);
  });

  it('derives the market dimension from linked opportunity business impact and count', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });

    // 平均业务影响 (82+63)/2 = 72.5，两条机会 +5 数量加成 → 78。
    expect(assessment.dimensions.market.score).toBe(78);
    expect(assessment.dimensions.market.signals).toEqual(
      expect.arrayContaining(['关联机会 2 条', '平均业务影响 73', '最高业务影响 82']),
    );

    // 更高业务影响的机会集必须给出不低于弱机会集的市场分（单调性）。
    const weaker = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: [makeOpportunity({ id: 'opp-weak', title: '弱机会', businessImpact: 40 })],
      linkedIdeas: [],
      now: NOW,
    });
    expect(assessment.dimensions.market.score).toBeGreaterThan(weaker.dimensions.market.score);
  });

  it('falls back to a low market score with no linked opportunities', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: { id: 'idea-x', kind: 'idea', title: '想法', summary: '', channelId: 'channel-sales' },
      linkedOpportunities: [],
      linkedIdeas: [],
      now: NOW,
    });

    expect(assessment.dimensions.market.score).toBe(38);
    expect(assessment.dimensions.market.signals).toContain('无关联机会');
  });

  it('derives tech from evidence strength and resource from knowledge/readiness signals', () => {
    const idea = makeIdea({
      id: 'idea-strong-evidence',
      title: '强证据想法',
      evidence: [evidence('e1', 0.8), evidence('e2', 0.6)],
      successMetrics: ['指标一', '指标二'],
      knowledgeLinks: ['knowledge-1'],
      assumptions: [assumption('a1', 'supported')],
    });
    const assessment = deriveFeasibilityAssessment({
      subject: { id: 'idea-strong-evidence', kind: 'idea', title: '强证据想法', summary: '', channelId: 'channel-sales' },
      linkedOpportunities: [makeOpportunity({ id: 'opp-c', title: '机会', businessImpact: 70, evidenceStrength: 0.7, knowledgeSupport: 0.7 })],
      linkedIdeas: [idea],
      now: NOW,
    });

    // tech = 平均证据强度 (0.7 + 0.8 + 0.6)/3 = 0.7 → 70。
    expect(assessment.dimensions.tech.score).toBe(70);
    // resource：知识支撑 0.7 → 70 基线，叠加就绪信号加成 → 更高。
    expect(assessment.dimensions.resource.score).toBeGreaterThanOrEqual(70);
    expect(assessment.dimensions.tech.signals.some((signal) => signal.includes('证据'))).toBe(true);
  });

  it('recommends go for a strong candidate above threshold with controllable risk', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });

    expect(assessment.overallScore).toBe(75);
    expect(assessment.recommendation).toBe('go');
    expect(assessment.dimensions.risk.score).toBeGreaterThanOrEqual(50);
  });

  it('recommends no_go for a candidate with no market, evidence, or readiness', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: { id: 'idea-empty', kind: 'idea', title: '空想法', summary: '', channelId: 'channel-sales' },
      linkedOpportunities: [],
      linkedIdeas: [makeIdea({ id: 'idea-empty', title: '空想法' })],
      now: NOW,
    });

    expect(assessment.overallScore).toBeLessThan(48);
    expect(assessment.recommendation).toBe('no_go');
  });

  it('recommends hold for a borderline candidate between the no_go and go thresholds', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: { id: 'idea-mid', kind: 'idea', title: '中等候选', summary: '', channelId: 'channel-sales' },
      linkedOpportunities: [
        makeOpportunity({ id: 'opp-mid', title: '中等机会', businessImpact: 55, evidenceStrength: 0.5, knowledgeSupport: 0.5 }),
      ],
      linkedIdeas: [],
      now: NOW,
    });

    expect(assessment.overallScore).toBeGreaterThanOrEqual(48);
    expect(assessment.overallScore).toBeLessThan(68);
    expect(assessment.recommendation).toBe('hold');
  });

  it('holds instead of go when risk is dominant even if the overall score is high', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: { id: 'idea-risky', kind: 'idea', title: '高风险候选', summary: '', channelId: 'channel-sales' },
      linkedOpportunities: [
        makeOpportunity({ id: 'opp-hot', title: '高价值机会', businessImpact: 90, evidenceStrength: 0.9, knowledgeSupport: 0.9 }),
      ],
      linkedIdeas: [
        makeIdea({
          id: 'idea-risky',
          title: '高风险候选',
          evidence: [evidence('e1', 0.9)],
          risks: ['风险1', '风险2', '风险3', '风险4', '风险5', '风险6', '风险7'],
        }),
      ],
      now: NOW,
    });

    expect(assessment.overallScore).toBeGreaterThanOrEqual(68);
    expect(assessment.dimensions.risk.score).toBeLessThan(50);
    // overall 足够高，但风险维度低于底线 → 降级为 hold，而不是 go。
    expect(assessment.recommendation).toBe('hold');
  });

  it('drives the overall score as a weighted mean of the four dimensions', () => {
    const assessment = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });
    const { market, tech, resource, risk } = assessment.dimensions;
    const expected = Math.round(market.score * 0.3 + tech.score * 0.25 + resource.score * 0.2 + risk.score * 0.25);

    expect(assessment.overallScore).toBe(expected);
  });

  describe('go → 立项 BRD draft bridge', () => {
    const goAssessment = deriveFeasibilityAssessment({
      subject: strategyBetSubject,
      linkedOpportunities: strongOpportunities,
      linkedIdeas: [],
      now: NOW,
    });

    it('populates the relevant fixed BRD sections from a go assessment', () => {
      const draft = buildInitiationBrdDraftFromFeasibility({
        assessment: goAssessment,
        subject: strategyBetSubject,
        channelId: 'channel-project-management',
        actorId: 'member-pmo',
        now: NOW,
      });

      // 复用既有 fixedProjectBrdSections 的 keys，把四维评估映射到相关 BRD 固定块。
      const validKeys = new Set(fixedProjectBrdSections.map((section) => section.key));
      for (const key of Object.keys(draft.sectionContent)) {
        expect(validKeys.has(key as (typeof fixedProjectBrdSections)[number]['key'])).toBe(true);
      }
      for (const key of [
        'marketOpportunity',
        'userProblem',
        'strategicSupport',
        'assumptionEvidence',
        'businessGoals',
        'resourceCost',
        'risksDependencies',
      ] as const) {
        expect((draft.sectionContent[key] ?? '').trim().length).toBeGreaterThan(0);
      }
      // 市场维度落在市场机会，风险维度落在风险与依赖。
      expect(draft.sectionContent.marketOpportunity).toContain(goAssessment.dimensions.market.rationale);
      expect(draft.sectionContent.risksDependencies).toContain(goAssessment.dimensions.risk.rationale);
    });

    it('produces canvas blocks that feed the existing buildProjectBrdDocumentFromCanvas builder', () => {
      const draft = buildInitiationBrdDraftFromFeasibility({
        assessment: goAssessment,
        subject: strategyBetSubject,
        channelId: 'channel-project-management',
        actorId: 'member-pmo',
        now: NOW,
      });

      // 每个块的标题必须精确等于某个固定 BRD 块标题（复用 buildBrdSectionBlockFromSource 的保证）。
      const sectionTitles = new Set(fixedProjectBrdSections.map((section) => section.title));
      for (const block of draft.blocks) {
        expect(sectionTitles.has(block.title)).toBe(true);
        expect(block.sourceRefs).toContain(`feasibility:${goAssessment.id}`);
      }

      const brd = buildProjectBrdDocumentFromCanvas({
        blocks: draft.blocks,
        canvas: {
          channelId: 'channel-project-management',
          createdAt: NOW,
          id: `project-brd-channel-project-management`,
          sourceRefs: [],
          updatedAt: NOW,
        },
        projectTitle: strategyBetSubject.title,
      });
      const marketSection = brd.sections.find((section) => section.key === 'marketOpportunity');
      const riskSection = brd.sections.find((section) => section.key === 'risksDependencies');
      expect(marketSection?.content.trim().length).toBeGreaterThan(0);
      expect(riskSection?.content.trim().length).toBeGreaterThan(0);
    });

    it('feeds section content into buildDefaultProjectBrdDocument as strong sections', () => {
      const draft = buildInitiationBrdDraftFromFeasibility({
        assessment: goAssessment,
        subject: strategyBetSubject,
        channelId: 'channel-project-management',
        actorId: 'member-pmo',
        now: NOW,
      });
      const brd = buildDefaultProjectBrdDocument({
        channelId: draft.channelId,
        createdAt: draft.createdAt,
        projectTitle: draft.projectTitle,
        sectionContent: draft.sectionContent,
        sourceRefs: draft.sourceRefs,
      });

      const marketSection = brd.sections.find((section) => section.key === 'marketOpportunity');
      expect(marketSection?.quality).toBe('strong');
      expect(brd.projectTitle).toBe(strategyBetSubject.title);
      expect(brd.sourceRefs).toContain(`feasibility:${goAssessment.id}`);
    });
  });
});

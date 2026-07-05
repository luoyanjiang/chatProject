import { describe, expect, it } from 'vitest';

import type { CognitiveOsOntoCoreResolvedEntity } from './backendApi';
import type { DocumentAgentBusinessContext } from './documentAgentBusinessContext';
import type { ProjectPriorityItem, RankedProjectPriorityItem } from './projectPriority';
import {
  buildChannelDocumentAgentBusinessContext,
  mergeDocumentAgentBusinessContextOntoCore,
  selectDocumentAgentEvidenceSignals,
  selectDocumentAgentOntoCoreEntitySignals,
  selectDocumentAgentPriorityRankingSignals,
} from './documentAgentBusinessContextSignals';

const createPriorityItem = (patch: Partial<ProjectPriorityItem>): ProjectPriorityItem => ({
  id: 'project-priority-demo',
  channelId: 'channel-project-management',
  title: '门店收车提效',
  owner: '门店负责人',
  status: 'approved',
  modelId: 'rice',
  problem: '线索分散',
  goal: '提升响应',
  targetUsers: '门店销售',
  expectedOutcome: '响应更快',
  assumptions: [],
  implementationStrategy: '聚合数据',
  completionCriteria: '响应下降 30%',
  evidenceRefs: ['store:leads', 'pricing:history'],
  inputs: {},
  ...patch,
});

const createRankedItem = (
  patch: Partial<ProjectPriorityItem>,
  rank: number,
  score: number,
): RankedProjectPriorityItem => ({
  item: createPriorityItem(patch),
  rank,
  score: {
    score,
    valueAxis: score,
    effortAxis: 3,
    confidence: 0.8,
    formulaLabel: 'RICE',
    breakdown: [],
  },
  review: { status: 'ready', findings: [], nextAction: '' },
});

const createResolvedEntity = (
  patch: Partial<CognitiveOsOntoCoreResolvedEntity>,
): CognitiveOsOntoCoreResolvedEntity => ({
  rid: 'ontocore:store-workbench',
  objectTypeRid: 'ObjectType.Workbench',
  ontologyRid: 'Ontology.SignalHub',
  primaryKey: 'store-workbench',
  displayName: '门店销售工作台',
  summary: '统一客户意向、库存匹配和跟进动作。',
  keyProps: [{ label: '负责人', value: '门店运营' }],
  url: 'https://ontocore.example/store-workbench',
  asOf: '2026-07-01T00:00:00.000Z',
  markings: [],
  ...patch,
});

describe('selectDocumentAgentPriorityRankingSignals', () => {
  it('projects ranked items into title/rank/score/status inputs', () => {
    const signals = selectDocumentAgentPriorityRankingSignals([
      createRankedItem({ title: '门店收车提效', status: 'approved' }, 1, 42.5),
      createRankedItem({ id: 'p2', title: '自营估价', status: 'draft' }, 2, 30.25),
    ]);

    expect(signals).toEqual([
      { title: '门店收车提效', rank: 1, score: 42.5, status: 'approved' },
      { title: '自营估价', rank: 2, score: 30.25, status: 'draft' },
    ]);
  });

  it('returns an empty array when no ranked items are available', () => {
    expect(selectDocumentAgentPriorityRankingSignals(undefined)).toEqual([]);
    expect(selectDocumentAgentPriorityRankingSignals([])).toEqual([]);
  });
});

describe('selectDocumentAgentEvidenceSignals', () => {
  it('projects each project title with its raw evidence refs (strength derived downstream)', () => {
    const signals = selectDocumentAgentEvidenceSignals([
      createRankedItem({ title: '门店收车提效', evidenceRefs: ['a', 'b', 'c'] }, 1, 42),
      createRankedItem({ id: 'p2', title: '自营估价', evidenceRefs: [] }, 2, 30),
    ]);

    expect(signals).toEqual([
      { label: '门店收车提效', evidenceRefs: ['a', 'b', 'c'] },
      { label: '自营估价', evidenceRefs: [] },
    ]);
  });

  it('returns an empty array when no ranked items are available', () => {
    expect(selectDocumentAgentEvidenceSignals(undefined)).toEqual([]);
  });
});

describe('selectDocumentAgentOntoCoreEntitySignals', () => {
  it('projects resolved entities into displayName/summary/keyProps inputs', () => {
    const signals = selectDocumentAgentOntoCoreEntitySignals([
      createResolvedEntity({}),
    ]);

    expect(signals).toEqual([
      {
        displayName: '门店销售工作台',
        summary: '统一客户意向、库存匹配和跟进动作。',
        keyProps: [{ label: '负责人', value: '门店运营' }],
      },
    ]);
  });

  it('returns an empty array when no entities are available', () => {
    expect(selectDocumentAgentOntoCoreEntitySignals(undefined)).toEqual([]);
    expect(selectDocumentAgentOntoCoreEntitySignals([])).toEqual([]);
  });
});

describe('buildChannelDocumentAgentBusinessContext', () => {
  it('assembles priority, evidence and retrospective groups from app signals', () => {
    const context = buildChannelDocumentAgentBusinessContext({
      priorityRankedItems: [
        createRankedItem({ title: '门店收车提效', status: 'approved', evidenceRefs: ['a', 'b'] }, 1, 42.5),
      ],
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    });

    expect(context?.priorityRankings).toEqual([
      { title: '门店收车提效', rank: 1, score: 42.5, status: 'approved' },
    ]);
    expect(context?.evidenceSignals).toEqual([{ label: '门店收车提效', evidenceCount: 2 }]);
    expect(context?.retrospectiveLearnings).toEqual([
      { title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' },
    ]);
    expect(context?.ontoCoreEntities).toBeUndefined();
  });

  it('omits the priority and evidence groups when no ranked items are present (byte-identical empty case)', () => {
    const withoutPriority = buildChannelDocumentAgentBusinessContext({
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    });

    expect(withoutPriority).toEqual({
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    });
  });

  it('returns undefined when every group is empty', () => {
    expect(buildChannelDocumentAgentBusinessContext({})).toBeUndefined();
    expect(
      buildChannelDocumentAgentBusinessContext({ priorityRankedItems: [], retrospectiveLearnings: [] }),
    ).toBeUndefined();
  });
});

describe('mergeDocumentAgentBusinessContextOntoCore', () => {
  const base: DocumentAgentBusinessContext = {
    retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
  };

  it('adds the OntoCore group while preserving the existing groups', () => {
    const merged = mergeDocumentAgentBusinessContextOntoCore(base, [createResolvedEntity({})]);

    expect(merged?.retrospectiveLearnings).toEqual(base.retrospectiveLearnings);
    expect(merged?.ontoCoreEntities).toEqual([
      {
        displayName: '门店销售工作台',
        summary: '统一客户意向、库存匹配和跟进动作。',
        keyProps: [{ label: '负责人', value: '门店运营' }],
      },
    ]);
  });

  it('returns the base context untouched when there are no resolvable entities', () => {
    expect(mergeDocumentAgentBusinessContextOntoCore(base, [])).toBe(base);
    expect(mergeDocumentAgentBusinessContextOntoCore(base, undefined)).toBe(base);
    expect(mergeDocumentAgentBusinessContextOntoCore(undefined, [])).toBeUndefined();
  });

  it('builds a fresh OntoCore-only context when there is no base context', () => {
    const merged = mergeDocumentAgentBusinessContextOntoCore(undefined, [createResolvedEntity({})]);

    expect(merged?.ontoCoreEntities).toHaveLength(1);
    expect(merged?.retrospectiveLearnings).toBeUndefined();
  });
});

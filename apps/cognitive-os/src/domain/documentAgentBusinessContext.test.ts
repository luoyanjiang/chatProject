import { describe, expect, it } from 'vitest';

import {
  buildDocumentAgentBusinessContext,
  type DocumentAgentBusinessContextInput,
} from './documentAgentBusinessContext';

describe('buildDocumentAgentBusinessContext', () => {
  it('returns undefined when the input is undefined', () => {
    expect(buildDocumentAgentBusinessContext(undefined)).toBeUndefined();
  });

  it('returns undefined when every signal group is empty', () => {
    expect(
      buildDocumentAgentBusinessContext({
        priorityRankings: [],
        evidenceSignals: [],
        ontoCoreEntities: [],
        retrospectiveLearnings: [],
      }),
    ).toBeUndefined();
  });

  it('returns undefined when only blank entries are provided', () => {
    expect(
      buildDocumentAgentBusinessContext({
        priorityRankings: [{ title: '   ', rank: 1, score: 10, status: 'draft' }],
        retrospectiveLearnings: [{ title: '  ', summary: '   ' }],
      }),
    ).toBeUndefined();
  });

  it('omits groups that have no usable entries but keeps the populated ones', () => {
    const result = buildDocumentAgentBusinessContext({
      priorityRankings: [{ title: '门店销售', rank: 1, score: 12, status: 'draft' }],
      evidenceSignals: [{ label: '   ' }],
    });

    expect(result).toEqual({
      priorityRankings: [{ title: '门店销售', rank: 1, score: 12, status: 'draft' }],
    });
    expect(result?.evidenceSignals).toBeUndefined();
  });

  it('maps priority rankings, sorts by rank ascending and bounds to the top 5', () => {
    const priorityRankings: NonNullable<DocumentAgentBusinessContextInput['priorityRankings']> = Array.from(
      { length: 7 },
      (_, index) => ({
        title: `项目 ${index}`,
        rank: 7 - index,
        score: (7 - index) * 1.111,
        status: index % 2 === 0 ? 'draft' : 'approved',
      }),
    );

    const result = buildDocumentAgentBusinessContext({ priorityRankings });

    expect(result?.priorityRankings).toHaveLength(5);
    expect(result?.priorityRankings?.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5]);
    // score rounded to two decimals for compactness.
    expect(result?.priorityRankings?.[0]).toEqual({ title: '项目 6', rank: 1, score: 1.11, status: 'draft' });
  });

  it('derives evidence counts from evidenceRefs when no explicit count is given', () => {
    const result = buildDocumentAgentBusinessContext({
      evidenceSignals: [
        { label: '门店销售', evidenceRefs: ['a', 'b', '  ', 'c'] },
        { label: '自营收车', evidenceCount: 9 },
      ],
    });

    expect(result?.evidenceSignals).toEqual([
      { label: '门店销售', evidenceCount: 3 },
      { label: '自营收车', evidenceCount: 9 },
    ]);
  });

  it('maps OntoCore entity views and bounds keyProps', () => {
    const result = buildDocumentAgentBusinessContext(
      {
        ontoCoreEntities: [
          {
            displayName: '门店销售工作台',
            summary: '统一客户意向、库存匹配和跟进动作。',
            keyProps: [
              { label: '负责人', value: '门店运营' },
              { label: '状态', value: '试点' },
              { label: '区域', value: '华东' },
            ],
          },
        ],
      },
      { maxKeyProps: 2 },
    );

    expect(result?.ontoCoreEntities?.[0].displayName).toBe('门店销售工作台');
    expect(result?.ontoCoreEntities?.[0].summary).toContain('统一客户意向');
    expect(result?.ontoCoreEntities?.[0].keyProps).toEqual([
      { label: '负责人', value: '门店运营' },
      { label: '状态', value: '试点' },
    ]);
  });

  it('maps retrospective learnings to title and summary', () => {
    const result = buildDocumentAgentBusinessContext({
      retrospectiveLearnings: [
        { title: '复盘：门店试点', summary: '首次响应时长是转化的关键杠杆。' },
      ],
    });

    expect(result?.retrospectiveLearnings).toEqual([
      { title: '复盘：门店试点', summary: '首次响应时长是转化的关键杠杆。' },
    ]);
  });

  it('truncates long strings on every group', () => {
    const longTitle = 'A'.repeat(400);
    const longSummary = 'B'.repeat(600);
    const longValue = 'C'.repeat(400);

    const result = buildDocumentAgentBusinessContext({
      priorityRankings: [{ title: longTitle, rank: 1, score: 1, status: 'S'.repeat(200) }],
      ontoCoreEntities: [
        { displayName: longTitle, summary: longSummary, keyProps: [{ label: longTitle, value: longValue }] },
      ],
      retrospectiveLearnings: [{ title: longTitle, summary: longSummary }],
    });

    expect(result?.priorityRankings?.[0].title.length).toBe(120);
    expect(result?.priorityRankings?.[0].status.length).toBe(40);
    expect(result?.ontoCoreEntities?.[0].displayName.length).toBe(120);
    expect(result?.ontoCoreEntities?.[0].summary.length).toBe(240);
    expect(result?.ontoCoreEntities?.[0].keyProps[0].value.length).toBe(120);
    expect(result?.retrospectiveLearnings?.[0].summary.length).toBe(240);
  });

  it('respects a custom maxItemsPerGroup bound', () => {
    const result = buildDocumentAgentBusinessContext(
      {
        retrospectiveLearnings: Array.from({ length: 4 }, (_, index) => ({
          title: `学习 ${index}`,
          summary: `摘要 ${index}`,
        })),
      },
      { maxItemsPerGroup: 2 },
    );

    expect(result?.retrospectiveLearnings).toHaveLength(2);
  });

  it('tolerates malformed untrusted input without throwing', () => {
    const untrusted = {
      priorityRankings: 'not-an-array',
      evidenceSignals: [{ label: 42, evidenceRefs: 'nope' }],
      ontoCoreEntities: [{ displayName: '实体', summary: 7, keyProps: 'bad' }],
      retrospectiveLearnings: [{ title: null, summary: undefined }],
    } as unknown as DocumentAgentBusinessContextInput;

    const result = buildDocumentAgentBusinessContext(untrusted);

    expect(result).toEqual({
      ontoCoreEntities: [{ displayName: '实体', summary: '', keyProps: [] }],
    });
  });
});

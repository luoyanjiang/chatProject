import { describe, expect, it } from 'vitest';
import { getProjectRequirementListSourceRef } from './projectChannelGovernance';
import { calculateProjectPriorityScore, createDemoProjectPriorityItems, reviewProjectInitiationBrief } from './projectPriority';
import type { ChannelList, ChannelListItem } from './types';
import {
  buildProjectTrackingSyncDraft,
  buildRequirementHealthSummary,
  deriveProjectTrackingMetrics,
  deriveRequirementListProgress,
  getProjectTrackingNextAction,
  isPlaceholderProjectEffectSummary,
} from './projectPriorityTrackingModel';

const projectChannelId = 'channel-project-owned-cars';

const createRequirementList = (): ChannelList => ({
  channelId: projectChannelId,
  createdAt: '2026-06-24T10:00:00.000Z',
  createdBy: 'member-owner',
  fields: [],
  id: 'list-requirements',
  kind: 'custom' as ChannelList['kind'],
  sourceRefs: [getProjectRequirementListSourceRef(projectChannelId)],
  status: 'active',
  title: '需求 List',
  updatedAt: '2026-06-24T10:00:00.000Z',
});

const createRequirementItem = (overrides: Partial<ChannelListItem> = {}): ChannelListItem => ({
  channelId: projectChannelId,
  createdAt: '2026-06-24T10:00:00.000Z',
  createdBy: 'member-owner',
  fieldValues: {
    PRD链接: 'https://docs.local/prd-1',
    完成日期: '2026-07-20',
    开发负责人: '研发 A',
    标题: '收车定价需求',
    测试负责人: 'QA A',
    产品经理: 'PM A',
  },
  id: 'item-1',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  listId: 'list-requirements',
  order: 1,
  sourceRefs: [],
  status: 'open',
  title: '收车定价需求',
  updatedAt: '2026-06-24T10:00:00.000Z',
  ...overrides,
});

describe('projectPriorityTrackingModel', () => {
  it('summarizes requirement health gaps', () => {
    expect(buildRequirementHealthSummary(0, 0, 0)).toBe('需求 List 健康：未发现逾期、负责人或 PRD 链接缺口。');
    expect(buildRequirementHealthSummary(2, 1, 0)).toBe('需求 List 健康：逾期 2、负责人缺失 1。');
  });

  it('derives requirement list progress with overdue and missing-field gaps', () => {
    const healthyItem = createRequirementItem();
    const overdueItem = createRequirementItem({
      fieldValues: { 完成日期: '2026-06-20', 标题: '逾期需求' },
      id: 'item-2',
      title: '逾期需求',
    });
    const doneItem = createRequirementItem({ id: 'item-3', status: 'done', title: '已完成需求' });

    const progress = deriveRequirementListProgress(projectChannelId, [createRequirementList()], [
      healthyItem,
      overdueItem,
      doneItem,
    ]);

    expect(progress).toMatchObject({
      missingOwnerRequirementCount: 1,
      missingPrdLinkRequirementCount: 1,
      overdueRequirementCount: 1,
      requirementDone: 1,
      requirementTotal: 3,
    });
    expect(progress?.requirementGaps).toHaveLength(1);
    expect(progress?.requirementGaps[0]).toMatchObject({ issues: ['逾期', '负责人缺失', 'PRD 缺失'], title: '逾期需求' });
    expect(deriveRequirementListProgress('channel-unknown', [createRequirementList()], [])).toBeUndefined();
  });

  it('derives tracking metrics with fallback requirement counts', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const metrics = deriveProjectTrackingMetrics(
      item,
      calculateProjectPriorityScore(item, item.modelId),
      reviewProjectInitiationBrief(item),
    );

    expect(metrics.id).toBe(item.id);
    expect(metrics.requirementTotal).toBeGreaterThan(0);
    expect(metrics.requirementDone).toBeLessThanOrEqual(metrics.requirementTotal);
    expect(metrics.riskStars).toBeGreaterThanOrEqual(1);
    expect(metrics.riskStars).toBeLessThanOrEqual(5);
    expect(['内置 List', '外接 Jira']).toContain(metrics.executionSource);
  });

  it('prioritizes risk handling, then effect recap, then sync as next action', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const review = reviewProjectInitiationBrief(item);
    const metrics = deriveProjectTrackingMetrics(item, calculateProjectPriorityScore(item, item.modelId), review);

    expect(getProjectTrackingNextAction({ ...metrics, riskStars: 5 }, true).key).toBe('risk');
    expect(getProjectTrackingNextAction({ ...metrics, riskStars: 2 }, false).key).toBe('effect');
    expect(getProjectTrackingNextAction({ ...metrics, riskStars: 2 }, true).key).toBe('sync');
    expect(isPlaceholderProjectEffectSummary('待项目 Owner 补充上线效果')).toBe(true);
    expect(isPlaceholderProjectEffectSummary('转化率 +12%')).toBe(false);
  });

  it('builds a tracking sync draft with sections and source refs', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const review = reviewProjectInitiationBrief(item);
    const metrics = deriveProjectTrackingMetrics(item, calculateProjectPriorityScore(item, item.modelId), review);

    const draft = buildProjectTrackingSyncDraft(metrics, '转化率 +12%', 'https://analytics.local/p1');

    expect(draft.body).toContain(`项目跟进同步：${metrics.title}`);
    expect(draft.body).toContain('效果回收\n转化率 +12%\n分析链接：https://analytics.local/p1');
    expect(draft.body).toContain('暂无已关联的立项评审线程');
    expect(draft.sourceLabel).toBe(`项目跟进 · ${metrics.title}`);
    expect(draft.sourceRefs).toContain(`project-tracking:${metrics.id}`);
    expect(draft.sourceRefs).toContain(`channel:${metrics.channelId}`);
  });
});

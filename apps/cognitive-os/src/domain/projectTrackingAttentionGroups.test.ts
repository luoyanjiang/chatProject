import { describe, expect, it } from 'vitest';
import type { ProjectTrackingItem } from './projectPriorityTrackingModel';
import {
  buildProjectTrackingAttentionGroups,
  resolveProjectTrackingAttentionRow,
} from './projectTrackingAttentionGroups';

// 健康基线：需求推进中、无逾期/缺口、低风险。各用例只覆盖需要的字段。
const makeTrackingItem = (
  overrides: Partial<ProjectTrackingItem> & Pick<ProjectTrackingItem, 'id' | 'title'>,
): ProjectTrackingItem => ({
  brdCanvasTitle: '业务需求文档',
  executionSource: '内置 List',
  owner: '项目负责人',
  channelId: 'channel-project-demo',
  requirementListSummary: '需求 List 字段。',
  requirementDone: 6,
  requirementTotal: 10,
  requirementProgress: 60,
  overdueRequirementCount: 0,
  missingOwnerRequirementCount: 0,
  missingPrdLinkRequirementCount: 0,
  requirementGaps: [],
  requirementHealthSummary: '需求 List 健康。',
  workflowLabel: '租户统一工作流：项目需求交付',
  launchSummary: '需求推进中。',
  prdIssueSummary: 'PRD 就绪。',
  communicationIssueSummary: '讨论/文档已引用。',
  riskStars: 1,
  riskSummary: '风险可控。',
  effectSummary: '',
  effectLink: '',
  nextCheckpoint: '需求推进',
  ...overrides,
});

describe('project tracking attention groups', () => {
  it('groups a healthy in-progress project into 跟进中 with no todo', () => {
    const row = resolveProjectTrackingAttentionRow(makeTrackingItem({ id: 'p', title: '品类动效' }), false);

    expect(row.group).toBe('active');
    expect(row.rowTone).toBe('neutral');
    expect(row.todoLabel).toBe('无');
    expect(row.todoTone).toBe('ok');
    expect(row.effectLabel).toBe('—');
  });

  it('flags overdue + missing owner as a critical 需关注 row', () => {
    const row = resolveProjectTrackingAttentionRow(
      makeTrackingItem({
        id: 'p',
        title: '门店销售',
        requirementDone: 4,
        requirementTotal: 9,
        requirementProgress: 44,
        overdueRequirementCount: 1,
        missingOwnerRequirementCount: 1,
        riskStars: 3,
      }),
      false,
    );

    expect(row.group).toBe('attention');
    expect(row.rowTone).toBe('critical');
    expect(row.todoLabel).toBe('逾期1·缺责1');
    expect(row.todoTone).toBe('critical');
  });

  it('flags a launch-stage project without recorded effect as 待补录 (warning)', () => {
    const row = resolveProjectTrackingAttentionRow(
      makeTrackingItem({
        id: 'p',
        title: '自营收车',
        requirementDone: 7,
        requirementTotal: 10,
        requirementProgress: 70,
        riskStars: 2,
        nextCheckpoint: '上线观察',
      }),
      false,
    );
    // 70% 未进上线观察窗口 → 只是跟进中；补录仅在 >=80% 触发。
    expect(row.group).toBe('active');

    const observing = resolveProjectTrackingAttentionRow(
      makeTrackingItem({
        id: 'p2',
        title: '自营收车',
        requirementDone: 9,
        requirementTotal: 10,
        requirementProgress: 90,
        riskStars: 2,
        nextCheckpoint: '上线观察',
      }),
      false,
    );
    expect(observing.group).toBe('attention');
    expect(observing.rowTone).toBe('warning');
    expect(observing.todoLabel).toBe('待补录');
    expect(observing.effectLabel).toBe('待填写');
    expect(observing.effectTone).toBe('warning');
  });

  it('groups a delivered project with recorded effect into 可收尾 · 待复盘', () => {
    const row = resolveProjectTrackingAttentionRow(
      makeTrackingItem({
        id: 'p',
        title: '加盟商拓店',
        requirementDone: 10,
        requirementTotal: 10,
        requirementProgress: 100,
        riskStars: 1,
        nextCheckpoint: '效果回收',
      }),
      true,
    );

    expect(row.group).toBe('finishing');
    expect(row.todoLabel).toBe('待复盘');
    expect(row.effectLabel).toBe('已回收');
    expect(row.effectTone).toBe('ok');
  });

  it('orders groups 需关注 → 跟进中 → 可收尾 and drops empty groups', () => {
    const items = [
      makeTrackingItem({ id: 'healthy', title: '品类动效' }),
      makeTrackingItem({ id: 'risky', title: '门店销售', riskStars: 4, overdueRequirementCount: 2 }),
    ];
    const groups = buildProjectTrackingAttentionGroups(items, () => false);

    expect(groups.map((group) => group.key)).toEqual(['attention', 'active']);
    expect(groups[0].rows[0].item.title).toBe('门店销售');
    expect(groups[1].rows[0].item.title).toBe('品类动效');
  });

  it('sorts within a group by risk desc then completion asc', () => {
    const items = [
      makeTrackingItem({ id: 'a', title: 'A', riskStars: 3, requirementProgress: 50, missingPrdLinkRequirementCount: 1 }),
      makeTrackingItem({ id: 'b', title: 'B', riskStars: 4, requirementProgress: 60 }),
      makeTrackingItem({ id: 'c', title: 'C', riskStars: 4, requirementProgress: 30 }),
    ];
    const [attention] = buildProjectTrackingAttentionGroups(items, () => false);

    expect(attention.rows.map((row) => row.item.title)).toEqual(['C', 'B', 'A']);
  });
});

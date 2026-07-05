import { describe, expect, it } from 'vitest';
import {
  projectChannelHandleById,
  projectChannelIdById,
  projectChannelIdByTitle,
  projectInspectorSections,
  projectLifecycleStageLabelByStage,
  projectResourcePressureLabelByLevel,
  projectStageLabelByStage,
  resolveProjectChannelHandle,
  resolveProjectChannelId,
  reviewLabelByStatus,
  statusLabelByStatus,
} from './projectPriorityDisplayModel';
import { createDemoProjectPriorityItems } from './projectPriority';

describe('projectPriorityDisplayModel', () => {
  it('maps priority status and review status to chinese labels', () => {
    expect(statusLabelByStatus.approved).toBe('已批准');
    expect(statusLabelByStatus.submitted).toBe('已提交');
    expect(reviewLabelByStatus.ready).toBe('就绪');
    expect(reviewLabelByStatus.needs_review).toBe('需修订');
  });

  it('maps project channel stages and resource pressure to labels', () => {
    expect(projectStageLabelByStage.priority_review).toBe('优先级评审');
    expect(projectStageLabelByStage.under_committee_review).toBe('委员会评审');
    expect(projectResourcePressureLabelByLevel.high).toBe('高压力');
  });

  it('maps lifecycle stages to chinese labels for the header spine', () => {
    expect(projectLifecycleStageLabelByStage.prioritized).toBe('已发布优先级');
    expect(projectLifecycleStageLabelByStage.retrospective).toBe('复盘中');
    expect(projectLifecycleStageLabelByStage.rejected).toBe('立项退回');
  });

  it('exposes inspector sections and demo project channel routing map', () => {
    expect(projectInspectorSections.map((section) => section.key)).toEqual([
      'overview',
      'score',
      'charter',
      'ai',
      'decision',
      'handoff',
    ]);
    expect(projectChannelIdByTitle['自营收车']).toBe('channel-project-owned-cars');
    expect(projectChannelIdByTitle['DCN']).toBe('channel-project-dcn');
  });

  describe('resolveProjectChannelId', () => {
    it('prefers the stable priority-item id join over the mutable title', () => {
      // 即便标题被改名（rename）或与其它项目撞名，id 命中仍稳定解析到真实的项目频道。
      expect(
        resolveProjectChannelId({
          id: 'project-priority-owned-car-purchase',
          title: '被改过的名字',
          channelId: 'channel-project-management',
        }),
      ).toBe('channel-project-owned-cars');
      expect(projectChannelIdById['project-priority-dcn']).toBe('channel-project-dcn');
    });

    it('falls back to the legacy title map when the id is unknown', () => {
      // 立项快照派生项没有 id-map 条目，但标题命中时仍能解析（保留旧 fixture 行为）。
      expect(
        resolveProjectChannelId({
          id: 'project-priority-unmapped-snapshot',
          title: '自营收车',
          channelId: 'channel-project-management',
        }),
      ).toBe('channel-project-owned-cars');
    });

    it('falls back to the item channelId when neither id nor title resolves', () => {
      expect(
        resolveProjectChannelId({
          id: 'project-priority-unknown',
          title: '未登记项目',
          channelId: 'channel-project-owned-cars',
        }),
      ).toBe('channel-project-owned-cars');
    });

    it('keeps the resolved channel identical to the legacy title join for every demo item', () => {
      // 行为保持：对现有 demo 项，id-join 的结果与旧的 title-join 完全一致（纯健壮性提升，无回归）。
      for (const item of createDemoProjectPriorityItems('channel-project-management')) {
        expect(resolveProjectChannelId(item)).toBe(projectChannelIdByTitle[item.title] ?? item.channelId);
      }
    });
  });

  describe('resolveProjectChannelHandle', () => {
    it('renders the sidebar channel handle for a mapped project', () => {
      expect(
        resolveProjectChannelHandle({
          id: 'project-priority-owned-car-purchase',
          title: '自营收车',
          channelId: 'channel-project-management',
        }),
      ).toBe('自营收车');
      expect(projectChannelHandleById['channel-project-dcn']).toBe('DCN');
    });

    it('returns undefined for an unmapped channel so the cue can stay hidden', () => {
      expect(
        resolveProjectChannelHandle({
          id: 'project-priority-unknown',
          title: '未登记项目',
          channelId: 'channel-adhoc',
        }),
      ).toBeUndefined();
    });
  });
});

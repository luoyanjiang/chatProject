import { describe, expect, it } from 'vitest';
import { createDemoProjectPriorityItems } from './projectPriority';
import type { ProjectEffectRecap, ProjectEffectRecapConfirmation } from './projectPriorityMessageModel';
import {
  buildProjectRetrospectiveAcceptanceModel,
  buildProjectRetrospectiveMaterialPacket,
  buildProjectRetrospectiveNoteDraft,
  buildProjectRetrospectiveViewItems,
  getProjectRetrospectiveRecommendedEntryLabel,
  type ProjectRetrospectiveViewItem,
} from './projectPriorityRetrospectiveModel';

const buildViewItems = (
  effectRecapByTitle = new Map<string, ProjectEffectRecap>(),
  effectRecapConfirmationByTitle = new Map<string, ProjectEffectRecapConfirmation>(),
  trackingEffectSummaryByProjectId: Record<string, string> = {},
) => {
  const items = createDemoProjectPriorityItems('channel-project-management');
  const project = items[0];

  return buildProjectRetrospectiveViewItems(
    items,
    [
      {
        aiRetrospectiveDraft: 'AI 初步判断：效果基本符合预期。',
        currentProjection: '当前转化率 +9%',
        expectedMetric: '转化率 +8%',
        id: project.id,
        title: project.title,
      },
    ],
    'RICE',
    effectRecapByTitle,
    effectRecapConfirmationByTitle,
    new Map(),
    new Map(),
    new Map(),
    new Map(),
    new Map(),
    new Map(),
    new Map(),
    trackingEffectSummaryByProjectId,
  );
};

describe('projectPriorityRetrospectiveModel', () => {
  it('builds retrospective view items and drops learning rows without a project', () => {
    const [viewItem] = buildViewItems();

    expect(viewItem.aiJudgement).toBe('可生成学习提案');
    expect(viewItem.learningAction).toBe('生成知识提案');
    expect(viewItem.modelCalibration).toContain('RICE');

    const orphanRows = buildProjectRetrospectiveViewItems(
      [],
      [
        {
          aiRetrospectiveDraft: '草稿',
          currentProjection: '当前值',
          expectedMetric: '目标值',
          id: 'missing-project',
          title: '不存在的项目',
        },
      ],
      'RICE',
      new Map(),
      new Map(),
      new Map(),
      new Map(),
      new Map(),
      new Map(),
      new Map(),
      new Map(),
      new Map(),
    );
    expect(orphanRows).toEqual([]);
  });

  it('escalates judgement when effect recap confirmation asks for more data', () => {
    const [viewItem] = buildViewItems(
      new Map([
        [
          '自营收车',
          { link: 'https://analytics.local/p1', messageId: 'message-recap', projectTitle: '自营收车', summary: '转化率 +9%' },
        ],
      ]),
      new Map([
        [
          '自营收车',
          {
            actionLabel: 'PMO 暂缓复盘定稿，回到项目频道补充数据证据和分析链接。',
            messageId: 'message-confirmation',
            projectTitle: '自营收车',
            statusLabel: '数据需补充',
            voteCount: 1,
          },
        ],
      ]),
    );

    expect(viewItem.aiJudgement).toBe('效果待补证');
    expect(viewItem.learningAction).toBe('回项目频道补证');
    expect(getProjectRetrospectiveRecommendedEntryLabel(viewItem)).toBe('生成效果回收追问');
  });

  it('derives the acceptance model status from document and evidence gates', () => {
    const [viewItem] = buildViewItems();
    const pendingModel = buildProjectRetrospectiveAcceptanceModel(viewItem);

    expect(pendingModel.statusLabel).toBe('待项目频道复盘文档');
    expect(pendingModel.gates.find((gate) => gate.label === '复盘文档')?.statusLabel).toBe('待补齐');

    const readyModel = buildProjectRetrospectiveAcceptanceModel({
      ...viewItem,
      effectRecapConfirmation: {
        actionLabel: '项目频道已确认上线效果，可继续生成复盘文档和知识提案。',
        messageId: 'message-confirmation',
        projectTitle: viewItem.title,
        statusLabel: '效果已确认',
        voteCount: 2,
      },
      effectRecapSummary: '转化率 +9%',
      retrospectiveNoteSummary: '复盘纪要已生成',
    } satisfies ProjectRetrospectiveViewItem);

    expect(readyModel.statusLabel).toBe('可进入验收');
  });

  it('builds material packet groups and the retrospective note draft', () => {
    const [viewItem] = buildViewItems();

    expect(buildProjectRetrospectiveMaterialPacket(viewItem).map((group) => group.label)).toEqual([
      '立项与证据',
      '评审与优先级',
      '执行与范围',
      '效果与风险',
      '复盘会议准备',
    ]);

    const draft = buildProjectRetrospectiveNoteDraft(viewItem);
    expect(draft.body).toContain(`项目复盘文档：${viewItem.title}`);
    expect(draft.documentPlacement).toMatchObject({
      channelId: 'channel-project-owned-cars',
      documentTitle: `${viewItem.title} 复盘文档`,
    });
    expect(draft.sourceRefs).toContain(`project-retrospective:${viewItem.id}`);
  });

  it('surfaces a tracking-recorded effect summary when there is no message effect recap', () => {
    const project = createDemoProjectPriorityItems('channel-project-management')[0];
    const [viewItem] = buildViewItems(new Map(), new Map(), {
      [project.id]: '试点转化率 +11%（跟进记录）',
    });

    expect(viewItem.effectRecapSummary).toBe('试点转化率 +11%（跟进记录）');
    expect(viewItem.currentProjection).toBe('试点转化率 +11%（跟进记录）');
    expect(viewItem.aiJudgement).toBe('已回收效果');
    expect(viewItem.learningAction).toBe('生成知识提案');
    expect(viewItem.retrospectiveDraft).toContain('已收到最近效果回收');
  });

  it('keeps the message-based effect recap when both a message recap and a tracking effect exist', () => {
    const project = createDemoProjectPriorityItems('channel-project-management')[0];
    const [viewItem] = buildViewItems(
      new Map([
        [
          project.title,
          {
            link: 'https://analytics.local/owned',
            messageId: 'message-recap',
            projectTitle: project.title,
            summary: '消息口径转化率 +9%',
          },
        ],
      ]),
      new Map(),
      { [project.id]: '跟进口径转化率 +5%' },
    );

    expect(viewItem.effectRecapSummary).toBe('消息口径转化率 +9%');
    expect(viewItem.effectRecapLink).toBe('https://analytics.local/owned');
    expect(viewItem.effectRecapMessageId).toBe('message-recap');
  });

  it('ignores placeholder tracking effect summaries so 复盘 stays unchanged', () => {
    const project = createDemoProjectPriorityItems('channel-project-management')[0];
    const [viewItem] = buildViewItems(new Map(), new Map(), {
      [project.id]: '待项目 Owner 补充上线效果',
    });

    expect(viewItem.effectRecapSummary).toBeUndefined();
    expect(viewItem.aiJudgement).toBe('可生成学习提案');
    expect(viewItem.learningAction).toBe('生成知识提案');
  });

  it('resolves the effect recap after a whitespace and decoration title variation', () => {
    const project = createDemoProjectPriorityItems('channel-project-management')[0];
    const [viewItem] = buildViewItems(
      new Map([
        [
          `【 ${project.title} 】`,
          {
            link: 'https://analytics.local/decorated',
            messageId: 'message-decorated',
            projectTitle: project.title,
            summary: '装饰标题口径转化率 +7%',
          },
        ],
      ]),
    );

    expect(viewItem.effectRecapSummary).toBe('装饰标题口径转化率 +7%');
    expect(viewItem.effectRecapMessageId).toBe('message-decorated');
  });
});

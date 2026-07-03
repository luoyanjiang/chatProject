import { describe, expect, it } from 'vitest';
import { buildProjectRetrospectiveAcceptanceQueue } from './projectRetrospectiveAcceptanceQueueModel';

const baseRetrospectiveItem = {
  aiJudgement: '待材料',
  channelId: 'channel-project-owned-cars',
  currentProjection: '等待上线效果回收',
  expectedMetric: '收车转化率提升 12%',
  hypothesisSummary: '等待项目频道补充假设验证和数据口径。',
  knowledgeProposal: '沉淀自营收车高价值线索识别模式。',
  learningAction: '生成项目频道复盘文档',
  modelCalibration: '若效果不足，下调 reach 置信度并增加数据证据权重。',
  owner: '增长产品负责人',
  project: {
    evidenceRefs: ['canvas:brd-owned-cars', 'secret://effect-report-token', 'credential:jira-sync'],
    implementationStrategy: '先覆盖 5 城高价值车源，再根据效果扩量。',
    risks: ['门店执行节奏不一致', '线索质量判断存在样本偏差'],
    scope: '自营收车高价值线索识别和门店跟进闭环。',
  },
  title: '自营收车',
};

describe('projectRetrospectiveAcceptanceQueueModel', () => {
  it('builds 20 PMO acceptance tasks with evidence gaps first', () => {
    const queue = buildProjectRetrospectiveAcceptanceQueue({
      generatedBy: 'project-management-agent',
      item: baseRetrospectiveItem,
      now: '2026-07-03T05:00:00.000Z',
      recommendedEntryLabel: '生成项目频道复盘文档',
    });

    expect(queue.summary).toEqual({
      archivedItems: 0,
      blockedItems: 8,
      laneCount: 5,
      readyItems: 6,
      totalItems: 20,
      watchItems: 6,
    });
    expect(queue.items).toHaveLength(20);
    expect(queue.lanes).toHaveLength(5);
    expect(queue.focusQueue[0]).toMatchObject({
      label: '效果证据确认',
      nextAction: '回项目频道补充上线效果、分析链接和样本口径。',
      status: 'blocked',
    });
    expect(queue.lanes.find((lane) => lane.key === 'effect_hypothesis')).toMatchObject({
      blockedCount: 3,
      label: '效果与假设',
    });
    expect(queue.items.flatMap((item) => item.evidenceRefs)).not.toContain('secret://effect-report-token');
    expect(queue.items.flatMap((item) => item.evidenceRefs)).not.toContain('credential:jira-sync');
    expect(queue.digest.body).toContain('8 项待项目频道补证');
  });

  it('marks archived retrospectives as low-noise archive checks', () => {
    const queue = buildProjectRetrospectiveAcceptanceQueue({
      generatedBy: 'project-management-agent',
      item: {
        ...baseRetrospectiveItem,
        effectRecapConfirmation: {
          actionLabel: '效果已确认，可归档。',
          statusLabel: '效果已确认',
          voteCount: 4,
        },
        effectRecapSummary: '试点城市收车转化率提升 13%，样本口径已确认。',
        knowledgeProposalConfirmation: {
          actionLabel: '可回流 OntoCore。',
          statusLabel: '确认可回流',
          voteCount: 3,
        },
        knowledgeProposalSummary: '高价值车源线索评分适用于 5 城试点。',
        learningArchiveConfirmation: {
          actionLabel: '项目频道已归档。',
          statusLabel: '已归档',
          voteCount: 3,
        },
        learningArchiveSummary: '已归档复盘文档、知识提案和模型校准建议。',
        ontocoreReturnConfirmation: {
          actionLabel: 'OntoCore 已确认。',
          statusLabel: '确认准确',
          voteCount: 3,
        },
        ontocoreReturnRequestSummary: '已生成 OntoCore 学习回流请求。',
        retrospectiveNoteSummary: '项目频道 Canvas 复盘文档已完成。',
      },
      now: '2026-07-03T05:00:00.000Z',
      recommendedEntryLabel: '查看学习归档',
    });

    expect(queue.summary.archivedItems).toBe(20);
    expect(queue.summary.blockedItems).toBe(0);
    expect(queue.focusQueue).toHaveLength(0);
    expect(queue.digest.body).toContain('20 项已归档');
  });
});

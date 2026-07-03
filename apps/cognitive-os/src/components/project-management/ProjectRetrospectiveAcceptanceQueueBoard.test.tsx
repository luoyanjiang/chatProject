/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildProjectRetrospectiveAcceptanceQueue } from '../projectRetrospectiveAcceptanceQueueModel';
import { ProjectRetrospectiveAcceptanceQueueBoard } from './ProjectRetrospectiveAcceptanceQueueBoard';

const queue = buildProjectRetrospectiveAcceptanceQueue({
  generatedBy: 'project-management-agent',
  item: {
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
      evidenceRefs: ['canvas:brd-owned-cars'],
      implementationStrategy: '先覆盖 5 城高价值车源，再根据效果扩量。',
      risks: ['门店执行节奏不一致', '线索质量判断存在样本偏差'],
      scope: '自营收车高价值线索识别和门店跟进闭环。',
    },
    title: '自营收车',
  },
  now: '2026-07-03T05:00:00.000Z',
  recommendedEntryLabel: '生成项目频道复盘文档',
});

describe('ProjectRetrospectiveAcceptanceQueueBoard', () => {
  it('renders the 20-item retrospective acceptance queue without flattening every task', async () => {
    const user = userEvent.setup();
    const onExecuteItem = vi.fn();

    render(<ProjectRetrospectiveAcceptanceQueueBoard onExecuteItem={onExecuteItem} queue={queue} />);

    const board = screen.getByRole('region', { name: '复盘验收调度队列' });
    expect(within(board).getByRole('heading', { name: '验收调度' })).toBeTruthy();
    expect(within(board).getByText('20 项验收')).toBeTruthy();
    expect(within(board).getByRole('region', { name: '验收焦点队列' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '验收分组' })).toBeTruthy();
    expect(within(board).getByRole('region', { name: '调度摘要' })).toBeTruthy();
    expect(within(board).getByText('效果证据确认')).toBeTruthy();
    expect(within(board).getAllByRole('button', { name: /处理验收项：/ })).toHaveLength(6);

    await user.click(within(board).getByRole('button', { name: '处理验收项：效果证据确认' }));

    expect(onExecuteItem).toHaveBeenCalledWith(queue.focusQueue[0]);
  });
});

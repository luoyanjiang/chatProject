/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelCanvasEvidenceWorkbench } from './ChannelCanvasEvidenceWorkbench';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelMessage } from '../domain/types';

const canvas: ChannelCanvas = {
  id: 'canvas-sales-validation',
  channelId: 'channel-sales',
  createdAt: '2026-06-19T00:00:00.000Z',
  createdBy: 'member-sales-owner',
  purpose: 'idea_validation',
  sourceRefs: ['channel:channel-sales', 'idea:idea-roi'],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-06-19T00:00:00.000Z',
};

const evidenceBlock: ChannelCanvasBlock = {
  id: 'canvas-block-sales-validation-1',
  body: '预算委员会需要 champion 可以直接转述的一页 ROI 材料。',
  canvasId: canvas.id,
  channelId: canvas.channelId,
  createdAt: '2026-06-19T00:00:00.000Z',
  createdBy: 'member-sales-owner',
  kind: 'assumption',
  linkedIdeaIds: ['idea-roi'],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: ['channel:channel-sales', 'idea:idea-roi', 'message:message-sales-1'],
  title: '预算审批假设',
  updatedAt: '2026-06-19T00:00:00.000Z',
};

const message: ChannelMessage = {
  id: 'message-sales-1',
  authorId: 'member-sales-owner',
  authorKind: 'human',
  authorName: '销售负责人',
  authorRole: '频道创建者',
  channelId: canvas.channelId,
  content: '最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。',
  createdAt: '2026-06-18T09:00:00.000Z',
  kind: 'message',
};

describe('ChannelCanvasEvidenceWorkbench', () => {
  afterEach(() => {
    cleanup();
  });

  it('groups document sources excerpts and gaps into compact evidence tabs', async () => {
    const handleCreateAnnotation = vi.fn(() => true);
    const handleCreateGapListItem = vi.fn(() => true);
    render(
      <ChannelCanvasEvidenceWorkbench
        blocks={[evidenceBlock]}
        canvas={canvas}
        messages={[message]}
        onCreateAnnotation={handleCreateAnnotation}
        onCreateGapListItem={handleCreateGapListItem}
      />,
    );

    const workbench = screen.getByRole('region', { name: 'Idea 验证文档 证据工作台' });
    expect(within(workbench).getByText('message:message-sales-1')).toBeTruthy();
    expect(within(workbench).getByText(/最近三个中型客户/)).toBeTruthy();

    await userEvent.click(within(workbench).getByRole('tab', { name: '摘录' }));
    expect(await within(workbench).findByText('预算审批假设')).toBeTruthy();
    expect(within(workbench).getByText(/预算委员会需要 champion/)).toBeTruthy();
    await userEvent.click(within(workbench).getAllByRole('button', { name: '批注' })[0]);
    expect(handleCreateAnnotation).toHaveBeenCalledWith(
      expect.objectContaining({
        label: '预算审批假设',
        sourceRefs: expect.arrayContaining(['message:message-sales-1']),
      }),
    );
    expect(within(workbench).getByRole('button', { name: '已批注' }).getAttribute('disabled')).not.toBeNull();

    await userEvent.click(within(workbench).getByRole('tab', { name: '待补' }));
    expect(await within(workbench).findByText('当前证据结构可用于 AI 摘要和人工复核。')).toBeTruthy();
  });

  it('keeps the empty state actionable without blocking document editing', async () => {
    const handleCreateGapListItem = vi.fn(() => true);
    render(
      <ChannelCanvasEvidenceWorkbench
        blocks={[]}
        canCreateGapListItem={false}
        canvas={{ ...canvas, sourceRefs: [] }}
        messages={[]}
        onCreateGapListItem={handleCreateGapListItem}
      />,
    );

    const workbench = screen.getByRole('region', { name: 'Idea 验证文档 证据工作台' });
    expect(within(workbench).getByText('暂无来源。先从消息、线程或搜索结果写入文档。')).toBeTruthy();

    await userEvent.click(within(workbench).getByRole('tab', { name: '待补' }));
    expect(await within(workbench).findByText('文档还没有显式来源引用，建议先从频道消息、线程或搜索结果写入。')).toBeTruthy();
    expect(within(workbench).getAllByRole('button', { name: '先创建频道 List' })[0].getAttribute('disabled')).not.toBeNull();
  });

  it('creates List items from evidence gaps when a channel List is available', async () => {
    const handleCreateGapListItem = vi.fn(() => true);
    const handleRequestGapAgentReview = vi.fn(() => true);
    render(
      <ChannelCanvasEvidenceWorkbench
        blocks={[]}
        canvas={{ ...canvas, sourceRefs: [] }}
        gapListTargetLabel="项目任务表"
        messages={[message]}
        onCreateGapListItem={handleCreateGapListItem}
        onRequestGapAgentReview={handleRequestGapAgentReview}
      />,
    );

    const workbench = screen.getByRole('region', { name: 'Idea 验证文档 证据工作台' });
    await userEvent.click(within(workbench).getByRole('tab', { name: '待补' }));
    await userEvent.click(within(workbench).getAllByRole('button', { name: '请 Agent 审阅' })[0]);
    expect(handleRequestGapAgentReview).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'no-explicit-source',
        severity: 'empty',
      }),
    );
    expect(within(workbench).getByRole('button', { name: '已发起审阅' }).getAttribute('disabled')).not.toBeNull();

    await userEvent.click(within(workbench).getAllByRole('button', { name: '建 List 项' })[0]);

    expect(handleCreateGapListItem).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'no-explicit-source',
        severity: 'empty',
      }),
    );
    expect(within(workbench).getByRole('button', { name: '已建 List 项' }).getAttribute('disabled')).not.toBeNull();
  });

  it('resolves ontocore source refs into an entity card on hover', async () => {
    const user = userEvent.setup();
    const onResolveOntoCoreRefs = vi.fn(async () => ({
      configured: true,
      notFound: [],
      items: [
        {
          rid: 'ri.account-42',
          objectTypeRid: 'ri.object-type.account',
          ontologyRid: 'ri.ontology.core',
          primaryKey: 'account-42',
          displayName: 'Acme 大客户',
          summary: '战略客户，年度合同 200 万。',
          keyProps: [{ label: '区域', value: '华东' }],
          url: 'https://ontocore.example.com/objects/account-42',
          asOf: '2026-07-05T00:00:00.000Z',
          markings: ['pii'],
        },
      ],
    }));
    render(
      <ChannelCanvasEvidenceWorkbench
        blocks={[{ ...evidenceBlock, sourceRefs: ['ontocore:ri.account-42'] }]}
        canvas={{ ...canvas, sourceRefs: ['ontocore:ri.account-42'] }}
        messages={[]}
        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
      />,
    );

    const workbench = screen.getByRole('region', { name: 'Idea 验证文档 证据工作台' });
    await user.hover(within(workbench).getByRole('button', { name: /ontocore:ri.account-42/ }));

    const card = await within(workbench).findByRole('tooltip');
    expect(card.textContent).toContain('Acme 大客户');
    expect(onResolveOntoCoreRefs).toHaveBeenCalledWith(['ri.account-42']);
  });

  it('keeps ontocore source refs as a pure badge without a resolver (mock mode)', () => {
    render(
      <ChannelCanvasEvidenceWorkbench
        blocks={[{ ...evidenceBlock, sourceRefs: ['ontocore:ri.account-42'] }]}
        canvas={{ ...canvas, sourceRefs: ['ontocore:ri.account-42'] }}
        messages={[]}
      />,
    );

    const workbench = screen.getByRole('region', { name: 'Idea 验证文档 证据工作台' });
    expect(within(workbench).getAllByText('ontocore:ri.account-42').length).toBeGreaterThan(0);
    expect(within(workbench).queryByRole('button', { name: /ontocore:ri.account-42/ })).toBeNull();
  });
});

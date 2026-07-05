/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';

const html2canvasMock = vi.fn();

vi.mock('html2canvas', () => ({
  default: html2canvasMock,
}));

const canvas: ChannelCanvas = {
  channelId: 'channel-sales',
  createdAt: '2026-07-04T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'canvas-1',
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-07-04T09:00:00.000Z',
};

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '<p>默认内容</p>',
  canvasId: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-07-04T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-1',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '默认块',
  updatedAt: '2026-07-04T09:00:00.000Z',
  ...patch,
});

describe('channel canvas export model (dom)', () => {
  afterEach(() => {
    html2canvasMock.mockReset();
    document.body.innerHTML = '';
  });

  it('exports semantic markdown with headings, todos, tables, quotes and source footnotes', async () => {
    const { getChannelCanvasExportMarkdown } = await import('./channelCanvasExportModel');
    const markdown = getChannelCanvasExportMarkdown(canvas, [
      createBlock({
        body: '<h3>背景</h3><p>正文段落带<strong>重点</strong></p><h4>细节</h4><blockquote>引用一句话</blockquote><ul><li>要点一</li></ul>',
        id: 'block-note',
        sourceRefs: ['message:message-sales-1', 'canvas:canvas-competitive'],
        title: '假设梳理',
      }),
      createBlock({
        body: '- [ ] 跑通实验\n- [x] 记录结论',
        id: 'block-todo',
        noteFormat: 'todo',
        sourceRefs: ['message:message-sales-1'],
        title: '任务清单',
      }),
      createBlock({
        body: '| 指标 | 数值 |\n| --- | --- |\n| 转化率 | 12% |',
        id: 'block-table',
        noteFormat: 'table',
        title: '指标表',
      }),
    ]);

    expect(markdown).toContain('# Idea 验证文档');
    expect(markdown).toContain('## 假设梳理[^1][^2]');
    expect(markdown).toContain('## 背景');
    expect(markdown).toContain('正文段落带**重点**');
    expect(markdown).toContain('### 细节');
    expect(markdown).toContain('> 引用一句话');
    expect(markdown).toContain('- 要点一');
    // 同一来源复用同一脚注编号。
    expect(markdown).toContain('## 任务清单[^1]');
    expect(markdown).toContain('- [ ] 跑通实验');
    expect(markdown).toContain('- [x] 记录结论');
    expect(markdown).toContain('| 指标 | 数值 |');
    expect(markdown).toContain('| --- | --- |');
    expect(markdown).toContain('| 转化率 | 12% |');
    expect(markdown).toContain('## 来源');
    expect(markdown).toContain('[^1]: message:message-sales-1');
    expect(markdown).toContain('[^2]: canvas:canvas-competitive');
    expect(markdown.indexOf('## 来源')).toBeGreaterThan(markdown.indexOf('| 转化率 | 12% |'));
  });

  it('captures the rendered document node into a png long image via html2canvas', async () => {
    const { captureChannelCanvasDocumentImageBlob, createChannelCanvasExportBlob } = await import(
      './channelCanvasExportModel'
    );
    const documentNode = document.createElement('article');
    documentNode.className = 'slack-canvas-document width-standard';
    document.body.appendChild(documentNode);
    const pngBlob = new Blob(['png-bytes'], { type: 'image/png' });
    html2canvasMock.mockResolvedValue({
      toBlob: (callback: (blob: Blob | null) => void) => callback(pngBlob),
    } as unknown as HTMLCanvasElement);

    const capturedBlob = await captureChannelCanvasDocumentImageBlob(documentNode);
    expect(capturedBlob?.type).toBe('image/png');
    expect(html2canvasMock).toHaveBeenCalledWith(documentNode, expect.objectContaining({ logging: false }));

    const exportedBlob = await createChannelCanvasExportBlob(canvas, [createBlock({})], 'image');
    expect(exportedBlob.type).toBe('image/png');
  });

  it('falls back to the svg snapshot when html2canvas fails or the node is missing', async () => {
    const { createChannelCanvasExportBlob } = await import('./channelCanvasExportModel');

    // 无文档节点：直接走 SVG 快照。
    const withoutNodeBlob = await createChannelCanvasExportBlob(canvas, [createBlock({})], 'image');
    expect(withoutNodeBlob.type).toBe('image/svg+xml');
    expect(html2canvasMock).not.toHaveBeenCalled();

    // 有节点但截图失败（如受限环境）：回退 SVG 快照。
    const documentNode = document.createElement('article');
    documentNode.className = 'slack-canvas-document';
    document.body.appendChild(documentNode);
    html2canvasMock.mockRejectedValue(new Error('canvas unsupported'));
    const fallbackBlob = await createChannelCanvasExportBlob(canvas, [createBlock({})], 'image');
    expect(fallbackBlob.type).toBe('image/svg+xml');
  });
});

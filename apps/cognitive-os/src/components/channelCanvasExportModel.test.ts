import { describe, expect, it } from 'vitest';
import {
  createChannelCanvasExportBlob,
  getChannelCanvasExportLines,
  sanitizeChannelCanvasExportFileName,
} from './channelCanvasExportModel';
import { serializeChannelCanvasMediaPayload } from './channelCanvasMediaModel';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';

const canvas: ChannelCanvas = {
  channelId: 'channel-sales',
  createdAt: '2026-05-23T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'canvas-1',
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-05-23T09:00:00.000Z',
};

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '<p>默认内容</p>',
  canvasId: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-05-23T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-1',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '默认块',
  updatedAt: '2026-05-23T09:00:00.000Z',
  ...patch,
});

describe('channel canvas export model', () => {
  it('sanitizes export file names', () => {
    expect(sanitizeChannelCanvasExportFileName('  A/B: C*D  ')).toBe('A-B--C-D');
    expect(sanitizeChannelCanvasExportFileName('   ')).toBe('未命名文档');
  });

  it('builds export lines from text and media blocks', () => {
    const lines = getChannelCanvasExportLines(canvas, [
      createBlock({ body: '<p>验证假设<br>退出标准</p>', title: '验证假设' }),
      createBlock({
        body: serializeChannelCanvasMediaPayload({
          dataUrl: 'data:image/png;base64,abc',
          mimeType: 'image/png',
          name: 'chart.png',
          size: 1024,
        }),
        id: 'image-block',
        kind: 'image',
        title: '图表',
      }),
    ]);

    expect(lines).toEqual([
      'Idea 验证文档',
      '',
      '验证假设',
      '验证假设\n退出标准',
      '图表',
      '图片：chart.png (image/png, 1.0 KB)',
    ]);
  });

  it('creates image, word, and pdf blobs', async () => {
    const blocks = [createBlock({ body: '<p>验证内容</p>', title: '正文' })];
    const imageBlob = createChannelCanvasExportBlob(canvas, blocks, 'image');
    const wordBlob = createChannelCanvasExportBlob(canvas, blocks, 'word');
    const pdfBlob = createChannelCanvasExportBlob(canvas, blocks, 'pdf');

    expect(imageBlob.type).toBe('image/svg+xml');
    expect(await imageBlob.text()).toContain('<svg');
    expect(wordBlob.type).toBe('application/msword');
    expect(await wordBlob.text()).toContain('<h1>Idea 验证文档</h1>');
    expect(pdfBlob.type).toBe('application/pdf');
    expect(await pdfBlob.text()).toMatch(/^%PDF-1\.4/);
  });
});

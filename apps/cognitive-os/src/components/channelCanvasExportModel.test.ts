import { describe, expect, it } from 'vitest';
import {
  channelCanvasDocxExportMimeType,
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

  it('creates image, markdown, docx, and unicode-safe pdf blobs', async () => {
    const blocks = [createBlock({ body: '<p>验证内容</p>', title: '正文' })];
    const imageBlob = await createChannelCanvasExportBlob(canvas, blocks, 'image');
    const markdownBlob = await createChannelCanvasExportBlob(canvas, blocks, 'markdown');
    const docxBlob = await createChannelCanvasExportBlob(canvas, blocks, 'docx', {
      creatorLabel: '销售负责人',
      lastEditorLabel: 'AI 专家同事',
      pathSegments: ['频道文档', '验证档案', 'Idea 验证文档'],
    });
    const pdfBlob = await createChannelCanvasExportBlob(canvas, blocks, 'pdf', {
      creatorLabel: '销售负责人',
      lastEditorLabel: 'AI 专家同事',
      pathSegments: ['频道文档', '验证档案', 'Idea 验证文档'],
    });

    expect(imageBlob.type).toBe('image/svg+xml');
    expect(await imageBlob.text()).toContain('<svg');
    expect(markdownBlob.type).toBe('text/markdown;charset=utf-8');
    expect(await markdownBlob.text()).toContain('# Idea 验证文档');
    expect(docxBlob.type).toBe(channelCanvasDocxExportMimeType);
    const docxHeader = new Uint8Array(await docxBlob.arrayBuffer()).slice(0, 4);
    expect(Array.from(docxHeader)).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const docxText = new TextDecoder().decode(await docxBlob.arrayBuffer());
    expect(docxText).toContain('word/document.xml');
    expect(docxText).not.toContain('word/media/');
    expect(pdfBlob.type).toBe('application/pdf');
    const pdfText = await pdfBlob.text();
    expect(pdfText).toMatch(/^%PDF-1\.4/);
    expect(pdfText).toContain('/UniGB-UCS2-H');
    expect(pdfText).toContain('<FEFF');
    expect(pdfText).not.toContain('/Subtype /Image');
  });
});

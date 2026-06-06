import { describe, expect, it } from 'vitest';
import {
  clampChannelCanvasImageDisplayHeight,
  clampChannelCanvasImageDisplayWidth,
  formatChannelCanvasFileSize,
  getChannelCanvasMediaExportText,
  parseChannelCanvasMediaPayload,
  serializeChannelCanvasMediaPayload,
  type ChannelCanvasMediaPayload,
} from './channelCanvasMediaModel';
import type { ChannelCanvasBlock } from '../domain/types';

describe('channel canvas media model', () => {
  it('parses and serializes media payloads with display dimensions', () => {
    const payload: ChannelCanvasMediaPayload = {
      dataUrl: 'data:image/png;base64,abc',
      displayHeight: 240,
      displayWidth: 480,
      mimeType: 'image/png',
      name: 'chart.png',
      size: 2048,
    };

    expect(parseChannelCanvasMediaPayload(serializeChannelCanvasMediaPayload(payload))).toEqual(payload);
    expect(parseChannelCanvasMediaPayload('not-json')).toBeUndefined();
    expect(parseChannelCanvasMediaPayload(JSON.stringify({ mimeType: 'image/png' }))).toBeUndefined();
  });

  it('formats sizes and clamps image display dimensions', () => {
    expect(formatChannelCanvasFileSize(0)).toBe('大小未知');
    expect(formatChannelCanvasFileSize(512)).toBe('512 B');
    expect(formatChannelCanvasFileSize(1536)).toBe('1.5 KB');
    expect(formatChannelCanvasFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
    expect(clampChannelCanvasImageDisplayWidth(80)).toBe(180);
    expect(clampChannelCanvasImageDisplayWidth(3000)).toBe(2400);
    expect(clampChannelCanvasImageDisplayHeight(60)).toBe(120);
    expect(clampChannelCanvasImageDisplayHeight(1200)).toBe(900);
  });

  it('describes image and attachment blocks for exports', () => {
    const imageBlock: ChannelCanvasBlock = {
      body: serializeChannelCanvasMediaPayload({
        dataUrl: 'data:image/png;base64,abc',
        mimeType: 'image/png',
        name: 'roadmap.png',
        size: 1024,
      }),
      canvasId: 'canvas-1',
      channelId: 'channel-sales',
      createdAt: '2026-05-23T09:00:00.000Z',
      createdBy: 'member-sales-owner',
      id: 'block-image',
      kind: 'image',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order: 1,
      sourceRefs: [],
      title: '路线图',
      updatedAt: '2026-05-23T09:00:00.000Z',
    };
    const attachmentBlock: ChannelCanvasBlock = {
      ...imageBlock,
      body: '',
      id: 'block-attachment',
      kind: 'attachment',
    };

    expect(getChannelCanvasMediaExportText(imageBlock)).toBe('图片：roadmap.png (image/png, 1.0 KB)');
    expect(getChannelCanvasMediaExportText(attachmentBlock)).toBe('附件未选择');
  });
});

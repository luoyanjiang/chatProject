import { describe, expect, it } from 'vitest';
import {
  channelCanvasDocumentWidths,
  defaultChannelCanvasDocumentWidthKey,
  getChannelCanvasDocumentWidth,
  getChannelCanvasDocumentWidthClassName,
  getChannelCanvasDocumentWidthToggleTitle,
  getNextChannelCanvasDocumentWidthKey,
  isChannelCanvasDocumentWidthKey,
  resolveChannelCanvasDocumentWidthKey,
} from './channelCanvasDocumentWidthModel';

describe('channelCanvasDocumentWidthModel', () => {
  it('提供标准 820 / 超宽 1120 两档内容列宽度，符合排版定稿', () => {
    expect(channelCanvasDocumentWidths.map((width) => width.key)).toEqual(['standard', 'wide']);

    const standard = getChannelCanvasDocumentWidth('standard');
    expect(standard.label).toBe('标准宽度');
    expect(standard.maxWidth).toBe(820);

    const wide = getChannelCanvasDocumentWidth('wide');
    expect(wide.label).toBe('超宽');
    expect(wide.maxWidth).toBe(1120);
  });

  it('默认标准宽度，未知取值回退默认值', () => {
    expect(defaultChannelCanvasDocumentWidthKey).toBe('standard');
    expect(isChannelCanvasDocumentWidthKey('standard')).toBe(true);
    expect(isChannelCanvasDocumentWidthKey('wide')).toBe(true);
    expect(isChannelCanvasDocumentWidthKey('full')).toBe(false);
    expect(resolveChannelCanvasDocumentWidthKey('wide')).toBe('wide');
    expect(resolveChannelCanvasDocumentWidthKey('legacy-full')).toBe('standard');
    expect(resolveChannelCanvasDocumentWidthKey(undefined)).toBe('standard');
    expect(resolveChannelCanvasDocumentWidthKey(42)).toBe('standard');
  });

  it('宽度切换在两档之间循环', () => {
    expect(getNextChannelCanvasDocumentWidthKey('standard')).toBe('wide');
    expect(getNextChannelCanvasDocumentWidthKey('wide')).toBe('standard');
  });

  it('输出文档列宽 className 供画布分派', () => {
    expect(getChannelCanvasDocumentWidthClassName('standard')).toBe('width-standard');
    expect(getChannelCanvasDocumentWidthClassName('wide')).toBe('width-wide');
  });

  it('切换按钮标题说明目标宽度', () => {
    expect(getChannelCanvasDocumentWidthToggleTitle('standard')).toBe('切换为超宽（1120px，适合表格）');
    expect(getChannelCanvasDocumentWidthToggleTitle('wide')).toBe('切换为标准宽度（820px）');
  });
});

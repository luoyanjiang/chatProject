/**
 * 文档排版定稿（2026-07-03 Accepted Design Decision #3 · 风格 A「Notion 极简」）：
 * 编辑区内容列居中，标准宽 ~820px；「超宽」~1120px 适合表格等宽内容。
 * 宽度偏好随快照 `uiState.documentCanvasWidth` 持久化（对齐 3.1 navigationTheme 模式）。
 */
export type ChannelCanvasDocumentWidthKey = 'standard' | 'wide';

export interface ChannelCanvasDocumentWidthDefinition {
  key: ChannelCanvasDocumentWidthKey;
  label: string;
  /** 内容列 max-width（px），与 App.css 的 width-standard / width-wide 保持一致。 */
  maxWidth: number;
}

export const channelCanvasDocumentWidths: ChannelCanvasDocumentWidthDefinition[] = [
  {
    key: 'standard',
    label: '标准宽度',
    maxWidth: 820,
  },
  {
    key: 'wide',
    label: '超宽',
    maxWidth: 1120,
  },
];

export const defaultChannelCanvasDocumentWidthKey: ChannelCanvasDocumentWidthKey = 'standard';

export function isChannelCanvasDocumentWidthKey(value: unknown): value is ChannelCanvasDocumentWidthKey {
  return channelCanvasDocumentWidths.some((width) => width.key === value);
}

export function resolveChannelCanvasDocumentWidthKey(value: unknown): ChannelCanvasDocumentWidthKey {
  return isChannelCanvasDocumentWidthKey(value) ? value : defaultChannelCanvasDocumentWidthKey;
}

export function getChannelCanvasDocumentWidth(key: ChannelCanvasDocumentWidthKey): ChannelCanvasDocumentWidthDefinition {
  return channelCanvasDocumentWidths.find((width) => width.key === key) ?? channelCanvasDocumentWidths[0];
}

export function getNextChannelCanvasDocumentWidthKey(
  current: ChannelCanvasDocumentWidthKey,
): ChannelCanvasDocumentWidthKey {
  const currentIndex = channelCanvasDocumentWidths.findIndex((width) => width.key === current);
  const nextIndex = (currentIndex + 1) % channelCanvasDocumentWidths.length;
  return channelCanvasDocumentWidths[nextIndex].key;
}

/** 文档列宽 className：挂在 `.slack-canvas-document` 上分派标准 / 超宽两档。 */
export function getChannelCanvasDocumentWidthClassName(key: ChannelCanvasDocumentWidthKey): string {
  return key === 'wide' ? 'width-wide' : 'width-standard';
}

/** 宽度切换按钮的 title：说明点击后切到哪一档。 */
export function getChannelCanvasDocumentWidthToggleTitle(current: ChannelCanvasDocumentWidthKey): string {
  const next = getChannelCanvasDocumentWidth(getNextChannelCanvasDocumentWidthKey(current));
  return next.key === 'wide'
    ? `切换为${next.label}（${next.maxWidth}px，适合表格）`
    : `切换为${next.label}（${next.maxWidth}px）`;
}

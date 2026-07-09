import type { ChannelCanvasBlock } from '../domain/types';
import { shouldShowChannelCanvasBlockTitleField } from './channelCanvasBlockModel';

/**
 * 文档排版定稿（3.4 · 风格 A + 章节蓝标）的可测样式分派：
 * - 章节语义：渲染标题行且标题非空的块承担章节标题（note 标题行映射 demo 的 h1 章节 19px），
 *   标题行前加 4×17px 圆角 accent 竖条（CSS ::before，见 App.css chapter-block）。
 * - 角标降噪：来源 refs / 评论数改为页边低调角标，块 hover 才现身；模板固定块锁标默认弱化、
 *   hover 经 title 展开提示。
 */
export function isChannelCanvasChapterHeadingBlock(block: ChannelCanvasBlock): boolean {
  return shouldShowChannelCanvasBlockTitleField(block) && block.title.trim().length > 0;
}

/** 章节块 className：挂在块 shell 上驱动章节蓝标与标题上方留白。 */
export function getChannelCanvasChapterBlockClassName(block: ChannelCanvasBlock): string {
  return isChannelCanvasChapterHeadingBlock(block) ? 'chapter-block' : '';
}

export type ChannelCanvasBlockMarginBadgeKey = 'comments' | 'lock' | 'refs';

export interface ChannelCanvasBlockMarginBadge {
  key: ChannelCanvasBlockMarginBadgeKey;
  label: string;
  /** hover-reveal：默认透明、块 hover 现身；lock-muted：默认弱化、hover 恢复不透明。 */
  className: string;
  /** 原生 title 提示：hover 展开的说明文案。 */
  title: string;
}

const marginBadgeBaseClassName = 'slack-canvas-block-margin-badge';

export function buildChannelCanvasBlockMarginBadges({
  commentCount = 0,
  isLocked = false,
  sourceRefCount = 0,
}: {
  commentCount?: number;
  isLocked?: boolean;
  sourceRefCount?: number;
}): ChannelCanvasBlockMarginBadge[] {
  const badges: ChannelCanvasBlockMarginBadge[] = [];

  if (isLocked) {
    badges.push({
      key: 'lock',
      label: '固定',
      className: `${marginBadgeBaseClassName} lock-muted`,
      title: '项目立项模板固定块：不能删除或转类型，可编辑内容或新增补充块。',
    });
  }
  if (sourceRefCount > 0) {
    badges.push({
      key: 'refs',
      label: `来源 ${sourceRefCount}`,
      className: `${marginBadgeBaseClassName} hover-reveal`,
      title: `此块引用 ${sourceRefCount} 个来源，可在右栏证据工作台查看`,
    });
  }
  if (commentCount > 0) {
    badges.push({
      key: 'comments',
      label: `评论 ${commentCount}`,
      className: `${marginBadgeBaseClassName} hover-reveal`,
      title: `此块有 ${commentCount} 条评论，可在右栏评论面板查看`,
    });
  }

  return badges;
}

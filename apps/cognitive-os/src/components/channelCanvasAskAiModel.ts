import type { ChannelCanvasBlock } from '../domain/types';

/**
 * 空行判定：正文没有文本、且除 <br>（编辑过程遗留的换行）外没有其他元素。
 * 有列表/图片等结构时即便无文本也不算空行，避免吞掉结构块里的空格输入。
 */
export const isChannelCanvasAskAiEmptyBody = (editor: HTMLElement): boolean => {
  if ((editor.textContent ?? '').trim().length > 0) {
    return false;
  }

  return Array.from(editor.querySelectorAll('*')).every((element) => element.tagName === 'BR');
};

/**
 * 空行空格唤起 Ask AI 的键位优先级：仅 note 块、正文为空行时触发；
 * IME 组合中不触发；slash 菜单打开时由菜单优先消费键盘。
 */
export const shouldOpenChannelCanvasAskAiOnSpace = ({
  block,
  editor,
  isComposing,
  isSlashMenuOpen,
}: {
  block: Pick<ChannelCanvasBlock, 'kind'>;
  editor: HTMLElement;
  isComposing: boolean;
  isSlashMenuOpen: boolean;
}): boolean =>
  block.kind === 'note' && !isComposing && !isSlashMenuOpen && isChannelCanvasAskAiEmptyBody(editor);

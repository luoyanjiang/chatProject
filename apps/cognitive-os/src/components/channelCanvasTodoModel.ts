import type { ChannelCanvasBlock } from '../domain/types';

export type ChannelCanvasTodoItem = {
  checked: boolean;
  text: string;
};

export const parseChannelCanvasTodoItems = (body: string): ChannelCanvasTodoItem[] => {
  const todoItems = body
    .split('\n')
    .map((line) => line.match(/^\s*-\s*\[([ xX])\]\s?(.*)$/s))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      checked: match[1].toLowerCase() === 'x',
      text: match[2] ?? '',
    }));

  return todoItems.length > 0 ? todoItems : [{ checked: false, text: '' }];
};

export const formatChannelCanvasTodoItems = (items: ChannelCanvasTodoItem[]) =>
  items.map((item) => `- [${item.checked ? 'x' : ' '}] ${item.text}`).join('\n');

export const isChannelCanvasTodoBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && /^\s*-\s*\[[ xX]\]/.test(block.body);

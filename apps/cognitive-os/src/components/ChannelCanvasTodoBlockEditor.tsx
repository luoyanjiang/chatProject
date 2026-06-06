import { useEffect, useRef } from 'react';
import type { ChannelCanvasBlock } from '../domain/types';
import {
  formatChannelCanvasTodoItems,
  parseChannelCanvasTodoItems,
  type ChannelCanvasTodoItem,
} from './channelCanvasTodoModel';

export function ChannelCanvasTodoBlockEditor({
  autoFocusFirstItem = false,
  block,
  blockTitle,
  onSelect,
  onUpdateBlock,
}: {
  autoFocusFirstItem?: boolean;
  block: ChannelCanvasBlock;
  blockTitle: string;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body'>>) => void;
}) {
  const todoItems = parseChannelCanvasTodoItems(block.body);
  const todoInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const pendingTodoFocusIndexRef = useRef<number | undefined>(autoFocusFirstItem ? 0 : undefined);

  useEffect(() => {
    const pendingTodoFocusIndex = pendingTodoFocusIndexRef.current;
    if (pendingTodoFocusIndex === undefined) {
      return;
    }

    const targetInput = todoInputRefs.current[pendingTodoFocusIndex];
    if (!targetInput) {
      return;
    }

    targetInput.focus();
    pendingTodoFocusIndexRef.current = undefined;
  }, [todoItems.length]);

  const updateTodoItem = (itemIndex: number, patch: Partial<ChannelCanvasTodoItem>) => {
    const nextItems = todoItems.map((item, index) => (index === itemIndex ? { ...item, ...patch } : item));
    onUpdateBlock(block.id, { body: formatChannelCanvasTodoItems(nextItems) });
  };

  const insertTodoItemAfter = (itemIndex: number) => {
    const nextFocusIndex = itemIndex + 1;
    const nextItems = [...todoItems];
    nextItems.splice(nextFocusIndex, 0, { checked: false, text: '' });
    pendingTodoFocusIndexRef.current = nextFocusIndex;
    onUpdateBlock(block.id, { body: formatChannelCanvasTodoItems(nextItems) });
  };

  return (
    <div className="slack-canvas-todo-list-editor" onFocus={onSelect} onPointerDown={onSelect}>
      {todoItems.map((todo, itemIndex) => {
        const itemLabel = itemIndex === 0 ? blockTitle : `${blockTitle} ${itemIndex + 1}`;

        return (
          <label className="slack-canvas-todo-editor" key={`${block.id}-todo-${itemIndex}`}>
            <input
              aria-label={`完成${itemLabel}`}
              checked={todo.checked}
              onChange={(event) => updateTodoItem(itemIndex, { checked: event.target.checked })}
              type="checkbox"
            />
            <input
              aria-label={`待办文字：${itemLabel}`}
              onChange={(event) => updateTodoItem(itemIndex, { text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') {
                  return;
                }

                event.preventDefault();
                insertTodoItemAfter(itemIndex);
              }}
              placeholder="输入待办内容"
              ref={(element) => {
                todoInputRefs.current[itemIndex] = element;
              }}
              type="text"
              value={todo.text}
            />
          </label>
        );
      })}
    </div>
  );
}

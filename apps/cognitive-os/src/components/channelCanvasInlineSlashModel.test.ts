/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import { channelCanvasSlashCommandOptions } from './channelCanvasBlockModel';
import {
  closedChannelCanvasInlineSlashMenuState,
  detectChannelCanvasInlineSlashTrigger,
  filterChannelCanvasInlineSlashOptions,
  getChannelCanvasInlineSlashMenuPlacement,
  getChannelCanvasInlineSlashPrefixText,
  reduceChannelCanvasInlineSlashMenu,
  removeChannelCanvasInlineSlashCommandText,
  resolveChannelCanvasInlineSlashQuery,
  shouldConvertChannelCanvasBlockInPlaceFromSlashMenu,
  type ChannelCanvasInlineSlashMenuState,
} from './channelCanvasInlineSlashModel';

const openState = (
  patch: Partial<ChannelCanvasInlineSlashMenuState> = {},
): ChannelCanvasInlineSlashMenuState => ({
  highlightedIndex: 0,
  isOpen: true,
  mode: 'blocks',
  query: '',
  trigger: { triggerChar: '/', triggerOffset: 0 },
  ...patch,
});

describe('detectChannelCanvasInlineSlashTrigger', () => {
  it('detects a slash typed at the body start', () => {
    expect(detectChannelCanvasInlineSlashTrigger('/')).toEqual({ triggerChar: '/', triggerOffset: 0 });
  });

  it('detects the Chinese enumeration comma as a trigger', () => {
    expect(detectChannelCanvasInlineSlashTrigger('、')).toEqual({ triggerChar: '、', triggerOffset: 0 });
  });

  it('detects a slash typed after whitespace', () => {
    expect(detectChannelCanvasInlineSlashTrigger('先写结论 /')).toEqual({ triggerChar: '/', triggerOffset: 5 });
  });

  it('detects a slash typed at the start of a new line', () => {
    expect(detectChannelCanvasInlineSlashTrigger('第一行\n/')).toEqual({ triggerChar: '/', triggerOffset: 4 });
  });

  it('ignores a slash typed inside a word such as a URL', () => {
    expect(detectChannelCanvasInlineSlashTrigger('https:/')).toBeUndefined();
    expect(detectChannelCanvasInlineSlashTrigger('结论/')).toBeUndefined();
  });

  it('ignores prefixes that do not end with a trigger character', () => {
    expect(detectChannelCanvasInlineSlashTrigger('')).toBeUndefined();
    expect(detectChannelCanvasInlineSlashTrigger('先写结论')).toBeUndefined();
  });
});

describe('resolveChannelCanvasInlineSlashQuery', () => {
  const trigger = { triggerChar: '/', triggerOffset: 0 } as const;

  it('returns the text typed after the trigger', () => {
    expect(resolveChannelCanvasInlineSlashQuery('/标题', trigger)).toBe('标题');
  });

  it('returns an empty query right after the trigger', () => {
    expect(resolveChannelCanvasInlineSlashQuery('/', trigger)).toBe('');
  });

  it('closes when the trigger character was deleted', () => {
    expect(resolveChannelCanvasInlineSlashQuery('', trigger)).toBeUndefined();
    expect(resolveChannelCanvasInlineSlashQuery('标', trigger)).toBeUndefined();
  });

  it('closes when the caret moved before the trigger', () => {
    expect(resolveChannelCanvasInlineSlashQuery('第一', { triggerChar: '/', triggerOffset: 4 })).toBeUndefined();
  });

  it('closes when a line break enters the query', () => {
    expect(resolveChannelCanvasInlineSlashQuery('/标\n题', trigger)).toBeUndefined();
  });
});

describe('filterChannelCanvasInlineSlashOptions', () => {
  it('returns every option for an empty query', () => {
    expect(filterChannelCanvasInlineSlashOptions(channelCanvasSlashCommandOptions, '')).toEqual(
      channelCanvasSlashCommandOptions,
    );
  });

  it('filters by option label', () => {
    const filtered = filterChannelCanvasInlineSlashOptions(channelCanvasSlashCommandOptions, '标题');
    expect(filtered.map((option) => option.label)).toEqual(['标题 1']);
  });

  it('filters by option hint text', () => {
    const filtered = filterChannelCanvasInlineSlashOptions(channelCanvasSlashCommandOptions, '勾选');
    expect(filtered.map((option) => option.label)).toEqual(['待办事项']);
  });

  it('filters by block kind case-insensitively', () => {
    const filtered = filterChannelCanvasInlineSlashOptions(channelCanvasSlashCommandOptions, 'LIST');
    expect(filtered.map((option) => option.label)).toContain('List');
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterChannelCanvasInlineSlashOptions(channelCanvasSlashCommandOptions, '不存在的块')).toEqual([]);
  });
});

describe('reduceChannelCanvasInlineSlashMenu', () => {
  it('opens with the trigger and a reset highlight', () => {
    const state = reduceChannelCanvasInlineSlashMenu(closedChannelCanvasInlineSlashMenuState, {
      trigger: { triggerChar: '、', triggerOffset: 3 },
      type: 'open',
    });

    expect(state).toEqual(openState({ trigger: { triggerChar: '、', triggerOffset: 3 } }));
  });

  it('closes back to the shared closed state', () => {
    expect(reduceChannelCanvasInlineSlashMenu(openState({ query: '标' }), { type: 'close' })).toEqual(
      closedChannelCanvasInlineSlashMenuState,
    );
  });

  it('resets the highlight when the query changes', () => {
    const state = reduceChannelCanvasInlineSlashMenu(openState({ highlightedIndex: 3 }), {
      query: '标',
      type: 'setQuery',
    });

    expect(state.query).toBe('标');
    expect(state.highlightedIndex).toBe(0);
  });

  it('ignores query updates while closed', () => {
    expect(
      reduceChannelCanvasInlineSlashMenu(closedChannelCanvasInlineSlashMenuState, { query: '标', type: 'setQuery' }),
    ).toEqual(closedChannelCanvasInlineSlashMenuState);
  });

  it('cycles the highlight downwards', () => {
    const state = openState({ highlightedIndex: 2 });
    expect(reduceChannelCanvasInlineSlashMenu(state, { itemCount: 3, type: 'highlightNext' }).highlightedIndex).toBe(0);
    expect(reduceChannelCanvasInlineSlashMenu(state, { itemCount: 4, type: 'highlightNext' }).highlightedIndex).toBe(3);
  });

  it('cycles the highlight upwards', () => {
    const state = openState({ highlightedIndex: 0 });
    expect(
      reduceChannelCanvasInlineSlashMenu(state, { itemCount: 3, type: 'highlightPrevious' }).highlightedIndex,
    ).toBe(2);
  });

  it('keeps the highlight for an empty option list', () => {
    const state = openState({ highlightedIndex: 0 });
    expect(reduceChannelCanvasInlineSlashMenu(state, { itemCount: 0, type: 'highlightNext' })).toEqual(state);
  });

  it('switches between block and agent modes with a reset highlight', () => {
    const agents = reduceChannelCanvasInlineSlashMenu(openState({ highlightedIndex: 5 }), { type: 'enterAgentMode' });
    expect(agents.mode).toBe('agents');
    expect(agents.highlightedIndex).toBe(0);

    const blocks = reduceChannelCanvasInlineSlashMenu({ ...agents, highlightedIndex: 2 }, { type: 'exitAgentMode' });
    expect(blocks.mode).toBe('blocks');
    expect(blocks.highlightedIndex).toBe(0);
  });
});

describe('getChannelCanvasInlineSlashMenuPlacement', () => {
  it('anchors the menu below the caret when there is room', () => {
    expect(
      getChannelCanvasInlineSlashMenuPlacement({
        caretRect: { bottom: 100, left: 50, top: 84 },
        shellRect: { left: 40, top: 60 },
        viewportHeight: 800,
      }),
    ).toEqual({ left: 10, openUpward: false, top: 46 });
  });

  it('flips above the caret near the viewport bottom edge', () => {
    expect(
      getChannelCanvasInlineSlashMenuPlacement({
        caretRect: { bottom: 700, left: 50, top: 684 },
        shellRect: { left: 40, top: 60 },
        viewportHeight: 750,
      }),
    ).toEqual({ left: 10, openUpward: true, top: 618 });
  });

  it('never anchors past the left edge of the editor shell', () => {
    expect(
      getChannelCanvasInlineSlashMenuPlacement({
        caretRect: { bottom: 100, left: 10, top: 84 },
        shellRect: { left: 40, top: 60 },
        viewportHeight: 800,
      }).left,
    ).toBe(0);
  });
});

describe('inline slash DOM helpers', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const createEditor = (html: string) => {
    const editor = document.createElement('div');
    editor.innerHTML = html;
    document.body.appendChild(editor);
    return editor;
  };

  const createCaret = (node: Node, offset: number) => {
    const caretRange = document.createRange();
    caretRange.setStart(node, offset);
    caretRange.collapse(true);
    return caretRange;
  };

  it('builds the prefix text counting <br> as a line break', () => {
    const editor = createEditor('第一行<br>abc');
    const caretRange = createCaret(editor.childNodes[2], 1);

    expect(getChannelCanvasInlineSlashPrefixText(editor, caretRange)).toBe('第一行\na');
  });

  it('removes the trigger character and query from the editor', () => {
    const editor = createEditor('第一行<br>/标');

    expect(
      removeChannelCanvasInlineSlashCommandText(editor, { triggerChar: '/', triggerOffset: 4 }, 1),
    ).toBe(true);
    expect(editor.textContent).toBe('第一行');
  });

  it('removes the trigger text while keeping surrounding content', () => {
    const editor = createEditor('abc /x def');

    expect(
      removeChannelCanvasInlineSlashCommandText(editor, { triggerChar: '/', triggerOffset: 4 }, 1),
    ).toBe(true);
    expect(editor.textContent).toBe('abc  def');
  });

  it('reports a failed removal when the offsets no longer exist', () => {
    const editor = createEditor('短');

    expect(
      removeChannelCanvasInlineSlashCommandText(editor, { triggerChar: '/', triggerOffset: 8 }, 2),
    ).toBe(false);
    expect(editor.textContent).toBe('短');
  });
});

describe('shouldConvertChannelCanvasBlockInPlaceFromSlashMenu', () => {
  const noteOption = channelCanvasSlashCommandOptions[0];
  const todoOption = channelCanvasSlashCommandOptions[2];
  const imageOption = channelCanvasSlashCommandOptions.find((option) => option.kind === 'image')!;
  const agentOption = channelCanvasSlashCommandOptions.find((option) => option.opensAgentPicker)!;

  it('converts an empty untitled note in place', () => {
    expect(shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '' }, todoOption, '')).toBe(true);
  });

  it('inserts below when the note still has body content', () => {
    expect(
      shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '' }, noteOption, '先写结论'),
    ).toBe(false);
    expect(
      shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '' }, noteOption, '<br>'),
    ).toBe(false);
  });

  it('inserts below when the note has a title', () => {
    expect(
      shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '市场机会' }, noteOption, ''),
    ).toBe(false);
  });

  it('inserts below for non-note blocks', () => {
    expect(shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'evidence', title: '' }, noteOption, '')).toBe(
      false,
    );
  });

  it('never converts in place for media or agent options', () => {
    expect(shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '' }, imageOption, '')).toBe(
      false,
    );
    expect(shouldConvertChannelCanvasBlockInPlaceFromSlashMenu({ kind: 'note', title: '' }, agentOption, '')).toBe(
      false,
    );
  });
});

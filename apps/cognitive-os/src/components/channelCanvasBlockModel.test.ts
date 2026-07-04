import { describe, expect, it } from 'vitest';
import {
  channelCanvasBlockTransformOptions,
  channelCanvasSlashCommandOptions,
  getChannelCanvasBlockKindLabel,
  getChannelCanvasListRefId,
  isChannelCanvasListBlock,
  isChannelCanvasMediaBlock,
  serializeChannelCanvasListRef,
  shouldShowChannelCanvasBlockTitleField,
} from './channelCanvasBlockModel';
import type { ChannelCanvasBlock } from '../domain/types';

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '',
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
  title: '',
  updatedAt: '2026-05-23T09:00:00.000Z',
  ...patch,
});

describe('channel canvas block model', () => {
  it('provides the expected slash command options', () => {
    expect(channelCanvasSlashCommandOptions.map((option) => option.label)).toEqual([
      '文本',
      '标题 1',
      '待办事项',
      '表格',
      '图片',
      '附件',
      'List',
      '邀请 Agent',
    ]);
    expect(channelCanvasSlashCommandOptions.find((option) => option.label === '表格')?.defaultBody).toContain('| --- |');
  });

  it('stamps explicit note formats on the todo and table slash command options', () => {
    expect(channelCanvasSlashCommandOptions.find((option) => option.label === '待办事项')?.noteFormat).toBe('todo');
    expect(channelCanvasSlashCommandOptions.find((option) => option.label === '表格')?.noteFormat).toBe('table');
    expect(channelCanvasSlashCommandOptions.find((option) => option.label === '文本')?.noteFormat).toBeUndefined();
  });

  it('provides compact block transform labels for the operation menu', () => {
    expect(channelCanvasBlockTransformOptions.map((option) => option.label)).toEqual(['文本', '证据', '假设', '决策', '实验']);
    expect(getChannelCanvasBlockKindLabel('decision')).toBe('决策');
    expect(getChannelCanvasBlockKindLabel('image')).toBe('图片');
    expect(getChannelCanvasBlockKindLabel('package_ref')).toBe('交接包');
  });

  it('serializes and reads list refs', () => {
    expect(serializeChannelCanvasListRef('list-1')).toBe('list:list-1');
    expect(getChannelCanvasListRefId(' list:list-1 ')).toBe('list-1');
    expect(getChannelCanvasListRefId('list-2')).toBe('list-2');
  });

  it('classifies list and media blocks', () => {
    expect(isChannelCanvasListBlock(createBlock({ kind: 'list_ref' }))).toBe(true);
    expect(isChannelCanvasMediaBlock(createBlock({ kind: 'image' }))).toBe(true);
    expect(isChannelCanvasMediaBlock(createBlock({ kind: 'attachment' }))).toBe(true);
    expect(isChannelCanvasMediaBlock(createBlock({ kind: 'note' }))).toBe(false);
  });

  it('decides when block title fields are visible', () => {
    expect(shouldShowChannelCanvasBlockTitleField(createBlock({ kind: 'note', title: '' }))).toBe(false);
    expect(shouldShowChannelCanvasBlockTitleField(createBlock({ kind: 'note', title: '标题' }))).toBe(true);
    expect(shouldShowChannelCanvasBlockTitleField(createBlock({ kind: 'list_ref', title: 'List' }))).toBe(false);
    expect(shouldShowChannelCanvasBlockTitleField(createBlock({ kind: 'image', title: '图' }))).toBe(false);
  });
});

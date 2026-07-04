import type { ChannelCanvasBlock, ChannelCanvasNoteFormat } from '../domain/types';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';

export type ChannelCanvasSlashCommandOption = {
  kind: ChannelCanvasBlock['kind'];
  label: string;
  hint: string;
  defaultBody?: string;
  defaultTitle?: string;
  iconLabel?: string;
  noteFormat?: ChannelCanvasNoteFormat;
  opensAgentPicker?: boolean;
  roleAgentKey?: ChannelCanvasRoleAgentKey;
};

export type ChannelCanvasBlockTransformOption = {
  kind: ChannelCanvasBlock['kind'];
  label: string;
};

export const channelCanvasBlockTransformOptions: ChannelCanvasBlockTransformOption[] = [
  { kind: 'note', label: '文本' },
  { kind: 'evidence', label: '证据' },
  { kind: 'assumption', label: '假设' },
  { kind: 'decision', label: '决策' },
  { kind: 'experiment', label: '实验' },
];

export const getChannelCanvasBlockKindLabel = (kind: ChannelCanvasBlock['kind']) =>
  channelCanvasBlockTransformOptions.find((option) => option.kind === kind)?.label ??
  (kind === 'image'
    ? '图片'
    : kind === 'attachment'
      ? '附件'
      : kind === 'list_ref'
        ? 'List'
        : kind === 'package_ref'
          ? '交接包'
          : '块');

export const channelCanvasSlashCommandOptions: ChannelCanvasSlashCommandOption[] = [
  { kind: 'note', label: '文本', hint: '普通段落内容' },
  { kind: 'note', label: '标题 1', hint: '一级标题', defaultTitle: '标题 1' },
  {
    kind: 'note',
    label: '待办事项',
    hint: '勾选式行动项',
    defaultBody: '- [ ] ',
    defaultTitle: '待办事项',
    noteFormat: 'todo',
  },
  {
    kind: 'note',
    label: '表格',
    hint: '轻量二维内容',
    defaultBody: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |',
    defaultTitle: '表格',
    noteFormat: 'table',
  },
  { iconLabel: '图', kind: 'image', label: '图片', hint: '上传或粘贴图片', defaultTitle: '图片' },
  { iconLabel: '附', kind: 'attachment', label: '附件', hint: '上传文件附件', defaultTitle: '附件' },
  { kind: 'list_ref', label: 'List', hint: '插入频道 Lists 数据表', defaultTitle: 'List' },
  { iconLabel: 'AI', kind: 'note', label: '邀请 Agent', hint: '选择角色单独对话', opensAgentPicker: true },
];

const channelCanvasListRefPrefix = 'list:';

export const serializeChannelCanvasListRef = (listId: string) => `${channelCanvasListRefPrefix}${listId}`;

export const getChannelCanvasListRefId = (body: string) => {
  const normalizedBody = body.trim();
  return normalizedBody.startsWith(channelCanvasListRefPrefix)
    ? normalizedBody.slice(channelCanvasListRefPrefix.length)
    : normalizedBody;
};

export const isChannelCanvasListBlock = (block: ChannelCanvasBlock) => block.kind === 'list_ref';

export const isChannelCanvasMediaBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'image' || block.kind === 'attachment';

export const getChannelCanvasBlockInsertionOrdersBelow = (
  blocks: ChannelCanvasBlock[],
  targetBlock: ChannelCanvasBlock,
  insertedBlockCount: number,
) => {
  const targetIndex = blocks.findIndex((block) => block.id === targetBlock.id);
  const nextBlock = targetIndex >= 0 ? blocks[targetIndex + 1] : undefined;

  if (nextBlock && nextBlock.order > targetBlock.order) {
    const orderStep = (nextBlock.order - targetBlock.order) / (insertedBlockCount + 1);
    return Array.from({ length: insertedBlockCount }, (_, index) => targetBlock.order + orderStep * (index + 1));
  }

  return Array.from({ length: insertedBlockCount }, (_, index) => targetBlock.order + index + 1);
};

export const shouldShowChannelCanvasBlockTitleField = (block: ChannelCanvasBlock) =>
  !isChannelCanvasListBlock(block) &&
  !isChannelCanvasMediaBlock(block) &&
  (block.kind !== 'note' || block.title.trim().length > 0);

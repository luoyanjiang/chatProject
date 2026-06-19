import type { ChannelCanvas, ChannelCanvasBlock, ChannelMessage } from '../domain/types';

export type ChannelCanvasEvidenceSourceKind =
  | 'agent'
  | 'canvas'
  | 'channel'
  | 'document'
  | 'idea'
  | 'list'
  | 'message'
  | 'opportunity'
  | 'template'
  | 'thread'
  | 'unknown';

export interface ChannelCanvasEvidenceSource {
  id: string;
  kind: ChannelCanvasEvidenceSourceKind;
  label: string;
  ref: string;
  summary: string;
}

export interface ChannelCanvasEvidenceExcerpt {
  id: string;
  kind: 'block' | 'message';
  label: string;
  sourceRefs: string[];
  text: string;
}

export interface ChannelCanvasEvidenceGap {
  id: string;
  label: string;
  severity: 'attention' | 'empty' | 'info';
}

export interface ChannelCanvasEvidenceWorkbenchModel {
  explicitSourceCount: number;
  evidenceBlockCount: number;
  messageSourceCount: number;
  gapPrompts: ChannelCanvasEvidenceGap[];
  quotableExcerpts: ChannelCanvasEvidenceExcerpt[];
  sourceItems: ChannelCanvasEvidenceSource[];
}

const normalizeWhitespace = (value: string) => value.replace(/\s+/g, ' ').trim();

const truncate = (value: string, maxLength: number) => {
  const normalized = normalizeWhitespace(value);
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 3)}...`;
};

const uniqueStrings = (values: string[]) =>
  Array.from(new Set(values.map((value) => value.trim()).filter((value) => value.length > 0)));

export const getChannelCanvasEvidenceSourceKind = (ref: string): ChannelCanvasEvidenceSourceKind => {
  const prefix = ref.split(':')[0] ?? '';
  if (prefix === 'agent-run' || prefix === 'workflow-generation') {
    return 'agent';
  }
  if (prefix === 'canvas' || prefix === 'canvas-block') {
    return 'canvas';
  }
  if (prefix === 'channel') {
    return 'channel';
  }
  if (prefix === 'document') {
    return 'document';
  }
  if (prefix === 'idea') {
    return 'idea';
  }
  if (prefix === 'list' || prefix === 'list-item') {
    return 'list';
  }
  if (prefix === 'message' || prefix === 'channel-message') {
    return 'message';
  }
  if (prefix === 'opportunity') {
    return 'opportunity';
  }
  if (prefix === 'template') {
    return 'template';
  }
  if (prefix === 'thread') {
    return 'thread';
  }

  return 'unknown';
};

const evidenceSourceKindLabel: Record<ChannelCanvasEvidenceSourceKind, string> = {
  agent: 'Agent',
  canvas: '文档',
  channel: '频道',
  document: '文档',
  idea: 'Idea',
  list: 'List',
  message: '消息',
  opportunity: '机会',
  template: '模板',
  thread: '线程',
  unknown: '来源',
};

const buildRefSource = (ref: string): ChannelCanvasEvidenceSource => {
  const kind = getChannelCanvasEvidenceSourceKind(ref);
  return {
    id: `ref-${ref}`,
    kind,
    label: evidenceSourceKindLabel[kind],
    ref,
    summary: ref,
  };
};

const buildMessageSource = (message: ChannelMessage): ChannelCanvasEvidenceSource => ({
  id: `message-source-${message.id}`,
  kind: 'message',
  label: message.authorName,
  ref: `message:${message.id}`,
  summary: truncate(message.content, 96),
});

const blockHasEvidenceSignal = (block: ChannelCanvasBlock) =>
  block.kind === 'evidence' ||
  block.kind === 'assumption' ||
  block.kind === 'experiment' ||
  block.sourceRefs.some((ref) => ['message', 'thread', 'idea', 'opportunity'].includes(getChannelCanvasEvidenceSourceKind(ref)));

export function buildChannelCanvasEvidenceWorkbenchModel({
  blocks,
  canvas,
  messages,
}: {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
  messages: ChannelMessage[];
}): ChannelCanvasEvidenceWorkbenchModel {
  const canvasBlocks = blocks
    .filter((block) => block.canvasId === canvas.id)
    .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt));
  const channelMessages = messages
    .filter((message) => message.channelId === canvas.channelId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const explicitRefs = uniqueStrings([
    ...canvas.sourceRefs,
    ...canvasBlocks.flatMap((block) => block.sourceRefs),
  ]);
  const explicitSourceItems = explicitRefs.map(buildRefSource);
  const messageRefs = new Set(explicitRefs.filter((ref) => getChannelCanvasEvidenceSourceKind(ref) === 'message'));
  const messageSourceItems = channelMessages
    .filter((message) => messageRefs.has(`message:${message.id}`))
    .map(buildMessageSource);
  const inferredMessageItems = messageSourceItems.length > 0 ? [] : channelMessages.slice(0, 4).map(buildMessageSource);
  const sourceItems = [...messageSourceItems, ...explicitSourceItems, ...inferredMessageItems]
    .filter((item, index, items) => items.findIndex((candidate) => candidate.ref === item.ref) === index)
    .slice(0, 8);
  const evidenceBlocks = canvasBlocks.filter(blockHasEvidenceSignal);
  const quotableBlockExcerpts = evidenceBlocks.map((block) => ({
    id: `block-excerpt-${block.id}`,
    kind: 'block' as const,
    label: block.title.trim() || '文档块',
    sourceRefs: block.sourceRefs,
    text: truncate(block.body, 140),
  }));
  const referencedMessageExcerpts = channelMessages
    .filter((message) => sourceItems.some((item) => item.ref === `message:${message.id}`))
    .slice(0, 4)
    .map((message) => ({
      id: `message-excerpt-${message.id}`,
      kind: 'message' as const,
      label: message.authorName,
      sourceRefs: uniqueStrings([`message:${message.id}`, ...(message.sourceRefs ?? [])]),
      text: truncate(message.content, 140),
    }));
  const quotableExcerpts = [...quotableBlockExcerpts, ...referencedMessageExcerpts]
    .filter((excerpt) => excerpt.text.length > 0)
    .slice(0, 6);
  const hasConcreteSource = explicitRefs.some((ref) =>
    ['message', 'thread', 'document', 'opportunity', 'agent'].includes(getChannelCanvasEvidenceSourceKind(ref)),
  );
  const gapPrompts: ChannelCanvasEvidenceGap[] = [];

  if (explicitRefs.length === 0) {
    gapPrompts.push({
      id: 'no-explicit-source',
      label: '文档还没有显式来源引用，建议先从频道消息、线程或搜索结果写入。',
      severity: 'empty',
    });
  }
  if (!hasConcreteSource) {
    gapPrompts.push({
      id: 'no-concrete-source',
      label: '当前来源多为频道、模板或 Idea，需要补一条可追溯的消息、线程或外部记录。',
      severity: 'attention',
    });
  }
  if (evidenceBlocks.length === 0) {
    gapPrompts.push({
      id: 'no-evidence-block',
      label: '缺少证据/假设/实验块，AI 摘要应保持低置信度并要求人工补证据。',
      severity: 'attention',
    });
  }
  if (channelMessages.length > 0 && messageSourceItems.length === 0) {
    gapPrompts.push({
      id: 'channel-messages-not-cited',
      label: `频道里有 ${channelMessages.length} 条消息可引用，但文档尚未绑定具体消息来源。`,
      severity: 'info',
    });
  }

  return {
    evidenceBlockCount: evidenceBlocks.length,
    explicitSourceCount: explicitRefs.length,
    gapPrompts: gapPrompts.slice(0, 4),
    messageSourceCount: messageSourceItems.length,
    quotableExcerpts,
    sourceItems,
  };
}

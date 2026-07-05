import type {
  AuditEvent,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelList,
  ChannelListField,
  ChannelListItem,
  ChannelMessage,
  ChannelThread,
  ChannelTemplateKind,
} from './types';
import { buildChannelThreadSourceRefs } from './channelThreads';
import { fixedProjectBrdSections, type ProjectBrdSectionKey } from './projectChannelGovernance';

export interface MaterializeChannelWorkArtifactsInput {
  actorId: string;
  channelId: string;
  now: string;
  sourceRefs?: string[];
  templateKind: ChannelTemplateKind;
}

export interface MaterializedChannelWorkArtifacts {
  canvases: ChannelCanvas[];
  canvasBlocks: ChannelCanvasBlock[];
  lists: ChannelList[];
  listItems: ChannelListItem[];
}

export interface CreateChannelListItemFromMessageInput {
  actorId: string;
  actorName: string;
  existingItems: ChannelListItem[];
  linkedIdeaIds?: string[];
  linkedSignalIds?: string[];
  list: ChannelList;
  message: ChannelMessage;
  now: string;
}

export interface CreateChannelListItemFromThreadInput {
  actorId: string;
  actorName: string;
  existingItems: ChannelListItem[];
  linkedIdeaIds?: string[];
  linkedSignalIds?: string[];
  list: ChannelList;
  replies: ChannelMessage[];
  rootMessage: ChannelMessage;
  thread: ChannelThread;
  now: string;
}

export interface ChannelListItemCreationResult {
  auditEvent?: AuditEvent;
  created: boolean;
  item: ChannelListItem;
}

export interface CreateChannelCanvasBlockFromDiscussionInput {
  actorId: string;
  actorName: string;
  canvas: ChannelCanvas;
  discussion: ChannelDiscussion;
  existingBlocks: ChannelCanvasBlock[];
  now: string;
}

export interface CreateChannelCanvasBlockFromMessageInput {
  actorId: string;
  actorName: string;
  canvas: ChannelCanvas;
  existingBlocks: ChannelCanvasBlock[];
  linkedIdeaIds?: string[];
  linkedSignalIds?: string[];
  message: ChannelMessage;
  now: string;
}

export interface CreateChannelCanvasBlockFromThreadInput {
  actorId: string;
  actorName: string;
  canvas: ChannelCanvas;
  existingBlocks: ChannelCanvasBlock[];
  linkedIdeaIds?: string[];
  linkedSignalIds?: string[];
  replies: ChannelMessage[];
  rootMessage: ChannelMessage;
  thread: ChannelThread;
  now: string;
}

export interface ChannelCanvasBlockCreationResult {
  auditEvent?: AuditEvent;
  block: ChannelCanvasBlock;
  created: boolean;
}

export interface BuildBrdSectionBlockFromSourceInput {
  actorId: string;
  body: string;
  canvas: Pick<ChannelCanvas, 'channelId' | 'id' | 'sourceRefs'>;
  existingBlocks: Array<Pick<ChannelCanvasBlock, 'canvasId' | 'order'>>;
  linkedIdeaIds?: string[];
  linkedSignalIds?: string[];
  now: string;
  sectionKey: ProjectBrdSectionKey;
  sourceRef: string;
}

export interface CreateManualChannelListInput {
  actorId: string;
  channelId: string;
  now: string;
}

export interface CreateManualChannelListItemInput {
  actorId: string;
  existingItems: ChannelListItem[];
  list: ChannelList;
  now: string;
}

export interface CreateManualChannelCanvasInput {
  actorId: string;
  channelId: string;
  now: string;
}

export interface ManualChannelCanvasCreationResult {
  canvas: ChannelCanvas;
  firstBlock: ChannelCanvasBlock;
}

export interface CreateManualChannelCanvasBlockInput {
  actorId: string;
  canvas: ChannelCanvas;
  existingBlocks: ChannelCanvasBlock[];
  kind: ChannelCanvasBlock['kind'];
  now: string;
  randomIdPart: string;
  temporalIdPart: number | string;
  titleByKind: Record<ChannelCanvasBlock['kind'], string>;
}

export interface CopyChannelCanvasInput {
  actorId: string;
  blocks: ChannelCanvasBlock[];
  channelId: string;
  formatTitle: (title: string) => string;
  now: string;
  sourceCanvas: ChannelCanvas;
}

export interface CopyChannelCanvasResult {
  canvas: ChannelCanvas;
  blocks: ChannelCanvasBlock[];
}

export interface ChannelListFieldChangeSet {
  addedFieldIds: string[];
  removedFieldIds: string[];
}

export interface ResolveChannelListFieldChangeSetInput {
  enabled: boolean;
  nextFields: readonly Pick<ChannelListField, 'id'>[];
  previousFields: readonly Pick<ChannelListField, 'id'>[];
}

export interface ApplyChannelListFieldChangeSetInput {
  changeSet: ChannelListFieldChangeSet;
  items: ChannelListItem[];
  listId: string;
  now: string;
}

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const normalizeIdPart = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const createDefaultArtifactPermissions = (actorId: string) => ({
  allowExport: true,
  editorMemberIds: [actorId],
  viewerMemberIds: [],
  visibility: 'channel_members' as const,
});

const defaultCanvasDirectoryPathByPurpose: Record<ChannelCanvas['purpose'], string[]> = {
  custom: ['频道文档', '草稿'],
  idea_validation: ['频道文档', '验证档案'],
  opportunity_discovery: ['频道文档', '机会发现'],
  post_launch_review: ['频道文档', '复盘记录'],
  project_handoff: ['频道文档', '项目交接'],
};

const defaultListDirectoryPathByKind: Record<ChannelList['kind'], string[]> = {
  custom: ['频道清单', '草稿'],
  decision_tracker: ['频道清单', '决策记录'],
  experiment_tracker: ['频道清单', '实验跟踪'],
  risk_tracker: ['频道清单', '风险跟踪'],
  signal_tracker: ['频道清单', '信号跟踪'],
};

const truncateTitle = (value: string, maxLength = 32) => {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed || '消息实验条目';
  }

  return `${trimmed.slice(0, maxLength)}...`;
};

const formatThreadArtifactTitle = (rootMessage: ChannelMessage) => `线程：${truncateTitle(rootMessage.content, 48)}`;

const formatThreadArtifactBody = (rootMessage: ChannelMessage, replies: ChannelMessage[]) =>
  [
    `${rootMessage.authorName}：${rootMessage.content}`,
    ...replies
      .slice()
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .map((reply) => `${reply.authorName}：${reply.content}`),
  ].join('\n');

const baseCanvas = ({
  actorId,
  channelId,
  now,
  purpose,
  sourceRefs,
  title,
}: {
  actorId: string;
  channelId: string;
  now: string;
  purpose: ChannelCanvas['purpose'];
  sourceRefs: string[];
  title: string;
}): ChannelCanvas => ({
  id: `canvas-${channelId}-${purpose}`,
  channelId,
  createdAt: now,
  createdBy: actorId,
  directoryPath: defaultCanvasDirectoryPathByPurpose[purpose],
  permissions: createDefaultArtifactPermissions(actorId),
  purpose,
  sourceRefs,
  status: 'active',
  title,
  updatedBy: actorId,
  updatedAt: now,
});

const canvasBlock = ({
  actorId,
  body,
  canvasId,
  channelId,
  kind,
  now,
  order,
  sourceRefs,
  title,
}: {
  actorId: string;
  body: string;
  canvasId: string;
  channelId: string;
  kind: ChannelCanvasBlock['kind'];
  now: string;
  order: number;
  sourceRefs: string[];
  title: string;
}): ChannelCanvasBlock => ({
  id: `canvas-block-${canvasId}-${order}`,
  body,
  canvasId,
  channelId,
  createdAt: now,
  createdBy: actorId,
  kind,
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order,
  sourceRefs,
  title,
  updatedAt: now,
});

const list = ({
  actorId,
  channelId,
  fields,
  kind,
  now,
  sourceRefs,
  title,
}: Pick<ChannelList, 'channelId' | 'fields' | 'kind' | 'sourceRefs' | 'title'> & {
  actorId: string;
  now: string;
}): ChannelList => ({
  id: `list-${channelId}-${kind}`,
  channelId,
  createdAt: now,
  createdBy: actorId,
  directoryPath: defaultListDirectoryPathByKind[kind],
  fields,
  kind,
  permissions: createDefaultArtifactPermissions(actorId),
  sourceRefs,
  status: 'active',
  title,
  updatedBy: actorId,
  updatedAt: now,
});

const empty = (): MaterializedChannelWorkArtifacts => ({
  canvasBlocks: [],
  canvases: [],
  listItems: [],
  lists: [],
});

export function materializeChannelWorkArtifactsForTemplate({
  actorId,
  channelId,
  now,
  sourceRefs = [],
  templateKind,
}: MaterializeChannelWorkArtifactsInput): MaterializedChannelWorkArtifacts {
  const refs = uniqueStrings([`channel:${channelId}`, `template:${templateKind}`, ...sourceRefs]);

  if (templateKind === 'opportunity_discovery') {
    const canvas = baseCanvas({
      actorId,
      channelId,
      now,
      purpose: 'opportunity_discovery',
      sourceRefs: refs,
      title: '机会发现文档',
    });
    const signalList = list({
      actorId,
      channelId,
      fields: [
        { id: 'source', label: '来源', type: 'text', required: true },
        { id: 'confidence', label: '置信度', type: 'number' },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['new', 'triaging', 'promoted', 'rejected'] },
      ],
      kind: 'signal_tracker',
      now,
      sourceRefs: refs,
      title: '信号追踪表',
    });

    return {
      canvasBlocks: [
        canvasBlock({
          actorId,
          body: '收集频道消息、外部扫描和知识库回调中的弱信号，按证据强度和业务影响推进。',
          canvasId: canvas.id,
          channelId,
          kind: 'note',
          now,
          order: 1,
          sourceRefs: refs,
          title: '发现范围',
        }),
        canvasBlock({
          actorId,
          body: '把重复信号合并为 Opportunity 前，需要保留原始来源和权限边界。',
          canvasId: canvas.id,
          channelId,
          kind: 'evidence',
          now,
          order: 2,
          sourceRefs: refs,
          title: '证据规则',
        }),
      ],
      canvases: [canvas],
      listItems: [],
      lists: [signalList],
    };
  }

  if (templateKind === 'idea_validation') {
    const canvas = baseCanvas({
      actorId,
      channelId,
      now,
      purpose: 'idea_validation',
      sourceRefs: refs,
      title: 'Idea 验证文档',
    });
    const experimentList = list({
      actorId,
      channelId,
      fields: [
        { id: 'hypothesis', label: '假设', type: 'text', required: true },
        { id: 'metric', label: '成功指标', type: 'text', required: true },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['planned', 'running', 'done', 'blocked'] },
      ],
      kind: 'experiment_tracker',
      now,
      sourceRefs: refs,
      title: '项目任务表',
    });
    const decisionList = list({
      actorId,
      channelId,
      fields: [
        { id: 'decision', label: '决策', type: 'text', required: true },
        { id: 'risk', label: '风险等级', type: 'select', options: ['L0', 'L1', 'L2', 'L3', 'L4'] },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['draft', 'approved', 'rejected'] },
      ],
      kind: 'decision_tracker',
      now,
      sourceRefs: refs,
      title: '决策记录表',
    });

    return {
      canvasBlocks: [
        canvasBlock({
          actorId,
          body: '明确待验证假设、目标用户、关键证据和退出标准。',
          canvasId: canvas.id,
          channelId,
          kind: 'assumption',
          now,
          order: 1,
          sourceRefs: refs,
          title: '验证假设',
        }),
        canvasBlock({
          actorId,
          body: '实验完成后将结论同步回 Idea 证据、风险和项目立项包。',
          canvasId: canvas.id,
          channelId,
          kind: 'experiment',
          now,
          order: 2,
          sourceRefs: refs,
          title: '实验闭环',
        }),
      ],
      canvases: [canvas],
      listItems: [],
      lists: [experimentList, decisionList],
    };
  }

  return empty();
}

export function createManualChannelList({
  actorId,
  channelId,
  now,
}: CreateManualChannelListInput): ChannelList {
  return {
    id: `list-${channelId}-custom-${normalizeIdPart(now)}`,
    channelId,
    createdAt: now,
    createdBy: actorId,
    directoryPath: defaultListDirectoryPathByKind.custom,
    fields: [
      { id: 'name', label: '名称', type: 'text', required: true },
      { id: 'owner', label: '负责人', type: 'user' },
      { id: 'status', label: '状态', type: 'status', options: ['todo', 'doing', 'done', 'blocked'] },
    ],
    kind: 'custom',
    permissions: createDefaultArtifactPermissions(actorId),
    sourceRefs: [`channel:${channelId}`, 'manual:list-created'],
    status: 'active',
    title: '未命名表格',
    updatedBy: actorId,
    updatedAt: now,
  };
}

export function createManualChannelListItem({
  actorId,
  existingItems,
  list,
  now,
}: CreateManualChannelListItemInput): ChannelListItem {
  const fieldValues = Object.fromEntries(
    list.fields.map((field) => {
      if (field.id === 'owner') {
        return [field.id, actorId];
      }

      if (field.id === 'status') {
        return [field.id, field.options?.[0] ?? 'planned'];
      }

      return [field.id, field.required ? '无标题项目' : null];
    }),
  ) as ChannelListItem['fieldValues'];

  return {
    id: `list-item-${list.id}-manual-${normalizeIdPart(now)}`,
    channelId: list.channelId,
    createdAt: now,
    createdBy: actorId,
    fieldValues,
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId: list.id,
    order:
      Math.max(
        0,
        ...existingItems
          .filter((candidate) => candidate.listId === list.id)
          .map((candidate) => candidate.order),
      ) + 1,
    sourceRefs: [`channel:${list.channelId}`, `list:${list.id}`, 'manual:list-inline-add'],
    status: 'open',
    title: '无标题项目',
    updatedAt: now,
  };
}

export function createManualChannelCanvas({
  actorId,
  channelId,
  now,
}: CreateManualChannelCanvasInput): ManualChannelCanvasCreationResult {
  const canvasId = `canvas-${channelId}-custom-${normalizeIdPart(now)}`;
  const sourceRefs = [`channel:${channelId}`, 'manual:document-created'];
  const canvas: ChannelCanvas = {
    id: canvasId,
    channelId,
    createdAt: now,
    createdBy: actorId,
    directoryPath: defaultCanvasDirectoryPathByPurpose.custom,
    permissions: createDefaultArtifactPermissions(actorId),
    purpose: 'custom',
    sourceRefs,
    status: 'active',
    title: '未命名文档',
    updatedBy: actorId,
    updatedAt: now,
  };
  const firstBlock: ChannelCanvasBlock = {
    id: `canvas-block-${canvasId}-manual-1`,
    body: '',
    canvasId,
    channelId,
    createdAt: now,
    createdBy: actorId,
    kind: 'note',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order: 1,
    sourceRefs: [...sourceRefs, `canvas:${canvasId}`, 'manual:document-first-block'],
    title: '',
    updatedAt: now,
  };

  return {
    canvas,
    firstBlock,
  };
}

export function createManualChannelCanvasBlock({
  actorId,
  canvas,
  existingBlocks,
  kind,
  now,
  randomIdPart,
  temporalIdPart,
  titleByKind,
}: CreateManualChannelCanvasBlockInput): ChannelCanvasBlock {
  return {
    id: `canvas-block-${canvas.id}-manual-${normalizeIdPart(now)}-${temporalIdPart}-${randomIdPart}`,
    body: '',
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actorId,
    kind,
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order:
      Math.max(
        0,
        ...existingBlocks
          .filter((candidate) => candidate.canvasId === canvas.id)
          .map((candidate) => candidate.order),
      ) + 1,
    sourceRefs: uniqueStrings([...canvas.sourceRefs, `canvas:${canvas.id}`, 'manual:canvas-inline-add']),
    title: titleByKind[kind],
    updatedAt: now,
  };
}

export function copyChannelCanvas({
  actorId,
  blocks,
  channelId,
  formatTitle,
  now,
  sourceCanvas,
}: CopyChannelCanvasInput): CopyChannelCanvasResult {
  const nextCanvasId = `canvas-${channelId}-copy-${normalizeIdPart(now)}`;
  const canvas: ChannelCanvas = {
    ...sourceCanvas,
    id: nextCanvasId,
    createdAt: now,
    createdBy: actorId,
    directoryPath: sourceCanvas.directoryPath,
    permissions: sourceCanvas.permissions,
    sourceRefs: uniqueStrings([
      ...sourceCanvas.sourceRefs,
      `channel:${channelId}`,
      `canvas:${sourceCanvas.id}`,
      'manual:document-copy',
    ]),
    status: 'active',
    title: `${formatTitle(sourceCanvas.title)} 副本`,
    updatedBy: actorId,
    updatedAt: now,
  };
  const copiedBlocks = blocks
    .filter((block) => block.canvasId === sourceCanvas.id)
    .sort((first, second) => first.order - second.order)
    .map((block, index): ChannelCanvasBlock => ({
      ...block,
      id: `canvas-block-${nextCanvasId}-copy-${index + 1}`,
      canvasId: nextCanvasId,
      createdAt: now,
      createdBy: actorId,
      sourceRefs: uniqueStrings([...block.sourceRefs, `canvas:${nextCanvasId}`, 'manual:document-copy']),
      updatedAt: now,
    }));

  return {
    canvas,
    blocks: copiedBlocks,
  };
}

export function resolveChannelListFieldChangeSet({
  enabled,
  nextFields,
  previousFields,
}: ResolveChannelListFieldChangeSetInput): ChannelListFieldChangeSet {
  if (!enabled) {
    return {
      addedFieldIds: [],
      removedFieldIds: [],
    };
  }

  const previousFieldIds = new Set(previousFields.map((field) => field.id));
  const nextFieldIds = new Set(nextFields.map((field) => field.id));

  return {
    addedFieldIds: nextFields.filter((field) => !previousFieldIds.has(field.id)).map((field) => field.id),
    removedFieldIds: previousFields.filter((field) => !nextFieldIds.has(field.id)).map((field) => field.id),
  };
}

export function applyChannelListFieldChangeSet({
  changeSet,
  items,
  listId,
  now,
}: ApplyChannelListFieldChangeSetInput): ChannelListItem[] {
  if (changeSet.addedFieldIds.length === 0 && changeSet.removedFieldIds.length === 0) {
    return [];
  }

  return items
    .filter((item) => item.listId === listId)
    .map((item) => {
      const fieldValues = { ...item.fieldValues };
      for (const fieldId of changeSet.addedFieldIds) {
        fieldValues[fieldId] ??= null;
      }
      for (const fieldId of changeSet.removedFieldIds) {
        delete fieldValues[fieldId];
      }

      return {
        ...item,
        fieldValues,
        updatedAt: now,
      };
    });
}

export function createChannelListItemFromMessage({
  actorId,
  actorName,
  existingItems,
  linkedIdeaIds = [],
  linkedSignalIds = [],
  list,
  message,
  now,
}: CreateChannelListItemFromMessageInput): ChannelListItemCreationResult {
  const messageRef = `message:${message.id}`;
  const id = `list-item-${list.id}-message-${message.id}`;
  const existingItem = existingItems.find(
    (item) => item.id === id || (item.listId === list.id && item.sourceRefs.includes(messageRef)),
  );

  if (existingItem) {
    return {
      created: false,
      item: existingItem,
    };
  }

  const sourceRefs = uniqueStrings([
    ...list.sourceRefs,
    `channel:${message.channelId}`,
    `list:${list.id}`,
    messageRef,
    ...(message.sourceRefs ?? []),
  ]);
  const primaryField = list.fields.find((field) => field.required) ?? list.fields[0];
  const defaultFieldValues: ChannelListItem['fieldValues'] = {
    metric: '待定义成功指标',
    owner: actorId,
  };
  const fieldValues = Object.fromEntries(
    list.fields.map((field) => {
      if (field.id === primaryField?.id) {
        return [field.id, message.content];
      }
      if (field.type === 'status' || field.type === 'select') {
        return [field.id, defaultFieldValues[field.id] ?? field.options?.[0] ?? null];
      }

      return [field.id, defaultFieldValues[field.id] ?? null];
    }),
  ) as ChannelListItem['fieldValues'];
  const order =
    Math.max(0, ...existingItems.filter((item) => item.listId === list.id).map((item) => item.order)) + 1;
  const item: ChannelListItem = {
    id,
    channelId: message.channelId,
    createdAt: now,
    createdBy: actorId,
    fieldValues,
    linkedIdeaIds: uniqueStrings(linkedIdeaIds),
    linkedSignalIds: uniqueStrings(linkedSignalIds),
    listId: list.id,
    order,
    sourceRefs,
    status: 'open',
    title: truncateTitle(message.content),
    updatedAt: now,
  };

  return {
    auditEvent: {
      id: `audit-channel-list-item-created-${item.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: 'channel_list.item_created',
      actor: actorName,
      createdAt: now,
      metadata: {
        channelId: item.channelId,
        listId: list.id,
        messageId: message.id,
        sourceRefs,
      },
      summary: `${actorName} 将频道消息沉淀到工作表：${list.title}`,
      targetId: item.id,
      targetType: 'ChannelListItem',
    },
    created: true,
    item,
  };
}

export function createChannelListItemFromThread({
  actorId,
  actorName,
  existingItems,
  linkedIdeaIds = [],
  linkedSignalIds = [],
  list,
  replies,
  rootMessage,
  thread,
  now,
}: CreateChannelListItemFromThreadInput): ChannelListItemCreationResult {
  const threadRef = `thread:${thread.id}`;
  const id = `list-item-${list.id}-thread-${thread.id}`;
  const existingItem = existingItems.find(
    (item) => item.id === id || (item.listId === list.id && item.sourceRefs.includes(threadRef)),
  );

  if (existingItem) {
    return {
      created: false,
      item: existingItem,
    };
  }

  const threadSourceRefs = buildChannelThreadSourceRefs({ replies, rootMessage, thread });
  const sourceRefs = uniqueStrings([...list.sourceRefs, `channel:${rootMessage.channelId}`, `list:${list.id}`, ...threadSourceRefs]);
  const title = formatThreadArtifactTitle(rootMessage);
  const primaryField = list.fields.find((field) => field.required) ?? list.fields[0];
  const defaultFieldValues: ChannelListItem['fieldValues'] = {
    metric: `共 ${replies.length} 条线程回复`,
    owner: actorId,
  };
  const fieldValues = Object.fromEntries(
    list.fields.map((field) => {
      if (field.id === primaryField?.id) {
        return [field.id, title];
      }
      if (field.type === 'status' || field.type === 'select') {
        return [field.id, defaultFieldValues[field.id] ?? field.options?.[0] ?? null];
      }

      return [field.id, defaultFieldValues[field.id] ?? null];
    }),
  ) as ChannelListItem['fieldValues'];
  const order =
    Math.max(0, ...existingItems.filter((item) => item.listId === list.id).map((item) => item.order)) + 1;
  const item: ChannelListItem = {
    id,
    channelId: rootMessage.channelId,
    createdAt: now,
    createdBy: actorId,
    fieldValues,
    linkedIdeaIds: uniqueStrings([...linkedIdeaIds, ...thread.linkedIdeaIds]),
    linkedSignalIds: uniqueStrings([...linkedSignalIds, ...thread.linkedSignalIds]),
    listId: list.id,
    order,
    sourceRefs,
    status: 'open',
    title,
    updatedAt: now,
  };

  return {
    auditEvent: {
      id: `audit-channel-list-item-thread-created-${item.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: 'channel_list.item_created',
      actor: actorName,
      createdAt: now,
      metadata: {
        channelId: item.channelId,
        listId: list.id,
        rootMessageId: rootMessage.id,
        sourceRefs,
        threadId: thread.id,
      },
      summary: `${actorName} 将频道线程沉淀到工作表：${list.title}`,
      targetId: item.id,
      targetType: 'ChannelListItem',
    },
    created: true,
    item,
  };
}

export function createChannelCanvasBlockFromDiscussion({
  actorId,
  actorName,
  canvas,
  discussion,
  existingBlocks,
  now,
}: CreateChannelCanvasBlockFromDiscussionInput): ChannelCanvasBlockCreationResult {
  const discussionRef = `discussion:${discussion.id}`;
  const id = `canvas-block-${canvas.id}-discussion-${discussion.id}`;
  const existingBlock = existingBlocks.find(
    (block) =>
      block.id === id ||
      (block.canvasId === canvas.id && block.sourceRefs.includes(discussionRef)),
  );

  if (existingBlock) {
    return {
      block: existingBlock,
      created: false,
    };
  }

  const sourceRefs = uniqueStrings([
    ...canvas.sourceRefs,
    `channel:${discussion.parentChannelId}`,
    `canvas:${canvas.id}`,
    discussionRef,
    ...discussion.sourceRefs,
    ...discussion.linkedIdeaIds.map((ideaId) => `idea:${ideaId}`),
    ...discussion.linkedOpportunityIds.map((opportunityId) => `opportunity:${opportunityId}`),
  ]);
  const order =
    Math.max(0, ...existingBlocks.filter((block) => block.canvasId === canvas.id).map((block) => block.order)) + 1;
  const block: ChannelCanvasBlock = {
    id,
    body: `${discussion.topic}\n\n结论状态：${discussion.outcome}`,
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actorId,
    kind: 'decision',
    linkedIdeaIds: uniqueStrings(discussion.linkedIdeaIds),
    linkedSignalIds: uniqueStrings(discussion.linkedSignalIds),
    order,
    sourceRefs,
    title: `决策：${truncateTitle(discussion.title, 40)}`,
    updatedAt: now,
  };

  return {
    auditEvent: {
      id: `audit-channel-canvas-block-created-${block.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: 'channel_canvas.block_created',
      actor: actorName,
      createdAt: now,
      metadata: {
        canvasId: canvas.id,
        channelId: block.channelId,
        discussionId: discussion.id,
        sourceRefs,
      },
      summary: `${actorName} 将频道讨论沉淀到文档：${canvas.title}`,
      targetId: block.id,
      targetType: 'ChannelCanvasBlock',
    },
    block,
    created: true,
  };
}

export function createChannelCanvasBlockFromMessage({
  actorId,
  actorName,
  canvas,
  existingBlocks,
  linkedIdeaIds = [],
  linkedSignalIds = [],
  message,
  now,
}: CreateChannelCanvasBlockFromMessageInput): ChannelCanvasBlockCreationResult {
  const messageRef = `message:${message.id}`;
  const id = `canvas-block-${canvas.id}-message-${message.id}`;
  const existingBlock = existingBlocks.find(
    (block) => block.id === id || (block.canvasId === canvas.id && block.sourceRefs.includes(messageRef)),
  );

  if (existingBlock) {
    return {
      block: existingBlock,
      created: false,
    };
  }

  const sourceRefs = uniqueStrings([
    ...canvas.sourceRefs,
    `channel:${message.channelId}`,
    `canvas:${canvas.id}`,
    messageRef,
    ...(message.sourceRefs ?? []),
  ]);
  const order =
    Math.max(0, ...existingBlocks.filter((block) => block.canvasId === canvas.id).map((block) => block.order)) + 1;
  const block: ChannelCanvasBlock = {
    id,
    body: message.content,
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actorId,
    kind: 'note',
    linkedIdeaIds: uniqueStrings(linkedIdeaIds),
    linkedSignalIds: uniqueStrings(linkedSignalIds),
    order,
    sourceRefs,
    title: `消息：${truncateTitle(message.content, 48)}`,
    updatedAt: now,
  };

  return {
    auditEvent: {
      id: `audit-channel-canvas-block-message-created-${block.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: 'channel_canvas.block_created',
      actor: actorName,
      createdAt: now,
      metadata: {
        canvasId: canvas.id,
        channelId: canvas.channelId,
        messageId: message.id,
        sourceRefs,
      },
      summary: `${actorName} 将频道消息写入文档：${canvas.title}`,
      targetId: block.id,
      targetType: 'ChannelCanvasBlock',
    },
    block,
    created: true,
  };
}

/**
 * Content bridge: fold an insight / Idea candidate / message payload into a project BRD section.
 *
 * The returned block sets `title` to the exact fixed BRD section title so that
 * `buildProjectBrdDocumentFromCanvas` is GUARANTEED to pick it up (no reliance on aliasing), keeps
 * the source content as `body`, and carries the origin ref (e.g. `message:<id>` / `idea:<id>` /
 * `insight:<id>`) plus a `brd-section:<key>` marker in `sourceRefs`.
 */
export function buildBrdSectionBlockFromSource({
  actorId,
  body,
  canvas,
  existingBlocks,
  linkedIdeaIds = [],
  linkedSignalIds = [],
  now,
  sectionKey,
  sourceRef,
}: BuildBrdSectionBlockFromSourceInput): ChannelCanvasBlock {
  const section = fixedProjectBrdSections.find((candidate) => candidate.key === sectionKey);
  if (!section) {
    throw new Error(`Unknown BRD section key: ${sectionKey}`);
  }

  const order =
    Math.max(0, ...existingBlocks.filter((block) => block.canvasId === canvas.id).map((block) => block.order)) + 1;
  // The evidence section is literally about证据; every other bridged section is prose -> note.
  const kind: ChannelCanvasBlock['kind'] = sectionKey === 'assumptionEvidence' ? 'evidence' : 'note';
  const sourceRefs = uniqueStrings([
    ...canvas.sourceRefs,
    `channel:${canvas.channelId}`,
    `canvas:${canvas.id}`,
    `brd-section:${sectionKey}`,
    sourceRef,
  ]);

  return {
    id: `canvas-block-${canvas.id}-brd-${sectionKey}-${normalizeIdPart(sourceRef)}`,
    body,
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actorId,
    kind,
    linkedIdeaIds: uniqueStrings(linkedIdeaIds),
    linkedSignalIds: uniqueStrings(linkedSignalIds),
    order,
    sourceRefs,
    title: section.title,
    updatedAt: now,
  };
}

export function createChannelCanvasBlockFromThread({
  actorId,
  actorName,
  canvas,
  existingBlocks,
  linkedIdeaIds = [],
  linkedSignalIds = [],
  replies,
  rootMessage,
  thread,
  now,
}: CreateChannelCanvasBlockFromThreadInput): ChannelCanvasBlockCreationResult {
  const threadRef = `thread:${thread.id}`;
  const id = `canvas-block-${canvas.id}-thread-${thread.id}`;
  const existingBlock = existingBlocks.find(
    (block) => block.id === id || (block.canvasId === canvas.id && block.sourceRefs.includes(threadRef)),
  );

  if (existingBlock) {
    return {
      block: existingBlock,
      created: false,
    };
  }

  const threadSourceRefs = buildChannelThreadSourceRefs({ replies, rootMessage, thread });
  const sourceRefs = uniqueStrings([
    ...canvas.sourceRefs,
    `channel:${rootMessage.channelId}`,
    `canvas:${canvas.id}`,
    ...threadSourceRefs,
  ]);
  const order =
    Math.max(0, ...existingBlocks.filter((block) => block.canvasId === canvas.id).map((block) => block.order)) + 1;
  const block: ChannelCanvasBlock = {
    id,
    body: formatThreadArtifactBody(rootMessage, replies),
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actorId,
    kind: 'evidence',
    linkedIdeaIds: uniqueStrings([...linkedIdeaIds, ...thread.linkedIdeaIds]),
    linkedSignalIds: uniqueStrings([...linkedSignalIds, ...thread.linkedSignalIds]),
    order,
    sourceRefs,
    title: formatThreadArtifactTitle(rootMessage),
    updatedAt: now,
  };

  return {
    auditEvent: {
      id: `audit-channel-canvas-block-thread-created-${block.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: 'channel_canvas.block_created',
      actor: actorName,
      createdAt: now,
      metadata: {
        canvasId: canvas.id,
        channelId: canvas.channelId,
        rootMessageId: rootMessage.id,
        sourceRefs,
        threadId: thread.id,
      },
      summary: `${actorName} 将频道线程写入文档：${canvas.title}`,
      targetId: block.id,
      targetType: 'ChannelCanvasBlock',
    },
    block,
    created: true,
  };
}

import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelCanvasBlockKind,
  ChannelCanvasComment,
  ChannelCanvasDocumentDiscussionActionProposal,
  ChannelCanvasDocumentDiscussionMessage,
  ChannelCanvasDocumentDiscussionParticipants,
  ChannelCanvasRoleAgentKey,
  ChannelCanvasVersionBlockSnapshot,
  ChannelCanvasVersionSnapshot,
} from './types';

/**
 * 历史版本（cognitive-os.snapshot.v6 及更早）把文档评论、版本快照和讨论消息
 * JSON 序列化后塞进 `canvas.sourceRefs`。本模块负责在快照 normalize / 后端水合时
 * 把这些内容提升到 ChannelCanvas 的独立字段，并把 sourceRefs 还原为纯来源引用。
 * 除迁移读取外，任何新代码都不应再使用这里的序列化格式。
 */

export const legacyChannelCanvasCommentRefPrefix = 'canvas-comment:';
export const legacyChannelCanvasVersionRefPrefix = 'canvas-version:';
export const legacyChannelCanvasDiscussionMessageRefPrefix = 'canvas-discussion-message:';
export const legacyChannelCanvasDiscussionParticipantsRefPrefix = 'canvas-discussion-participants:';

const legacyChannelCanvasHostedRefPrefixes = [
  legacyChannelCanvasCommentRefPrefix,
  legacyChannelCanvasVersionRefPrefix,
  legacyChannelCanvasDiscussionMessageRefPrefix,
  legacyChannelCanvasDiscussionParticipantsRefPrefix,
];

export const isLegacyChannelCanvasHostedRef = (ref: string) =>
  legacyChannelCanvasHostedRefPrefixes.some((prefix) => ref.startsWith(prefix));

/** @deprecated 仅用于迁移测试构造 v6 及更早的旧快照数据，新写路径必须写 `canvas.comments`。 */
export const serializeChannelCanvasCommentRef = (comment: ChannelCanvasComment) =>
  `${legacyChannelCanvasCommentRefPrefix}${encodeURIComponent(JSON.stringify(comment))}`;

/** @deprecated 仅用于迁移测试构造 v6 及更早的旧快照数据，新写路径必须写 `canvas.versionSnapshots`。 */
export const serializeChannelCanvasVersionRef = (version: ChannelCanvasVersionSnapshot) =>
  `${legacyChannelCanvasVersionRefPrefix}${encodeURIComponent(JSON.stringify(version))}`;

/** @deprecated 仅用于迁移测试构造 v6 及更早的旧快照数据，新写路径必须写 `canvas.discussionMessages`。 */
export const serializeChannelCanvasDocumentDiscussionMessageRef = (
  message: ChannelCanvasDocumentDiscussionMessage,
) => `${legacyChannelCanvasDiscussionMessageRefPrefix}${encodeURIComponent(JSON.stringify(message))}`;

/** @deprecated 仅用于迁移测试构造 v6 及更早的旧快照数据，新写路径必须写 `canvas.discussionParticipants`。 */
export const serializeChannelCanvasDocumentDiscussionParticipantsRef = (
  participants: ChannelCanvasDocumentDiscussionParticipants,
) => `${legacyChannelCanvasDiscussionParticipantsRefPrefix}${encodeURIComponent(JSON.stringify(participants))}`;

const channelCanvasRoleAgentKeySet = new Set<ChannelCanvasRoleAgentKey>([
  'architect',
  'data_analyst',
  'developer',
  'product_manager',
  'ued',
]);

const channelCanvasVersionBlockKinds = new Set<ChannelCanvasBlockKind>([
  'note',
  'image',
  'attachment',
  'evidence',
  'assumption',
  'decision',
  'experiment',
  'list_ref',
  'package_ref',
]);

const parseLegacyChannelCanvasCommentRef = (ref: string): ChannelCanvasComment | undefined => {
  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(legacyChannelCanvasCommentRefPrefix.length)),
    ) as Partial<ChannelCanvasComment>;
    if (!parsed.id || !parsed.text || !parsed.scope || !parsed.createdAt) {
      return undefined;
    }

    return {
      anchorText: parsed.anchorText,
      blockId: parsed.blockId,
      createdAt: parsed.createdAt,
      id: parsed.id,
      replies: Array.isArray(parsed.replies)
        ? parsed.replies
            .map((reply) => ({
              authorLabel: typeof reply.authorLabel === 'string' ? reply.authorLabel : undefined,
              createdAt: typeof reply.createdAt === 'string' ? reply.createdAt : '',
              id: typeof reply.id === 'string' ? reply.id : '',
              text: typeof reply.text === 'string' ? reply.text.trim() : '',
            }))
            .filter((reply) => reply.id && reply.text && reply.createdAt)
        : [],
      resolvedAt: typeof parsed.resolvedAt === 'string' ? parsed.resolvedAt : undefined,
      status: parsed.status === 'resolved' ? 'resolved' : 'open',
      scope: parsed.scope === 'annotation' ? 'annotation' : 'document',
      text: parsed.text,
    };
  } catch {
    return undefined;
  }
};

const normalizeLegacyChannelCanvasVersionBlockKind = (kind: unknown): ChannelCanvasBlockKind =>
  typeof kind === 'string' && channelCanvasVersionBlockKinds.has(kind as ChannelCanvasBlockKind)
    ? (kind as ChannelCanvasBlockKind)
    : 'note';

const parseLegacyChannelCanvasVersionRef = (ref: string): ChannelCanvasVersionSnapshot | undefined => {
  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(legacyChannelCanvasVersionRefPrefix.length)),
    ) as Partial<ChannelCanvasVersionSnapshot>;
    if (!parsed.id || !parsed.label || !parsed.createdAt || !Array.isArray(parsed.blocks)) {
      return undefined;
    }

    const parsedBlocks = parsed.blocks as unknown[];

    return {
      blocks: parsedBlocks
        .filter(
          (block): block is Partial<ChannelCanvasVersionBlockSnapshot> =>
            typeof block === 'object' && block !== null,
        )
        .map((block, index) => ({
          body: typeof block.body === 'string' ? block.body : '',
          kind: normalizeLegacyChannelCanvasVersionBlockKind(block.kind),
          order: typeof block.order === 'number' ? block.order : index + 1,
          title: typeof block.title === 'string' ? block.title : '',
        })),
      createdAt: parsed.createdAt,
      id: parsed.id,
      label: parsed.label,
      title: typeof parsed.title === 'string' ? parsed.title : '未命名文档',
    };
  } catch {
    return undefined;
  }
};

const parseLegacyChannelCanvasDiscussionActionProposal = (
  value: unknown,
): ChannelCanvasDocumentDiscussionActionProposal | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const parsed = value as Partial<ChannelCanvasDocumentDiscussionActionProposal>;
  if (!parsed.id || !parsed.kind || !parsed.label || !parsed.description || !parsed.targetSystem) {
    return undefined;
  }

  if (
    !['create_list_item', 'handoff_deliveryhub', 'propose_opportunity', 'query_ontocore'].includes(parsed.kind) ||
    !['DeliveryHub', 'OntoCore', 'SignalHub'].includes(parsed.targetSystem)
  ) {
    return undefined;
  }

  return {
    confirmationRequired: Boolean(parsed.confirmationRequired),
    description: parsed.description,
    id: parsed.id,
    kind: parsed.kind,
    label: parsed.label,
    resultLabel: parsed.resultLabel,
    status: parsed.status === 'confirmed' || parsed.status === 'done' ? parsed.status : 'pending',
    targetSystem: parsed.targetSystem,
  };
};

const parseLegacyChannelCanvasDiscussionMessageRef = (
  ref: string,
): ChannelCanvasDocumentDiscussionMessage | undefined => {
  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(legacyChannelCanvasDiscussionMessageRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionMessage>;
    if (!parsed.id || !parsed.authorLabel || !parsed.authorType || !parsed.text) {
      return undefined;
    }

    return {
      actionProposals: Array.isArray(parsed.actionProposals)
        ? parsed.actionProposals
            .map((action) => parseLegacyChannelCanvasDiscussionActionProposal(action))
            .filter((action): action is ChannelCanvasDocumentDiscussionActionProposal => Boolean(action))
        : undefined,
      authorLabel: parsed.authorLabel,
      authorType: parsed.authorType === 'user' ? 'user' : 'agent',
      bodyToAppend: parsed.bodyToAppend,
      id: parsed.id,
      isAppendedToDocument: Boolean(parsed.isAppendedToDocument),
      text: parsed.text,
      titleToAppend: parsed.titleToAppend,
    };
  } catch {
    return undefined;
  }
};

const parseLegacyChannelCanvasDiscussionParticipantsRef = (
  ref: string,
): ChannelCanvasDocumentDiscussionParticipants | undefined => {
  try {
    const parsed = JSON.parse(
      decodeURIComponent(ref.slice(legacyChannelCanvasDiscussionParticipantsRefPrefix.length)),
    ) as Partial<ChannelCanvasDocumentDiscussionParticipants>;

    return {
      managedAgentIds: Array.isArray(parsed.managedAgentIds)
        ? parsed.managedAgentIds.filter((agentId): agentId is string => typeof agentId === 'string')
        : [],
      memberIds: Array.isArray(parsed.memberIds)
        ? parsed.memberIds.filter((memberId): memberId is string => typeof memberId === 'string')
        : [],
      roleKeys: Array.isArray(parsed.roleKeys)
        ? parsed.roleKeys.filter(
            (roleKey): roleKey is ChannelCanvasRoleAgentKey =>
              typeof roleKey === 'string' && channelCanvasRoleAgentKeySet.has(roleKey as ChannelCanvasRoleAgentKey),
          )
        : [],
    };
  } catch {
    return undefined;
  }
};

const mergeById = <T extends { id: string }>(hosted: T[] | undefined, migrated: T[]): T[] => {
  const merged = [...(hosted ?? [])];
  const seenIds = new Set(merged.map((entry) => entry.id));
  for (const entry of migrated) {
    if (!seenIds.has(entry.id)) {
      seenIds.add(entry.id);
      merged.push(entry);
    }
  }
  return merged;
};

/**
 * 把 v6 及更早快照里塞进 `canvas.sourceRefs` 的序列化评论 / 版本快照 / 讨论消息
 * 提升到独立字段，并从 sourceRefs 中剥离。幂等：已迁移（无遗留引用）的 canvas
 * 原样返回同一引用。无法解析的遗留引用视为噪音直接丢弃；与已迁移字段按 id 冲突时，
 * 字段中的现有数据优先。
 */
export function migrateChannelCanvasSourceRefs(canvas: ChannelCanvas): ChannelCanvas {
  const sourceRefs = Array.isArray(canvas.sourceRefs)
    ? canvas.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  if (!sourceRefs.some(isLegacyChannelCanvasHostedRef)) {
    return sourceRefs.length === (Array.isArray(canvas.sourceRefs) ? canvas.sourceRefs.length : 0)
      ? canvas
      : { ...canvas, sourceRefs };
  }

  const migratedComments: ChannelCanvasComment[] = [];
  const migratedVersions: ChannelCanvasVersionSnapshot[] = [];
  const migratedMessages: ChannelCanvasDocumentDiscussionMessage[] = [];
  let migratedParticipants: ChannelCanvasDocumentDiscussionParticipants | undefined;
  const remainingSourceRefs: string[] = [];

  for (const ref of sourceRefs) {
    if (ref.startsWith(legacyChannelCanvasCommentRefPrefix)) {
      const comment = parseLegacyChannelCanvasCommentRef(ref);
      if (comment) {
        migratedComments.push(comment);
      }
      continue;
    }
    if (ref.startsWith(legacyChannelCanvasVersionRefPrefix)) {
      const version = parseLegacyChannelCanvasVersionRef(ref);
      if (version) {
        migratedVersions.push(version);
      }
      continue;
    }
    if (ref.startsWith(legacyChannelCanvasDiscussionMessageRefPrefix)) {
      const message = parseLegacyChannelCanvasDiscussionMessageRef(ref);
      if (message) {
        migratedMessages.push(message);
      }
      continue;
    }
    if (ref.startsWith(legacyChannelCanvasDiscussionParticipantsRefPrefix)) {
      migratedParticipants = migratedParticipants ?? parseLegacyChannelCanvasDiscussionParticipantsRef(ref);
      continue;
    }
    remainingSourceRefs.push(ref);
  }

  const comments = mergeById(canvas.comments, migratedComments);
  const versionSnapshots = mergeById(canvas.versionSnapshots, migratedVersions);
  const discussionMessages = mergeById(canvas.discussionMessages, migratedMessages);
  const discussionParticipants = canvas.discussionParticipants ?? migratedParticipants;

  return {
    ...canvas,
    sourceRefs: remainingSourceRefs,
    ...(comments.length > 0 ? { comments } : {}),
    ...(versionSnapshots.length > 0 ? { versionSnapshots } : {}),
    ...(discussionMessages.length > 0 ? { discussionMessages } : {}),
    ...(discussionParticipants ? { discussionParticipants } : {}),
  };
}

/**
 * 旧版本创建块时会把 canvas.sourceRefs（含序列化评论 / 版本 / 讨论引用）整体继承到
 * block.sourceRefs，污染来源汇总与回链。此函数剥离这些遗留引用；干净的块原样返回同一引用。
 */
export function stripLegacyChannelCanvasHostedRefsFromBlock(block: ChannelCanvasBlock): ChannelCanvasBlock {
  const sourceRefs = Array.isArray(block.sourceRefs)
    ? block.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  if (
    !sourceRefs.some(isLegacyChannelCanvasHostedRef) &&
    sourceRefs.length === (Array.isArray(block.sourceRefs) ? block.sourceRefs.length : 0)
  ) {
    return block;
  }

  return {
    ...block,
    sourceRefs: sourceRefs.filter((ref) => !isLegacyChannelCanvasHostedRef(ref)),
  };
}

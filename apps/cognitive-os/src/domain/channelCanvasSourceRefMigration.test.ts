import { describe, expect, it } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock } from './types';
import {
  isLegacyChannelCanvasHostedRef,
  migrateChannelCanvasSourceRefs,
  serializeChannelCanvasCommentRef,
  serializeChannelCanvasDocumentDiscussionMessageRef,
  serializeChannelCanvasDocumentDiscussionParticipantsRef,
  serializeChannelCanvasVersionRef,
  stripLegacyChannelCanvasHostedRefsFromBlock,
} from './channelCanvasSourceRefMigration';

const createLegacyCanvas = (sourceRefs: string[], overrides: Partial<ChannelCanvas> = {}): ChannelCanvas => ({
  id: 'canvas-legacy',
  channelId: 'channel-sales',
  createdAt: '2026-05-23T08:00:00.000Z',
  createdBy: 'member-1',
  purpose: 'custom',
  sourceRefs,
  status: 'active',
  title: '旧文档',
  updatedAt: '2026-05-23T09:00:00.000Z',
  ...overrides,
});

const createBlock = (sourceRefs: string[]): ChannelCanvasBlock => ({
  id: 'canvas-block-legacy',
  body: '<p>正文</p>',
  canvasId: 'canvas-legacy',
  channelId: 'channel-sales',
  createdAt: '2026-05-23T08:00:00.000Z',
  createdBy: 'member-1',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs,
  title: '目标用户',
  updatedAt: '2026-05-23T09:00:00.000Z',
});

describe('channel canvas source ref migration', () => {
  it('promotes serialized comments, versions and discussion refs into dedicated canvas fields', () => {
    const canvas = createLegacyCanvas([
      'channel:channel-sales',
      serializeChannelCanvasCommentRef({
        anchorText: '目标用户',
        blockId: 'block-1',
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        replies: [
          { authorLabel: '你', createdAt: '2026-05-23T09:05:00.000Z', id: 'reply-1', text: '我补了依据' },
        ],
        status: 'open',
        scope: 'annotation',
        text: '这里需要补证据',
      }),
      serializeChannelCanvasVersionRef({
        blocks: [{ body: '<p>旧版</p>', kind: 'note', order: 1, title: '段落' }],
        createdAt: '2026-05-23T09:10:00.000Z',
        id: 'version-1',
        label: '版本 1',
        title: '旧文档',
      }),
      serializeChannelCanvasDocumentDiscussionMessageRef({
        authorLabel: '你',
        authorType: 'user',
        id: 'message-1',
        text: '继续讨论',
      }),
      serializeChannelCanvasDocumentDiscussionParticipantsRef({
        managedAgentIds: ['agent-1'],
        memberIds: ['member-1'],
        roleKeys: ['product_manager'],
      }),
      'external:evidence-1',
    ]);

    const migrated = migrateChannelCanvasSourceRefs(canvas);

    expect(migrated.sourceRefs).toEqual(['channel:channel-sales', 'external:evidence-1']);
    expect(migrated.comments).toEqual([
      {
        anchorText: '目标用户',
        blockId: 'block-1',
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        replies: [
          { authorLabel: '你', createdAt: '2026-05-23T09:05:00.000Z', id: 'reply-1', text: '我补了依据' },
        ],
        resolvedAt: undefined,
        status: 'open',
        scope: 'annotation',
        text: '这里需要补证据',
      },
    ]);
    expect(migrated.versionSnapshots).toEqual([
      {
        blocks: [{ body: '<p>旧版</p>', kind: 'note', order: 1, title: '段落' }],
        createdAt: '2026-05-23T09:10:00.000Z',
        id: 'version-1',
        label: '版本 1',
        title: '旧文档',
      },
    ]);
    expect(migrated.discussionMessages).toEqual([
      {
        actionProposals: undefined,
        authorLabel: '你',
        authorType: 'user',
        bodyToAppend: undefined,
        id: 'message-1',
        isAppendedToDocument: false,
        text: '继续讨论',
        titleToAppend: undefined,
      },
    ]);
    expect(migrated.discussionParticipants).toEqual({
      managedAgentIds: ['agent-1'],
      memberIds: ['member-1'],
      roleKeys: ['product_manager'],
    });
  });

  it('is idempotent and returns the same canvas reference when nothing needs migration', () => {
    const canvas = createLegacyCanvas([
      'channel:channel-sales',
      serializeChannelCanvasCommentRef({
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        status: 'open',
        scope: 'document',
        text: '文档级评论',
      }),
    ]);

    const migratedOnce = migrateChannelCanvasSourceRefs(canvas);
    const migratedTwice = migrateChannelCanvasSourceRefs(migratedOnce);

    expect(migratedTwice).toBe(migratedOnce);
    expect(migratedTwice).toEqual({
      ...canvas,
      comments: [
        {
          anchorText: undefined,
          blockId: undefined,
          createdAt: '2026-05-23T09:00:00.000Z',
          id: 'comment-1',
          replies: [],
          resolvedAt: undefined,
          status: 'open',
          scope: 'document',
          text: '文档级评论',
        },
      ],
      sourceRefs: ['channel:channel-sales'],
    });
  });

  it('keeps already-hosted field data and drops corrupt or duplicated legacy refs', () => {
    const hostedComment = {
      createdAt: '2026-05-23T10:00:00.000Z',
      id: 'comment-1',
      replies: [],
      status: 'resolved' as const,
      scope: 'document' as const,
      text: '已迁移的最新评论',
    };
    const canvas = createLegacyCanvas(
      [
        'channel:channel-sales',
        serializeChannelCanvasCommentRef({
          createdAt: '2026-05-23T09:00:00.000Z',
          id: 'comment-1',
          status: 'open',
          scope: 'document',
          text: '旧的重复评论',
        }),
        serializeChannelCanvasCommentRef({
          createdAt: '2026-05-23T09:30:00.000Z',
          id: 'comment-2',
          status: 'open',
          scope: 'document',
          text: '仅存在于旧格式的评论',
        }),
        'canvas-comment:not-json',
        'canvas-version:%7B%22id%22%3A%22broken%22%7D',
      ],
      { comments: [hostedComment] },
    );

    const migrated = migrateChannelCanvasSourceRefs(canvas);

    expect(migrated.sourceRefs).toEqual(['channel:channel-sales']);
    expect(migrated.comments?.map((comment) => comment.id)).toEqual(['comment-1', 'comment-2']);
    expect(migrated.comments?.[0]).toEqual(hostedComment);
    expect(migrated.versionSnapshots).toBeUndefined();
  });

  it('normalizes malformed legacy version blocks while migrating', () => {
    const ref = `canvas-version:${encodeURIComponent(
      JSON.stringify({
        blocks: [{ body: 123, kind: 'unknown', title: 456 }],
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'v1',
        label: '初始版本',
      }),
    )}`;

    const migrated = migrateChannelCanvasSourceRefs(createLegacyCanvas([ref]));

    expect(migrated.versionSnapshots).toEqual([
      {
        blocks: [{ body: '', kind: 'note', order: 1, title: '' }],
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'v1',
        label: '初始版本',
        title: '未命名文档',
      },
    ]);
  });

  it('filters unknown discussion participants and invalid action proposals while migrating', () => {
    const canvas = createLegacyCanvas([
      `canvas-discussion-participants:${encodeURIComponent(
        JSON.stringify({
          managedAgentIds: ['agent-1', 123],
          memberIds: ['member-1', null],
          roleKeys: ['product_manager', 'unknown'],
        }),
      )}`,
      `canvas-discussion-message:${encodeURIComponent(
        JSON.stringify({
          actionProposals: [
            { description: '有效动作', id: 'valid-action', kind: 'create_list_item', label: '创建', targetSystem: 'SignalHub' },
            { description: '无效动作', id: 'bad-action', kind: 'bad', label: '坏动作', targetSystem: 'SignalHub' },
          ],
          authorLabel: '用户',
          authorType: 'other',
          id: 'message-2',
          text: '继续讨论',
        }),
      )}`,
    ]);

    const migrated = migrateChannelCanvasSourceRefs(canvas);

    expect(migrated.discussionParticipants).toEqual({
      managedAgentIds: ['agent-1'],
      memberIds: ['member-1'],
      roleKeys: ['product_manager'],
    });
    expect(migrated.discussionMessages).toEqual([
      {
        actionProposals: [
          {
            confirmationRequired: false,
            description: '有效动作',
            id: 'valid-action',
            kind: 'create_list_item',
            label: '创建',
            resultLabel: undefined,
            status: 'pending',
            targetSystem: 'SignalHub',
          },
        ],
        authorLabel: '用户',
        authorType: 'agent',
        bodyToAppend: undefined,
        id: 'message-2',
        isAppendedToDocument: false,
        text: '继续讨论',
        titleToAppend: undefined,
      },
    ]);
  });

  it('strips legacy hosted refs from canvas blocks without touching real source refs', () => {
    const pollutedBlock = createBlock([
      'channel:channel-sales',
      serializeChannelCanvasCommentRef({
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        status: 'open',
        scope: 'document',
        text: '评论噪音',
      }),
      'message:message-1',
    ]);
    const cleanBlock = createBlock(['channel:channel-sales', 'message:message-1']);

    expect(stripLegacyChannelCanvasHostedRefsFromBlock(pollutedBlock).sourceRefs).toEqual([
      'channel:channel-sales',
      'message:message-1',
    ]);
    expect(stripLegacyChannelCanvasHostedRefsFromBlock(cleanBlock)).toBe(cleanBlock);
  });

  it('recognizes every legacy hosted ref prefix', () => {
    expect(isLegacyChannelCanvasHostedRef('canvas-comment:%7B%7D')).toBe(true);
    expect(isLegacyChannelCanvasHostedRef('canvas-version:%7B%7D')).toBe(true);
    expect(isLegacyChannelCanvasHostedRef('canvas-discussion-message:%7B%7D')).toBe(true);
    expect(isLegacyChannelCanvasHostedRef('canvas-discussion-participants:%7B%7D')).toBe(true);
    expect(isLegacyChannelCanvasHostedRef('canvas:canvas-1')).toBe(false);
    expect(isLegacyChannelCanvasHostedRef('canvas-block:block-1')).toBe(false);
  });
});

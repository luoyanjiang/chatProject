import { describe, expect, it } from 'vitest';
import {
  channelCanvasDocumentDiscussionParticipantsRefPrefix,
  channelCanvasDocumentDiscussionRefPrefix,
  createChannelCanvasDocumentDiscussionActionProposals,
  getChannelCanvasComments,
  getChannelCanvasDocumentDiscussionMessages,
  getChannelCanvasDocumentDiscussionParticipants,
  getVisibleChannelCanvasSourceRefs,
  serializeChannelCanvasCommentRef,
  serializeChannelCanvasDocumentDiscussionMessageRef,
  serializeChannelCanvasDocumentDiscussionParticipantsRef,
  type ChannelCanvasDocumentDiscussionMessage,
} from './channelCanvasDiscussionModel';

describe('channel canvas discussion model', () => {
  it('serializes comments and normalizes comment scopes', () => {
    const commentRef = serializeChannelCanvasCommentRef({
      anchorText: '目标用户',
      blockId: 'block-1',
      createdAt: '2026-05-23T09:00:00.000Z',
      id: 'comment-1',
      scope: 'annotation',
      text: '这里需要补证据',
    });
    const legacyCommentRef = `canvas-comment:${encodeURIComponent(
      JSON.stringify({
        createdAt: '2026-05-23T09:10:00.000Z',
        id: 'comment-2',
        scope: 'legacy',
        text: '文档级评论',
      }),
    )}`;

    expect(getChannelCanvasComments(['external:ref', commentRef, legacyCommentRef])).toEqual([
      {
        anchorText: '目标用户',
        blockId: 'block-1',
        createdAt: '2026-05-23T09:00:00.000Z',
        id: 'comment-1',
        scope: 'annotation',
        text: '这里需要补证据',
      },
      {
        anchorText: undefined,
        blockId: undefined,
        createdAt: '2026-05-23T09:10:00.000Z',
        id: 'comment-2',
        scope: 'document',
        text: '文档级评论',
      },
    ]);
  });

  it('serializes discussion messages and filters invalid action proposals', () => {
    const validMessage: ChannelCanvasDocumentDiscussionMessage = {
      actionProposals: createChannelCanvasDocumentDiscussionActionProposals('产品经理 Agent'),
      authorLabel: '产品经理 Agent',
      authorType: 'agent',
      bodyToAppend: '<p>补充内容</p>',
      id: 'message-1',
      text: '建议补全机会描述',
      titleToAppend: 'Agent 产出',
    };
    const mixedMessageRef = `${channelCanvasDocumentDiscussionRefPrefix}${encodeURIComponent(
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
    )}`;

    const messages = getChannelCanvasDocumentDiscussionMessages([
      serializeChannelCanvasDocumentDiscussionMessageRef(validMessage),
      mixedMessageRef,
    ]);

    expect(messages[0]).toMatchObject({
      authorLabel: '产品经理 Agent',
      authorType: 'agent',
      bodyToAppend: '<p>补充内容</p>',
      id: 'message-1',
      isAppendedToDocument: false,
      text: '建议补全机会描述',
      titleToAppend: 'Agent 产出',
    });
    expect(messages[0]?.actionProposals).toHaveLength(4);
    expect(messages[0]?.actionProposals?.[0]).toEqual({
      confirmationRequired: false,
      description: '把 产品经理 Agent 的建议转成当前频道 List 里的后续动作。',
      id: 'action-create-list-item',
      kind: 'create_list_item',
      label: '创建 List item',
      resultLabel: undefined,
      status: 'pending',
      targetSystem: 'SignalHub',
    });
    expect(messages[1]).toEqual({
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
    });
  });

  it('persists participants and filters unknown role keys', () => {
    const participantsRef = `${channelCanvasDocumentDiscussionParticipantsRefPrefix}${encodeURIComponent(
      JSON.stringify({
        managedAgentIds: ['agent-1', 123],
        memberIds: ['member-1', null],
        roleKeys: ['product_manager', 'unknown'],
      }),
    )}`;

    expect(getChannelCanvasDocumentDiscussionParticipants([participantsRef])).toEqual({
      managedAgentIds: ['agent-1'],
      memberIds: ['member-1'],
      roleKeys: ['product_manager'],
    });
    expect(getChannelCanvasDocumentDiscussionParticipants([])).toEqual({
      managedAgentIds: [],
      memberIds: [],
      roleKeys: [],
    });
    expect(
      serializeChannelCanvasDocumentDiscussionParticipantsRef({
        managedAgentIds: ['agent-2'],
        memberIds: ['member-2'],
        roleKeys: ['developer'],
      }),
    ).toContain(channelCanvasDocumentDiscussionParticipantsRefPrefix);
  });

  it('hides internal source refs from visible evidence references', () => {
    expect(
      getVisibleChannelCanvasSourceRefs([
        'external:evidence-1',
        'canvas-comment:%7B%7D',
        'canvas-version:%7B%7D',
        `${channelCanvasDocumentDiscussionRefPrefix}%7B%7D`,
        `${channelCanvasDocumentDiscussionParticipantsRefPrefix}%7B%7D`,
      ]),
    ).toEqual(['external:evidence-1']);
  });
});

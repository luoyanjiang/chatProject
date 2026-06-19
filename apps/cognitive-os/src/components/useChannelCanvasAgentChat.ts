import { useState } from 'react';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendDocumentAgentDraftRequest,
} from '../domain/backendApi';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import {
  channelCanvasRoleAgentProfiles,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';
import { createChannelCanvasRoleAgentActionBody } from './channelCanvasAgentActionModel';
import type { ChannelCanvasAgentChatState } from './ChannelCanvasAgentChatPanel';
import type { ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

type UseChannelCanvasAgentChatOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  activeCanvasTitle: string;
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
};

export function useChannelCanvasAgentChat({
  activeCanvas,
  activeCanvasBlocks,
  activeCanvasTitle,
  documentAgentApi,
  onCreateBlock,
  onUpdateBlock,
  selectSingleBlock,
}: UseChannelCanvasAgentChatOptions) {
  const [agentChat, setAgentChat] = useState<ChannelCanvasAgentChatState | undefined>();
  const activeAgentProfile = agentChat ? channelCanvasRoleAgentProfiles[agentChat.roleKey] : undefined;
  const agentDiscussionCollaborators: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['collaborators']> = [
    { label: '你', type: 'user' },
    ...(activeAgentProfile
      ? [
          {
            focus: activeAgentProfile.focus,
            label: activeAgentProfile.label,
            type: 'agent' as const,
          },
        ]
      : []),
  ];

  const handleInviteAgentToDocumentDiscussion = (roleKey: ChannelCanvasRoleAgentKey) => {
    setAgentChat((current) => {
      const shouldKeepConversation = current?.roleKey === roleKey;
      return {
        isAgentPickerOpen: false,
        isUserPickerOpen: false,
        latestOutput: shouldKeepConversation ? current?.latestOutput : undefined,
        message: shouldKeepConversation ? current?.message : undefined,
        messages: shouldKeepConversation ? current?.messages ?? [] : [],
        participantMemberIds: [],
        participantRoleKeys: [roleKey],
        prompt: shouldKeepConversation ? current?.prompt ?? '' : '',
        roleKey,
        status: shouldKeepConversation && current?.status === 'generating' ? 'generating' : 'idle',
      };
    });
  };

  const handleStartAgentDocumentReview = (roleKey: ChannelCanvasRoleAgentKey, prompt: string) => {
    setAgentChat({
      isAgentPickerOpen: false,
      isUserPickerOpen: false,
      messages: [],
      participantMemberIds: [],
      participantRoleKeys: [roleKey],
      prompt: prompt.trim(),
      roleKey,
      status: 'idle',
    });
  };

  const handleChangeAgentChatPrompt = (value: string) => {
    setAgentChat((current) => (current ? { ...current, message: undefined, prompt: value, status: 'idle' } : current));
  };

  const handleCloseAgentChat = () => {
    setAgentChat(undefined);
  };

  const handleGenerateAgentDocumentContent = async () => {
    if (!activeCanvas || !agentChat) {
      return;
    }

    const profile = channelCanvasRoleAgentProfiles[agentChat.roleKey];
    const userPrompt = agentChat.prompt.trim();
    if (!userPrompt) {
      return;
    }
    const conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']> = [
      ...agentChat.messages.map((message) => ({
        content: message.text,
        role: message.role === 'agent' ? ('assistant' as const) : ('user' as const),
      })),
      { content: userPrompt, role: 'user' as const },
    ];
    const request: CognitiveOsBackendDocumentAgentDraftRequest = {
      collaborators: agentDiscussionCollaborators,
      conversationMessages,
      contextBlocks: activeCanvasBlocks.map((block) => ({
        body: stripChannelCanvasHtmlToText(block.body).slice(0, 1200),
        title: formatChannelDocumentTitle(block.title, '无标题块'),
      })),
      documentTitle: activeCanvasTitle,
      roleFocus: profile.focus,
      roleLabel: profile.label,
      userPrompt,
    };
    let body = createChannelCanvasRoleAgentActionBody(agentChat.roleKey, userPrompt, {
      blocks: activeCanvasBlocks,
      canvas: activeCanvas,
    });
    let status: ChannelCanvasAgentChatState['status'] = 'generated';
    let message = '原型模式：已用本地规则生成内容，并追加到当前文档。';

    if (documentAgentApi) {
      setAgentChat((current) => (current ? { ...current, message: '正在让 ChatGPT 生成内容...', status: 'generating' } : current));
      try {
        const response = await documentAgentApi.generateDocumentAgentDraft(request);
        body = sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(response.content));
        status = 'generated';
        message = '已由 ChatGPT 真实模型生成内容，并追加到当前文档。';
      } catch (error) {
        const errorMessage = error instanceof Error && error.message.trim() ? error.message.trim() : undefined;
        const failureMessage = errorMessage
          ? `ChatGPT 调用失败（${errorMessage}），未写入本地模拟内容。`
          : 'ChatGPT 调用失败，未写入本地模拟内容。';
        setAgentChat((current) =>
          current
            ? {
                ...current,
                message: failureMessage,
                status: 'error',
              }
            : current,
        );
        return;
      }
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body,
      title: profile.title,
    });
    selectSingleBlock(createdBlockId);
    const resultSummary = stripChannelCanvasHtmlToText(body)
      .replace(/[：:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const resultText = `已写入文档：${resultSummary.slice(0, 120)}`;
    const messageIdPrefix = `agent-chat-${createdBlockId}-${agentChat.messages.length}`;
    setAgentChat((current) =>
      current
        ? {
            ...current,
            latestOutput: {
              content: resultText,
              contextUsed: [
                `文档：${activeCanvasTitle}`,
                `上下文块 ${activeCanvasBlocks.length} 个`,
                profile.focus,
              ],
              id: createdBlockId,
              sourceRefs: [
                `canvas:${activeCanvas.id}`,
                `canvas-block:${createdBlockId}`,
                `agent-role:${agentChat.roleKey}`,
              ],
              title: profile.title,
            },
            message,
            messages: [
              ...agentChat.messages,
              {
                id: `${messageIdPrefix}-user`,
                role: 'user',
                speakerLabel: '你',
                text: userPrompt,
              },
              {
                id: `${messageIdPrefix}-result`,
                role: 'agent',
                roleKey: agentChat.roleKey,
                speakerLabel: profile.label,
                text: resultText,
              },
            ],
            prompt: '',
            status,
          }
        : current,
    );
  };

  return {
    activeAgentProfile,
    agentChat,
    handleChangeAgentChatPrompt,
    handleCloseAgentChat,
    handleGenerateAgentDocumentContent,
    handleInviteAgentToDocumentDiscussion,
    handleStartAgentDocumentReview,
  };
}

import { useState } from 'react';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendDocumentAgentDraftRequest,
} from '../domain/backendApi';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import {
  channelCanvasRoleAgentProfiles,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';
import { createChannelCanvasRoleAgentActionBody } from './channelCanvasAgentActionModel';
import {
  canApplyChannelCanvasAiPreview,
  createChannelCanvasAiPreview,
  isChannelCanvasAiPreviewPending,
  reduceChannelCanvasAiPreview,
  type ChannelCanvasAiPreviewApplyMode,
  type ChannelCanvasAiPreviewState,
} from './channelCanvasAiPreviewModel';
import type { ChannelCanvasAgentChatState } from './ChannelCanvasAgentChatPanel';
import type { ChannelCanvasAgentDraftAppliedPayload, ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

type UseChannelCanvasAgentChatOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  activeCanvasTitle: string;
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onRecordAgentDraftApplied?: (payload: ChannelCanvasAgentDraftAppliedPayload) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
};

const uniqueSourceRefs = (refs: string[]) => Array.from(new Set(refs.filter((ref) => ref.trim().length > 0)));

const summarizeAgentDraft = (body: string) =>
  stripChannelCanvasHtmlToText(body)
    .replace(/[：:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

export function useChannelCanvasAgentChat({
  activeCanvas,
  activeCanvasBlocks,
  activeCanvasTitle,
  documentAgentApi,
  onCreateBlock,
  onRecordAgentDraftApplied,
  onUpdateBlock,
  selectSingleBlock,
}: UseChannelCanvasAgentChatOptions) {
  const [agentChat, setAgentChat] = useState<ChannelCanvasAgentChatState | undefined>();
  const [agentDraftPreview, setAgentDraftPreview] = useState<ChannelCanvasAiPreviewState | undefined>();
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

  /**
   * 生成草案正文：本地规则同步产出；配置了后端 API 时走 ChatGPT（单次响应，无流式）。
   * 失败时抛错，由调用方决定预览与消息如何回退。
   */
  const generateAgentDraftBody = async (
    roleKey: ChannelCanvasRoleAgentKey,
    userPrompt: string,
    conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']>,
    canvas: ChannelCanvas,
  ) => {
    const profile = channelCanvasRoleAgentProfiles[roleKey];
    if (!documentAgentApi) {
      return {
        body: createChannelCanvasRoleAgentActionBody(roleKey, userPrompt, {
          blocks: activeCanvasBlocks,
          canvas,
        }),
        viaBackend: false,
      };
    }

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
    const response = await documentAgentApi.generateDocumentAgentDraft(request);
    return {
      body: sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(response.content)),
      viaBackend: true,
    };
  };

  const handleGenerateAgentDocumentContent = async (options?: { targetBlockId?: string }) => {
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
    const preview = createChannelCanvasAiPreview({
      agentLabel: profile.label,
      canvasId: activeCanvas.id,
      draftTitle: profile.title,
      id: `agent-draft-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      prompt: userPrompt,
      roleKey: agentChat.roleKey,
      sourceRefs: [`agent:document-agent-${agentChat.roleKey}`, `canvas:${activeCanvas.id}`],
      targetBlockId: options?.targetBlockId,
    });

    let body: string;
    let message: string;
    if (documentAgentApi) {
      setAgentDraftPreview(preview);
      setAgentChat((current) => (current ? { ...current, message: '正在让 ChatGPT 生成草案...', status: 'generating' } : current));
      try {
        const generated = await generateAgentDraftBody(agentChat.roleKey, userPrompt, conversationMessages, activeCanvas);
        body = generated.body;
        message = '已由 ChatGPT 真实模型生成草案，确认后才会写入文档。';
      } catch (error) {
        const errorMessage = error instanceof Error && error.message.trim() ? error.message.trim() : undefined;
        const failureMessage = errorMessage
          ? `ChatGPT 调用失败（${errorMessage}），未写入本地模拟内容。`
          : 'ChatGPT 调用失败，未写入本地模拟内容。';
        setAgentDraftPreview(undefined);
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
    } else {
      const generated = await generateAgentDraftBody(agentChat.roleKey, userPrompt, conversationMessages, activeCanvas);
      body = generated.body;
      message = '原型模式：已用本地规则生成草案，确认后才会写入文档。';
    }

    const readyPreview = reduceChannelCanvasAiPreview(preview, { body, type: 'completeDraft' });
    setAgentDraftPreview(readyPreview);
    const draftSummary = summarizeAgentDraft(body);
    const draftText = `已生成草案：${draftSummary}（待确认，未写入文档）`;
    const messageIdPrefix = `agent-chat-${readyPreview.id}-${agentChat.messages.length}`;
    setAgentChat((current) =>
      current
        ? {
            ...current,
            latestOutput: {
              confirmationState: 'pending_human_confirmation',
              content: `草案待确认：${draftSummary}`,
              contextUsed: [
                `文档：${activeCanvasTitle}`,
                `上下文块 ${activeCanvasBlocks.length} 个`,
                profile.focus,
              ],
              id: readyPreview.id,
              sourceRefs: uniqueSourceRefs([...readyPreview.sourceRefs, `agent-draft:${readyPreview.id}`]),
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
                text: draftText,
              },
            ],
            prompt: '',
            status: 'generated',
          }
        : current,
    );
  };

  /** 确认写入：只有在这里才真正调用 onCreateBlock/onUpdateBlock 落块，并记录审计。 */
  const handleApplyAgentDraftPreview = (mode: ChannelCanvasAiPreviewApplyMode) => {
    if (!canApplyChannelCanvasAiPreview(agentDraftPreview, mode)) {
      return;
    }

    const preview = agentDraftPreview;
    const draftSourceRefs = uniqueSourceRefs([...preview.sourceRefs, `agent-draft:${preview.id}`]);
    let appliedBlockId: string | undefined;
    if (mode === 'replace' && preview.targetBlockId) {
      const targetBlock = activeCanvasBlocks.find((block) => block.id === preview.targetBlockId);
      if (!targetBlock) {
        return;
      }

      appliedBlockId = targetBlock.id;
      onUpdateBlock(targetBlock.id, {
        body: preview.draftBody,
        sourceRefs: uniqueSourceRefs([...targetBlock.sourceRefs, ...draftSourceRefs]),
      });
    } else {
      appliedBlockId = onCreateBlock(preview.canvasId, 'note');
      if (!appliedBlockId) {
        return;
      }

      onUpdateBlock(appliedBlockId, {
        body: preview.draftBody,
        sourceRefs: draftSourceRefs,
        title: preview.draftTitle,
      });
    }

    selectSingleBlock(appliedBlockId);
    const draftSummary = summarizeAgentDraft(preview.draftBody);
    onRecordAgentDraftApplied?.({
      agentLabel: preview.agentLabel,
      blockId: appliedBlockId,
      canvasId: preview.canvasId,
      draftId: preview.id,
      mode,
      sourceRefs: draftSourceRefs,
      summary: draftSummary,
    });
    setAgentDraftPreview(reduceChannelCanvasAiPreview(preview, { appliedBlockId, mode, type: 'applyDraft' }));
    const writtenBlockId = appliedBlockId;
    setAgentChat((current) =>
      current
        ? {
            ...current,
            latestOutput:
              current.latestOutput && current.latestOutput.id === preview.id
                ? {
                    ...current.latestOutput,
                    confirmationState: 'confirmed',
                    content: `已写入文档：${draftSummary}`,
                    sourceRefs: uniqueSourceRefs([...current.latestOutput.sourceRefs, `canvas-block:${writtenBlockId}`]),
                  }
                : current.latestOutput,
            message: mode === 'replace' ? `已写入文档（替换原文）：${draftSummary}` : `已写入文档：${draftSummary}`,
          }
        : current,
    );
  };

  const handleDiscardAgentDraftPreview = () => {
    if (!isChannelCanvasAiPreviewPending(agentDraftPreview)) {
      return;
    }

    const preview = agentDraftPreview;
    setAgentDraftPreview(reduceChannelCanvasAiPreview(preview, { type: 'discardDraft' }));
    setAgentChat((current) =>
      current
        ? {
            ...current,
            latestOutput:
              current.latestOutput && current.latestOutput.id === preview.id
                ? { ...current.latestOutput, confirmationState: 'rejected' }
                : current.latestOutput,
            message: '已丢弃草案，未写入文档。',
          }
        : current,
    );
  };

  const handleRegenerateAgentDraftPreview = async () => {
    if (!activeCanvas || agentDraftPreview?.status !== 'ready') {
      return;
    }

    const preview = agentDraftPreview;
    const previousBody = preview.draftBody;
    const conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']> = [
      ...(agentChat?.messages ?? []).map((message) => ({
        content: message.text,
        role: message.role === 'agent' ? ('assistant' as const) : ('user' as const),
      })),
    ];
    const regeneratingPreview = reduceChannelCanvasAiPreview(preview, { type: 'regenerateDraft' });
    setAgentDraftPreview(regeneratingPreview);
    if (documentAgentApi) {
      setAgentChat((current) => (current ? { ...current, message: '正在重写草案...', status: 'generating' } : current));
    }

    let body: string;
    let message: string;
    try {
      const generated = await generateAgentDraftBody(preview.roleKey, preview.prompt, conversationMessages, activeCanvas);
      body = generated.body;
      message = generated.viaBackend
        ? '已由 ChatGPT 重新生成草案，确认后才会写入文档。'
        : '原型模式：已重新生成草案，确认后才会写入文档。';
    } catch (error) {
      const errorMessage = error instanceof Error && error.message.trim() ? error.message.trim() : undefined;
      setAgentDraftPreview(reduceChannelCanvasAiPreview(regeneratingPreview, { body: previousBody, type: 'completeDraft' }));
      setAgentChat((current) =>
        current
          ? {
              ...current,
              message: errorMessage ? `重写失败（${errorMessage}），保留原草案待确认。` : '重写失败，保留原草案待确认。',
              status: 'error',
            }
          : current,
      );
      return;
    }

    setAgentDraftPreview(reduceChannelCanvasAiPreview(regeneratingPreview, { body, type: 'completeDraft' }));
    const draftSummary = summarizeAgentDraft(body);
    setAgentChat((current) =>
      current
        ? {
            ...current,
            latestOutput:
              current.latestOutput && current.latestOutput.id === preview.id
                ? {
                    ...current.latestOutput,
                    confirmationState: 'pending_human_confirmation',
                    content: `草案待确认：${draftSummary}`,
                  }
                : current.latestOutput,
            message,
            status: 'generated',
          }
        : current,
    );
  };

  return {
    activeAgentProfile,
    agentChat,
    agentDraftPreview,
    handleApplyAgentDraftPreview,
    handleChangeAgentChatPrompt,
    handleCloseAgentChat,
    handleDiscardAgentDraftPreview,
    handleGenerateAgentDocumentContent,
    handleInviteAgentToDocumentDiscussion,
    handleRegenerateAgentDraftPreview,
    handleStartAgentDocumentReview,
  };
}

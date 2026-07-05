import { useState } from 'react';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendDocumentAgentDraftRequest,
  CognitiveOsOntoCoreResolveResult,
} from '../domain/backendApi';
import type { DocumentAgentBusinessContext } from '../domain/documentAgentBusinessContext';
import { mergeDocumentAgentBusinessContextOntoCore } from '../domain/documentAgentBusinessContextSignals';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { collectChannelCanvasOntoCoreRids } from './channelCanvasOntoCoreEntityModel';
import {
  channelCanvasDefaultDocumentAgentKey,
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
  /** 业务上下文回喂包（优先级/证据/OntoCore/复盘）；有值时随草案请求发给唯一真实 LLM，缺省即不发送。 */
  businessContext?: DocumentAgentBusinessContext;
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onRecordAgentDraftApplied?: (payload: ChannelCanvasAgentDraftAppliedPayload) => void;
  /** 只读解析文档内 `ontocore:`/`ontology:` 引用；用于草案请求组装期并入 OntoCore 实体信号，未接入时省略该组。 */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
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

/** 选区→AI 改写的 prompt 组装：改写指令 + 选中文本 + 所在块上下文（标题 + 全文）。 */
const buildChannelCanvasSelectionRewritePrompt = ({
  blockContext,
  blockTitle,
  selectedText,
}: {
  blockContext: string;
  blockTitle: string;
  selectedText: string;
}) =>
  [
    '请改写下面这段选中文本：保持事实与结论不变，让表达更清晰、精炼。',
    `选中文本：${selectedText}`,
    `所在块（${blockTitle}）当前内容：${blockContext}`,
    '请输出改写后的完整块内容；人工确认「替换原文」后将整块替换。',
  ].join('\n');

export function useChannelCanvasAgentChat({
  activeCanvas,
  activeCanvasBlocks,
  activeCanvasTitle,
  businessContext,
  documentAgentApi,
  onCreateBlock,
  onRecordAgentDraftApplied,
  onResolveOntoCoreRefs,
  onUpdateBlock,
  selectSingleBlock,
}: UseChannelCanvasAgentChatOptions) {
  const [agentChat, setAgentChat] = useState<ChannelCanvasAgentChatState | undefined>();
  const [agentDraftPreview, setAgentDraftPreview] = useState<ChannelCanvasAiPreviewState | undefined>();
  const activeAgentProfile = agentChat ? channelCanvasRoleAgentProfiles[agentChat.roleKey] : undefined;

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
   * 请求组装期解析文档内 OntoCore 引用并并入业务上下文；未接入 / 无引用 / 未配置 / 解析失败一律
   * 优雅降级，原样返回同步组装的业务上下文，绝不阻断草案生成。
   */
  const resolveRequestBusinessContext = async (): Promise<DocumentAgentBusinessContext | undefined> => {
    if (!onResolveOntoCoreRefs) {
      return businessContext;
    }

    const ontoCoreRids = collectChannelCanvasOntoCoreRids(
      activeCanvasBlocks.flatMap((block) => block.sourceRefs),
    );
    if (ontoCoreRids.length === 0) {
      return businessContext;
    }

    try {
      const result = await onResolveOntoCoreRefs(ontoCoreRids);
      if (!result.configured) {
        return businessContext;
      }
      return mergeDocumentAgentBusinessContextOntoCore(businessContext, result.items);
    } catch {
      // OntoCore 解析失败：沿用不含 OntoCore 的业务上下文，不阻断草案生成。
      return businessContext;
    }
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

    const requestBusinessContext = await resolveRequestBusinessContext();
    const request: CognitiveOsBackendDocumentAgentDraftRequest = {
      ...(requestBusinessContext ? { businessContext: requestBusinessContext } : {}),
      collaborators: [
        { label: '你', type: 'user' },
        { focus: profile.focus, label: profile.label, type: 'agent' },
      ],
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

  /**
   * 生成→预览的共用主干：AgentChat 面板、选区 AI 改写、空行 Ask AI 三个入口都走这里。
   * 聊天上下文由调用方显式传入（新入口刚 setAgentChat，state 尚未提交，不能读闭包里的 agentChat）。
   */
  const runAgentDraftGeneration = async ({
    conversationHistory,
    roleKey,
    targetBlockId,
    userPrompt,
  }: {
    conversationHistory: ChannelCanvasAgentChatState['messages'];
    roleKey: ChannelCanvasRoleAgentKey;
    targetBlockId?: string;
    userPrompt: string;
  }) => {
    if (!activeCanvas) {
      return;
    }

    const profile = channelCanvasRoleAgentProfiles[roleKey];
    const conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']> = [
      ...conversationHistory.map((message) => ({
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
      roleKey,
      sourceRefs: [`agent:document-agent-${roleKey}`, `canvas:${activeCanvas.id}`],
      targetBlockId,
    });

    let body: string;
    let message: string;
    if (documentAgentApi) {
      setAgentDraftPreview(preview);
      setAgentChat((current) => (current ? { ...current, message: '正在让 ChatGPT 生成草案...', status: 'generating' } : current));
      try {
        const generated = await generateAgentDraftBody(roleKey, userPrompt, conversationMessages, activeCanvas);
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
      const generated = await generateAgentDraftBody(roleKey, userPrompt, conversationMessages, activeCanvas);
      body = generated.body;
      message = '原型模式：已用本地规则生成草案，确认后才会写入文档。';
    }

    const readyPreview = reduceChannelCanvasAiPreview(preview, { body, type: 'completeDraft' });
    setAgentDraftPreview(readyPreview);
    const draftSummary = summarizeAgentDraft(body);
    const draftText = `已生成草案：${draftSummary}（待确认，未写入文档）`;
    const messageIdPrefix = `agent-chat-${readyPreview.id}-${conversationHistory.length}`;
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
              ...current.messages,
              {
                id: `${messageIdPrefix}-user`,
                role: 'user',
                speakerLabel: '你',
                text: userPrompt,
              },
              {
                id: `${messageIdPrefix}-result`,
                role: 'agent',
                roleKey,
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

  const handleGenerateAgentDocumentContent = async (options?: { targetBlockId?: string }) => {
    if (!activeCanvas || !agentChat) {
      return;
    }

    const userPrompt = agentChat.prompt.trim();
    if (!userPrompt) {
      return;
    }

    await runAgentDraftGeneration({
      conversationHistory: agentChat.messages,
      roleKey: agentChat.roleKey,
      targetBlockId: options?.targetBlockId,
      userPrompt,
    });
  };

  /** 复用默认文档 Agent 的既有会话；换角色时开新会话（与邀请 Agent 的语义一致）。 */
  const openDefaultDocumentAgentChat = () => {
    const roleKey = channelCanvasDefaultDocumentAgentKey;
    const conversationHistory = agentChat?.roleKey === roleKey ? agentChat.messages : [];
    handleInviteAgentToDocumentDiscussion(roleKey);
    return { conversationHistory, roleKey };
  };

  /**
   * 选区→AI 改写：默认文档 Agent 按「改写指令 + 选中文本 + 块上下文」生成整块改写草案，
   * 预览锚定目标块、确认「替换原文」时整块替换（选区级替换暂不支持，见计划遗留项）。
   */
  const handleRewriteAgentDocumentSelection = async ({
    blockId,
    selectedText,
  }: {
    blockId: string;
    selectedText: string;
  }) => {
    if (!activeCanvas) {
      return;
    }

    const targetBlock = activeCanvasBlocks.find((block) => block.id === blockId);
    const normalizedSelection = selectedText.replace(/\s+/g, ' ').trim();
    if (!targetBlock || !normalizedSelection) {
      return;
    }

    const userPrompt = buildChannelCanvasSelectionRewritePrompt({
      blockContext: stripChannelCanvasHtmlToText(targetBlock.body).replace(/\s+/g, ' ').trim().slice(0, 1200),
      blockTitle: formatChannelDocumentTitle(targetBlock.title, '无标题块'),
      selectedText: normalizedSelection,
    });
    const { conversationHistory, roleKey } = openDefaultDocumentAgentChat();
    await runAgentDraftGeneration({ conversationHistory, roleKey, targetBlockId: blockId, userPrompt });
  };

  /**
   * 空行空格唤起 Ask AI：空 note 块原地生成（targetBlockId=当前块，确认「替换原文」即原地写入；
   * 相比插入下方不会留下空块，也保留「插入下方」选项）。
   */
  const handleAskAgentInEmptyBlock = async ({ blockId, prompt }: { blockId: string; prompt: string }) => {
    if (!activeCanvas) {
      return;
    }

    const targetBlock = activeCanvasBlocks.find((block) => block.id === blockId);
    const userPrompt = prompt.trim();
    if (!targetBlock || !userPrompt) {
      return;
    }

    const { conversationHistory, roleKey } = openDefaultDocumentAgentChat();
    await runAgentDraftGeneration({ conversationHistory, roleKey, targetBlockId: blockId, userPrompt });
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
    handleAskAgentInEmptyBlock,
    handleChangeAgentChatPrompt,
    handleCloseAgentChat,
    handleDiscardAgentDraftPreview,
    handleGenerateAgentDocumentContent,
    handleInviteAgentToDocumentDiscussion,
    handleRegenerateAgentDraftPreview,
    handleRewriteAgentDocumentSelection,
    handleStartAgentDocumentReview,
  };
}

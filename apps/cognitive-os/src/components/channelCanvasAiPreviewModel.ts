import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';

/**
 * AI 草案预览状态机：generating（流式追加文本）→ ready（完整草案 + 操作条）
 * → applied | discarded；regenerate 由 ready 回到 generating。
 * 预览是临时 UI 态（不落快照）：确认「替换/插入下方」之前不写入任何文档块。
 */
export type ChannelCanvasAiPreviewStatus = 'applied' | 'discarded' | 'generating' | 'ready';

export type ChannelCanvasAiPreviewApplyMode = 'insert_below' | 'replace';

export type ChannelCanvasAiPreviewState = {
  /** 生成该草案的 Agent 展示名（提问上下文的一部分）。 */
  agentLabel: string;
  /** 确认写入后落到的文档块 id。 */
  appliedBlockId?: string;
  appliedMode?: ChannelCanvasAiPreviewApplyMode;
  canvasId: string;
  /** 草案正文（HTML，生成中为已流出的部分）。 */
  draftBody: string;
  draftTitle: string;
  id: string;
  /** 锚点块：预览卡与「插入下方」的落点；缺省表示文档末尾。 */
  insertAfterBlockId?: string;
  /** 触发生成的用户提问（重写时复用）。 */
  prompt: string;
  roleKey: ChannelCanvasRoleAgentKey;
  /** 草案来源 refs（预览卡来源 chips；写入时随块记录）。 */
  sourceRefs: string[];
  status: ChannelCanvasAiPreviewStatus;
  /** 替换模式的目标块 id；仅当存在时允许「替换原文」。 */
  targetBlockId?: string;
};

export type ChannelCanvasAiPreviewEvent =
  | { text: string; type: 'appendDraftText' }
  | { body: string; sourceRefs?: string[]; type: 'completeDraft' }
  | { appliedBlockId: string; mode: ChannelCanvasAiPreviewApplyMode; type: 'applyDraft' }
  | { type: 'discardDraft' }
  | { type: 'regenerateDraft' };

export const createChannelCanvasAiPreview = (init: {
  agentLabel: string;
  canvasId: string;
  draftTitle: string;
  id: string;
  insertAfterBlockId?: string;
  prompt: string;
  roleKey: ChannelCanvasRoleAgentKey;
  sourceRefs?: string[];
  targetBlockId?: string;
}): ChannelCanvasAiPreviewState => ({
  agentLabel: init.agentLabel,
  canvasId: init.canvasId,
  draftBody: '',
  draftTitle: init.draftTitle,
  id: init.id,
  insertAfterBlockId: init.insertAfterBlockId,
  prompt: init.prompt,
  roleKey: init.roleKey,
  sourceRefs: init.sourceRefs ?? [],
  status: 'generating',
  targetBlockId: init.targetBlockId,
});

export const reduceChannelCanvasAiPreview = (
  state: ChannelCanvasAiPreviewState,
  event: ChannelCanvasAiPreviewEvent,
): ChannelCanvasAiPreviewState => {
  switch (event.type) {
    case 'appendDraftText':
      return state.status === 'generating' ? { ...state, draftBody: `${state.draftBody}${event.text}` } : state;
    case 'completeDraft':
      return state.status === 'generating'
        ? { ...state, draftBody: event.body, sourceRefs: event.sourceRefs ?? state.sourceRefs, status: 'ready' }
        : state;
    case 'applyDraft':
      return state.status === 'ready' && (event.mode === 'insert_below' || Boolean(state.targetBlockId))
        ? { ...state, appliedBlockId: event.appliedBlockId, appliedMode: event.mode, status: 'applied' }
        : state;
    case 'discardDraft':
      return state.status === 'generating' || state.status === 'ready' ? { ...state, status: 'discarded' } : state;
    case 'regenerateDraft':
      return state.status === 'ready'
        ? { ...state, appliedBlockId: undefined, appliedMode: undefined, draftBody: '', status: 'generating' }
        : state;
  }
};

export const canApplyChannelCanvasAiPreview = (
  state: ChannelCanvasAiPreviewState | undefined,
  mode: ChannelCanvasAiPreviewApplyMode,
): state is ChannelCanvasAiPreviewState =>
  Boolean(state && state.status === 'ready' && (mode === 'insert_below' || state.targetBlockId));

export const getChannelCanvasAiPreviewAnchorBlockId = (state: ChannelCanvasAiPreviewState) =>
  state.targetBlockId ?? state.insertAfterBlockId;

export const isChannelCanvasAiPreviewPending = (
  state: ChannelCanvasAiPreviewState | undefined,
): state is ChannelCanvasAiPreviewState => state?.status === 'generating' || state?.status === 'ready';

import type { ChannelCanvasComment } from '../domain/types';

/** 文档右侧协作栏的四个互斥 tab：评论 / 证据 / 版本 / Agent。 */
export type ChannelCanvasCollaborationTab = 'agent' | 'comments' | 'evidence' | 'versions';

export interface ChannelCanvasCollaborationPanelState {
  activeTab: ChannelCanvasCollaborationTab | null;
}

/** 右栏默认关闭：文档画布回收全部宽度。 */
export const initialChannelCanvasCollaborationPanelState: ChannelCanvasCollaborationPanelState = {
  activeTab: null,
};

export type ChannelCanvasCollaborationPanelAction =
  | { type: 'close' }
  | { tab: ChannelCanvasCollaborationTab; type: 'openTab' }
  | { tab: ChannelCanvasCollaborationTab; type: 'toggleTab' };

/** 互斥单开 reducer：openTab 幂等打开；toggleTab 点已开 tab 再点=关闭；close 收起整栏。 */
export function reduceChannelCanvasCollaborationPanel(
  state: ChannelCanvasCollaborationPanelState,
  action: ChannelCanvasCollaborationPanelAction,
): ChannelCanvasCollaborationPanelState {
  switch (action.type) {
    case 'close':
      return state.activeTab === null ? state : { activeTab: null };
    case 'openTab':
      return state.activeTab === action.tab ? state : { activeTab: action.tab };
    case 'toggleTab':
      return { activeTab: state.activeTab === action.tab ? null : action.tab };
  }
}

export const channelCanvasCollaborationTabLabels: Record<ChannelCanvasCollaborationTab, string> = {
  agent: 'Agent',
  comments: '评论',
  evidence: '证据',
  versions: '版本',
};

export interface ChannelCanvasCollaborationPanelBadges {
  /** 未解决评论数。 */
  comments: number;
  /** 显式来源数（canvas + 块 sourceRefs 去重，与证据工作台「来源」口径一致）。 */
  evidence: number;
  /** 历史版本数。 */
  versions: number;
}

export function buildChannelCanvasCollaborationPanelBadges({
  comments,
  sourceRefs,
  versionCount,
}: {
  comments: Array<Pick<ChannelCanvasComment, 'status'>>;
  sourceRefs: string[];
  versionCount: number;
}): ChannelCanvasCollaborationPanelBadges {
  const uniqueSourceRefs = new Set(sourceRefs.map((ref) => ref.trim()).filter((ref) => ref.length > 0));

  return {
    comments: comments.filter((comment) => comment.status !== 'resolved').length,
    evidence: uniqueSourceRefs.size,
    versions: versionCount,
  };
}

/** Esc 关闭右栏的守卫：焦点在 contentEditable / 输入控件内时不关闭，避免与编辑器内 Esc 冲突。 */
export function shouldCloseChannelCanvasCollaborationPanelOnEscape(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return true;
  }
  if (
    target.isContentEditable ||
    target.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')
  ) {
    return false;
  }

  return !['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

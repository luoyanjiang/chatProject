import { useMemo, useState } from 'react';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  createChannelCanvasDocumentDiscussionActionProposals,
  getChannelCanvasDocumentDiscussionMessages,
  getChannelCanvasDocumentDiscussionParticipants,
  type ChannelCanvasDocumentDiscussionActionProposal,
  type ChannelCanvasDocumentDiscussionMessage,
  type ChannelCanvasDocumentDiscussionParticipants,
} from './channelCanvasDiscussionModel';
import {
  canConfirmChannelCanvasActionPacket,
  getChannelCanvasDocumentDiscussionActionPacket,
  reduceChannelCanvasActionPacket,
  type ChannelCanvasActionPacketReceipt,
} from './channelCanvasActionPacketModel';
import {
  createChannelCanvasManagedAgentActionBody,
  createChannelCanvasRoleAgentActionBody,
} from './channelCanvasAgentActionModel';
import {
  CHANNEL_CANVAS_ONTOCORE_EMPTY_SUMMARY,
  CHANNEL_CANVAS_ONTOCORE_UNAVAILABLE_SUMMARY,
  collectChannelCanvasOntoCoreRids,
  summarizeChannelCanvasOntoCoreResolveReceipt,
} from './channelCanvasOntoCoreEntityModel';
import type {
  ChannelCanvasActionPacketDecisionPayload,
  ChannelCanvasActionPacketDownstreamInput,
  ChannelCanvasActionPacketDownstreamResult,
  ChannelCanvasBlockPatch,
  ChannelCanvasPatch,
  ChannelListItemPatch,
} from './channelWorkArtifactTypes';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';

type UseChannelCanvasDocumentDiscussionOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  managedAgents: ManagedAgentDefinition[];
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  /**
   * 行动包写入类下游意图动作执行器（handoff→connector job、propose→opportunity）。
   * 缺省（如 mock 渲染上下文）时降级为意图占位回执，不阻塞确认流。
   */
  onExecuteActionPacketDownstream?: (
    input: ChannelCanvasActionPacketDownstreamInput,
  ) => ChannelCanvasActionPacketDownstreamResult | undefined;
  /** 行动包确认/拒绝后的审计回调（缺省时仅执行与持久化，不记审计）。 */
  onRecordActionPacketDecision?: (payload: ChannelCanvasActionPacketDecisionPayload) => void;
  /** P5-3 OntoCore 只读解析器（复用 resolve 端点）；缺省即 OntoCore 未接入，query_ontocore 降级。 */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
  workspace: Pick<ChannelWorkspace, 'lists' | 'participants'>;
};

/** 非写入类动作的回执摘要：沿用既有语义——只在 SignalHub 记录请求意图，不直接修改目标系统。 */
const actionPacketIntentSummaries: Partial<
  Record<ChannelCanvasDocumentDiscussionActionProposal['kind'], string>
> = {
  handoff_deliveryhub: '已记录交接意图，等待 DeliveryHub 确认接收',
  propose_opportunity: '已记录机会提案，等待人工进入机会流程',
  query_ontocore: '已发起 OntoCore 只读查询请求',
};

export function useChannelCanvasDocumentDiscussion({
  activeCanvas,
  activeCanvasBlocks,
  managedAgents,
  onCreateBlock,
  onCreateListItem,
  onExecuteActionPacketDownstream,
  onRecordActionPacketDecision,
  onResolveOntoCoreRefs,
  onUpdateBlock,
  onUpdateCanvas,
  onUpdateListItem,
  selectSingleBlock,
  workspace,
}: UseChannelCanvasDocumentDiscussionOptions) {
  const [documentDiscussionDraft, setDocumentDiscussionDraft] = useState('');
  const [isDocumentDiscussionMemberPickerOpen, setIsDocumentDiscussionMemberPickerOpen] = useState(false);
  const [isDocumentDiscussionAgentPickerOpen, setIsDocumentDiscussionAgentPickerOpen] = useState(false);
  const activeCanvasDiscussionMessages = activeCanvas?.discussionMessages;
  const activeCanvasDiscussionParticipants = activeCanvas?.discussionParticipants;
  const persistedDocumentDiscussionMessages = useMemo(
    () => getChannelCanvasDocumentDiscussionMessages({ discussionMessages: activeCanvasDiscussionMessages }),
    [activeCanvasDiscussionMessages],
  );
  const persistedDocumentDiscussionParticipants = useMemo(
    () => getChannelCanvasDocumentDiscussionParticipants({ discussionParticipants: activeCanvasDiscussionParticipants }),
    [activeCanvasDiscussionParticipants],
  );
  const documentDiscussionManagedAgentIds = persistedDocumentDiscussionParticipants.managedAgentIds;
  const documentDiscussionMemberIds = persistedDocumentDiscussionParticipants.memberIds;
  const documentDiscussionMessages = persistedDocumentDiscussionMessages;
  const documentDiscussionRoleKeys = persistedDocumentDiscussionParticipants.roleKeys;
  const documentDiscussionHumanCandidates = workspace.participants.filter((member) => member.kind === 'human');
  const documentDiscussionMembers = documentDiscussionMemberIds
    .map((memberId) => documentDiscussionHumanCandidates.find((member) => member.id === memberId))
    .filter((member): member is (typeof documentDiscussionHumanCandidates)[number] => Boolean(member));
  const documentDiscussionAvailableMembers = documentDiscussionHumanCandidates.filter(
    (member) => !documentDiscussionMemberIds.includes(member.id),
  );
  const documentDiscussionAvailableAgentKeys = channelCanvasRoleAgentKeys.filter(
    (roleKey) => !documentDiscussionRoleKeys.includes(roleKey),
  );
  const activeManagedAgents = managedAgents.filter((agent) => agent.status === 'active');
  const documentDiscussionManagedAgents = documentDiscussionManagedAgentIds
    .map((agentId) => activeManagedAgents.find((agent) => agent.id === agentId))
    .filter((agent): agent is ManagedAgentDefinition => Boolean(agent));
  const documentDiscussionAvailableManagedAgents = activeManagedAgents.filter(
    (agent) => !documentDiscussionManagedAgentIds.includes(agent.id),
  );

  const persistDocumentDiscussionState = ({
    managedAgentIds = documentDiscussionManagedAgentIds,
    memberIds = documentDiscussionMemberIds,
    messages = documentDiscussionMessages,
    roleKeys = documentDiscussionRoleKeys,
  }: {
    managedAgentIds?: string[];
    memberIds?: string[];
    messages?: ChannelCanvasDocumentDiscussionMessage[];
    roleKeys?: ChannelCanvasRoleAgentKey[];
  }) => {
    if (!activeCanvas) {
      return;
    }

    const participants: ChannelCanvasDocumentDiscussionParticipants = {
      managedAgentIds,
      memberIds,
      roleKeys,
    };

    onUpdateCanvas(activeCanvas.id, {
      discussionMessages: messages,
      discussionParticipants: participants,
    });
  };

  const handleAddDocumentDiscussionMember = (memberId: string) => {
    const nextMemberIds = documentDiscussionMemberIds.includes(memberId)
      ? documentDiscussionMemberIds
      : [...documentDiscussionMemberIds, memberId];
    persistDocumentDiscussionState({ memberIds: nextMemberIds });
    setIsDocumentDiscussionMemberPickerOpen(false);
  };

  const handleAddDocumentDiscussionAgent = (roleKey: ChannelCanvasRoleAgentKey) => {
    const nextRoleKeys = documentDiscussionRoleKeys.includes(roleKey)
      ? documentDiscussionRoleKeys
      : [...documentDiscussionRoleKeys, roleKey];
    persistDocumentDiscussionState({ roleKeys: nextRoleKeys });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleAddDocumentDiscussionManagedAgent = (agentId: string) => {
    const nextManagedAgentIds = documentDiscussionManagedAgentIds.includes(agentId)
      ? documentDiscussionManagedAgentIds
      : [...documentDiscussionManagedAgentIds, agentId];
    persistDocumentDiscussionState({ managedAgentIds: nextManagedAgentIds });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleSubmitDocumentDiscussionMessage = () => {
    const text = documentDiscussionDraft.trim();
    if (!text || !activeCanvas) {
      return;
    }

    const now = createUiTemporalIdPart();
    const contextSummary = activeCanvasBlocks
      .slice(0, 3)
      .map((block) => formatChannelDocumentTitle(block.title, '无标题块'))
      .join('、');
    const sharedContextText = `已读取当前文档 ${activeCanvasBlocks.length} 个内容块${contextSummary ? `：${contextSummary}` : ''}。`;
    const roleAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionRoleKeys.map((roleKey, index) => {
      const profile = channelCanvasRoleAgentProfiles[roleKey];
      const bodyToAppend = createChannelCanvasRoleAgentActionBody(roleKey, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      });

      return {
        actionProposals: createChannelCanvasDocumentDiscussionActionProposals(profile.label),
        authorAgentRef: `agent:document-agent-${roleKey}`,
        authorLabel: profile.label,
        authorType: 'agent',
        bodyToAppend,
        id: `document-discussion-${activeCanvas.id}-${now}-agent-${roleKey}-${index}`,
        text: `${sharedContextText}我会重点处理${profile.focus}。`,
        titleToAppend: `${profile.label} 讨论产出`,
      };
    });
    const managedAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionManagedAgents.map((agent, index) => ({
      actionProposals: createChannelCanvasDocumentDiscussionActionProposals(agent.name),
      authorAgentRef: `agent:managed-agent-${agent.id}`,
      authorLabel: agent.name,
      authorType: 'agent',
      bodyToAppend: createChannelCanvasManagedAgentActionBody(agent, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      }),
      id: `document-discussion-${activeCanvas.id}-${now}-managed-${agent.id}-${index}`,
      text: `${sharedContextText}我会按“${agent.responsibility}”补充可执行内容。`,
      titleToAppend: `${agent.name} 讨论产出`,
    }));

    const nextMessages: ChannelCanvasDocumentDiscussionMessage[] = [
      ...documentDiscussionMessages,
      {
        authorLabel: '你',
        authorType: 'user',
        id: `document-discussion-${activeCanvas.id}-${now}-user`,
        text,
      },
      {
        authorLabel: '通用 AI',
        authorType: 'agent',
        id: `document-discussion-${activeCanvas.id}-${now}-general-ai`,
        text: `${sharedContextText}我会把讨论同步给已加入的成员和 Agent，并沉淀可写入文档的后续动作。`,
      },
      ...roleAgentReplies,
      ...managedAgentReplies,
    ];

    persistDocumentDiscussionState({ messages: nextMessages });
    setDocumentDiscussionDraft('');
  };

  const handleAppendDocumentDiscussionAgentMessage = (messageId: string) => {
    if (!activeCanvas) {
      return;
    }

    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    if (!message?.bodyToAppend || message.isAppendedToDocument) {
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body: message.bodyToAppend,
      title: message.titleToAppend ?? `${message.authorLabel} 讨论产出`,
    });
    selectSingleBlock(createdBlockId);
    const nextMessages = documentDiscussionMessages.map((item) =>
      item.id === messageId ? { ...item, isAppendedToDocument: true } : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  /** 收集当前文档上下文中的 OntoCore rid（用于 query_ontocore 只读解析）。 */
  const collectDocumentDiscussionOntoCoreRids = (message: ChannelCanvasDocumentDiscussionMessage) => {
    const candidateRefs = [
      ...activeCanvasBlocks.flatMap((block) => block.sourceRefs),
      ...(activeCanvas?.sourceRefs ?? []),
      ...(message.authorAgentRef ? [message.authorAgentRef] : []),
    ];
    return collectChannelCanvasOntoCoreRids(candidateRefs);
  };

  /** query_ontocore 只读解析：命中→实体摘要回执，未接入/无引用→降级回执，全程不阻塞确认。 */
  const executeDocumentDiscussionOntoCoreQuery = async (
    message: ChannelCanvasDocumentDiscussionMessage,
    action: ChannelCanvasDocumentDiscussionActionProposal,
    executedAt: string,
  ): Promise<ChannelCanvasActionPacketReceipt> => {
    const receiptId = `ontocore-${createUiTemporalIdPart()}`;
    const rids = collectDocumentDiscussionOntoCoreRids(message);

    if (!onResolveOntoCoreRefs) {
      return { actionId: action.id, executedAt, receiptId, summary: CHANNEL_CANVAS_ONTOCORE_UNAVAILABLE_SUMMARY };
    }
    if (rids.length === 0) {
      return { actionId: action.id, executedAt, receiptId, summary: CHANNEL_CANVAS_ONTOCORE_EMPTY_SUMMARY };
    }

    try {
      const result = await onResolveOntoCoreRefs(rids);
      return {
        actionId: action.id,
        executedAt,
        receiptId,
        summary: summarizeChannelCanvasOntoCoreResolveReceipt(result),
      };
    } catch {
      return { actionId: action.id, executedAt, receiptId, summary: CHANNEL_CANVAS_ONTOCORE_UNAVAILABLE_SUMMARY };
    }
  };

  /**
   * 执行行动包中的单项动作，返回回执（P5-5 三类意图动作接真实下游）：
   * - create_list_item：真正创建 List 项（产物带 `agent:` 来源标记，作模板）；
   * - handoff_deliveryhub / propose_opportunity：经 app 层执行器落 connector job / opportunity；
   * - query_ontocore：只读解析实体摘要。
   * 下游执行器缺省或执行失败时降级为意图占位回执（不阻塞确认）；create_list_item 无可用 List 时不产生回执。
   */
  const executeDocumentDiscussionPacketAction = async (
    message: ChannelCanvasDocumentDiscussionMessage,
    action: ChannelCanvasDocumentDiscussionActionProposal,
    executedAt: string,
  ): Promise<ChannelCanvasActionPacketReceipt | undefined> => {
    if (action.kind === 'create_list_item') {
      const targetList = workspace.lists.find((list) => list.status === 'active') ?? workspace.lists[0];
      const createdItemId = targetList ? onCreateListItem(targetList.id) : undefined;
      if (!createdItemId) {
        return undefined;
      }

      const itemTitle = `${message.authorLabel} 后续动作`;
      onUpdateListItem(createdItemId, {
        sourceRefs: [
          message.authorAgentRef ?? `agent:${message.authorLabel}`,
          ...(activeCanvas ? [`canvas:${activeCanvas.id}`] : []),
        ],
        title: itemTitle,
      });
      return {
        actionId: action.id,
        executedAt,
        receiptId: createdItemId,
        summary: `已创建 List 条目：${itemTitle}`,
      };
    }

    if (action.kind === 'query_ontocore') {
      return executeDocumentDiscussionOntoCoreQuery(message, action, executedAt);
    }

    if (
      (action.kind === 'handoff_deliveryhub' || action.kind === 'propose_opportunity') &&
      onExecuteActionPacketDownstream &&
      activeCanvas
    ) {
      const downstream = onExecuteActionPacketDownstream({
        agentLabel: message.authorLabel,
        agentRef: message.authorAgentRef,
        canvasId: activeCanvas.id,
        canvasTitle: formatChannelDocumentTitle(activeCanvas.title),
        executedAt,
        kind: action.kind,
        messageId: message.id,
        summary: message.text,
      });
      if (downstream) {
        return { actionId: action.id, executedAt, ...downstream };
      }
    }

    return {
      actionId: action.id,
      executedAt,
      receiptId: `intent-${action.kind}-${createUiTemporalIdPart()}`,
      summary: actionPacketIntentSummaries[action.kind] ?? `已确认：${action.label}`,
    };
  };

  /** 确认执行行动包：只执行勾选项，状态与回执持久化到讨论消息，并记录审计。 */
  const handleConfirmDocumentDiscussionActionPacket = async (messageId: string, selectedActionIds: string[]) => {
    if (!activeCanvas) {
      return;
    }

    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    const proposals = message?.actionProposals ?? [];
    if (!message || proposals.length === 0) {
      return;
    }

    const packet = getChannelCanvasDocumentDiscussionActionPacket(message);
    if (!canConfirmChannelCanvasActionPacket(packet, selectedActionIds)) {
      return;
    }

    const selectedIdSet = new Set(selectedActionIds);
    const now = new Date().toISOString();
    const selectedActions = proposals.filter((action) => selectedIdSet.has(action.id));
    const receipts: ChannelCanvasActionPacketReceipt[] = [];
    for (const action of selectedActions) {
      const receipt = await executeDocumentDiscussionPacketAction(message, action, now);
      if (receipt) {
        receipts.push(receipt);
      }
    }
    const nextPacket = reduceChannelCanvasActionPacket(packet, {
      decidedAt: now,
      receipts,
      totalActionCount: proposals.length,
      type: 'confirm',
    });
    if (nextPacket === packet) {
      return;
    }

    const receiptByActionId = new Map(receipts.map((receipt) => [receipt.actionId, receipt]));
    const nextMessages = documentDiscussionMessages.map((item) =>
      item.id === messageId
        ? {
            ...item,
            actionPacket: nextPacket,
            actionProposals: item.actionProposals?.map((action) => {
              const receipt = receiptByActionId.get(action.id);
              return receipt ? { ...action, resultLabel: receipt.summary, status: 'done' as const } : action;
            }),
          }
        : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
    onRecordActionPacketDecision?.({
      agentLabel: message.authorLabel,
      canvasId: activeCanvas.id,
      decision: 'confirmed',
      executedActionKinds: proposals
        .filter((action) => receiptByActionId.has(action.id))
        .map((action) => action.kind),
      messageId,
      packetStatus: nextPacket.status,
      receipts,
    });
  };

  /** 拒绝行动包：不执行任何动作，状态持久化到讨论消息，并记录审计。 */
  const handleRejectDocumentDiscussionActionPacket = (messageId: string) => {
    if (!activeCanvas) {
      return;
    }

    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    if (!message || !message.actionProposals?.length) {
      return;
    }

    const packet = getChannelCanvasDocumentDiscussionActionPacket(message);
    const now = new Date().toISOString();
    const nextPacket = reduceChannelCanvasActionPacket(packet, { decidedAt: now, type: 'reject' });
    if (nextPacket === packet) {
      return;
    }

    const nextMessages = documentDiscussionMessages.map((item) =>
      item.id === messageId ? { ...item, actionPacket: nextPacket } : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
    onRecordActionPacketDecision?.({
      agentLabel: message.authorLabel,
      canvasId: activeCanvas.id,
      decision: 'rejected',
      executedActionKinds: [],
      messageId,
      packetStatus: nextPacket.status,
      receipts: [],
    });
  };

  return {
    documentDiscussionAvailableAgentKeys,
    documentDiscussionAvailableManagedAgents,
    documentDiscussionAvailableMembers,
    documentDiscussionDraft,
    documentDiscussionManagedAgents,
    documentDiscussionMembers,
    documentDiscussionMessages,
    documentDiscussionRoleKeys,
    handleAddDocumentDiscussionAgent,
    handleAddDocumentDiscussionManagedAgent,
    handleAddDocumentDiscussionMember,
    handleAppendDocumentDiscussionAgentMessage,
    handleConfirmDocumentDiscussionActionPacket,
    handleRejectDocumentDiscussionActionPacket,
    handleSubmitDocumentDiscussionMessage,
    handleToggleDocumentDiscussionAgentPicker: () => {
      setIsDocumentDiscussionAgentPickerOpen((current) => !current);
      setIsDocumentDiscussionMemberPickerOpen(false);
    },
    handleToggleDocumentDiscussionMemberPicker: () => {
      setIsDocumentDiscussionMemberPickerOpen((current) => !current);
      setIsDocumentDiscussionAgentPickerOpen(false);
    },
    isDocumentDiscussionAgentPickerOpen,
    isDocumentDiscussionMemberPickerOpen,
    setDocumentDiscussionDraft,
  };
}

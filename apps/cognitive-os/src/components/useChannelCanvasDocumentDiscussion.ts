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
  channelCanvasDocumentDiscussionParticipantsRefPrefix,
  channelCanvasDocumentDiscussionRefPrefix,
  createChannelCanvasDocumentDiscussionActionProposals,
  createEmptyChannelCanvasDocumentDiscussionParticipants,
  getChannelCanvasDocumentDiscussionMessages,
  getChannelCanvasDocumentDiscussionParticipants,
  serializeChannelCanvasDocumentDiscussionMessageRef,
  serializeChannelCanvasDocumentDiscussionParticipantsRef,
  type ChannelCanvasDocumentDiscussionActionProposal,
  type ChannelCanvasDocumentDiscussionMessage,
  type ChannelCanvasDocumentDiscussionParticipants,
} from './channelCanvasDiscussionModel';
import {
  createChannelCanvasManagedAgentActionBody,
  createChannelCanvasRoleAgentActionBody,
} from './channelCanvasAgentActionModel';
import type { ChannelCanvasBlockPatch, ChannelCanvasPatch, ChannelListItemPatch } from './channelWorkArtifactTypes';

type ChannelCanvasDocumentDiscussionActionCandidate = {
  actionId: string;
  messageId: string;
};

type UseChannelCanvasDocumentDiscussionOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  managedAgents: ManagedAgentDefinition[];
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  selectSingleBlock: (blockId?: string) => void;
  workspace: Pick<ChannelWorkspace, 'lists' | 'participants'>;
};

export function useChannelCanvasDocumentDiscussion({
  activeCanvas,
  activeCanvasBlocks,
  managedAgents,
  onCreateBlock,
  onCreateListItem,
  onUpdateBlock,
  onUpdateCanvas,
  onUpdateListItem,
  selectSingleBlock,
  workspace,
}: UseChannelCanvasDocumentDiscussionOptions) {
  const [documentDiscussionDraft, setDocumentDiscussionDraft] = useState('');
  const [isDocumentDiscussionMemberPickerOpen, setIsDocumentDiscussionMemberPickerOpen] = useState(false);
  const [isDocumentDiscussionAgentPickerOpen, setIsDocumentDiscussionAgentPickerOpen] = useState(false);
  const [documentDiscussionActionCandidate, setDocumentDiscussionActionCandidate] = useState<
    ChannelCanvasDocumentDiscussionActionCandidate | undefined
  >();
  const activeCanvasSourceRefs = activeCanvas?.sourceRefs;
  const persistedDocumentDiscussionMessages = useMemo(
    () => (activeCanvasSourceRefs ? getChannelCanvasDocumentDiscussionMessages(activeCanvasSourceRefs) : []),
    [activeCanvasSourceRefs],
  );
  const persistedDocumentDiscussionParticipants = useMemo(
    () =>
      activeCanvasSourceRefs
        ? getChannelCanvasDocumentDiscussionParticipants(activeCanvasSourceRefs)
        : createEmptyChannelCanvasDocumentDiscussionParticipants(),
    [activeCanvasSourceRefs],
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
  const activeDocumentDiscussionActionCandidateMessage = documentDiscussionMessages.find(
    (message) => message.id === documentDiscussionActionCandidate?.messageId,
  );
  const activeDocumentDiscussionActionCandidate = activeDocumentDiscussionActionCandidateMessage?.actionProposals?.find(
    (action) => action.id === documentDiscussionActionCandidate?.actionId,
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
      sourceRefs: [
        ...activeCanvas.sourceRefs.filter(
          (ref) =>
            !ref.startsWith(channelCanvasDocumentDiscussionRefPrefix) &&
            !ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix),
        ),
        serializeChannelCanvasDocumentDiscussionParticipantsRef(participants),
        ...messages.map(serializeChannelCanvasDocumentDiscussionMessageRef),
      ],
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
      item.id === messageId
        ? {
            ...item,
            actionProposals: item.actionProposals?.map((action) =>
              action.id === 'action-write-document'
                ? { ...action, resultLabel: '已写入文档', status: 'done' as const }
                : action,
            ),
            isAppendedToDocument: true,
          }
        : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const updateDocumentDiscussionAction = (
    messageId: string,
    actionId: string,
    patch: Partial<Pick<ChannelCanvasDocumentDiscussionActionProposal, 'resultLabel' | 'status'>>,
  ) => {
    const nextMessages = documentDiscussionMessages.map((message) =>
      message.id === messageId
        ? {
            ...message,
            actionProposals: message.actionProposals?.map((action) =>
              action.id === actionId ? { ...action, ...patch } : action,
            ),
          }
        : message,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const executeDocumentDiscussionAction = (
    message: ChannelCanvasDocumentDiscussionMessage,
    action: ChannelCanvasDocumentDiscussionActionProposal,
  ) => {
    if (action.kind === 'create_list_item') {
      const targetList = workspace.lists.find((list) => list.status === 'active') ?? workspace.lists[0];
      const createdItemId = targetList ? onCreateListItem(targetList.id) : undefined;
      if (createdItemId) {
        onUpdateListItem(createdItemId, {
          title: `${message.authorLabel} 后续动作`,
        });
        updateDocumentDiscussionAction(message.id, action.id, {
          resultLabel: '已创建 List item',
          status: 'done',
        });
      }
      return;
    }

    updateDocumentDiscussionAction(message.id, action.id, {
      resultLabel: `已确认：${action.label}`,
      status: 'confirmed',
    });
  };

  const handleDocumentDiscussionAction = (messageId: string, actionId: string) => {
    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    const action = message?.actionProposals?.find((item) => item.id === actionId);
    if (!message || !action || action.status === 'confirmed' || action.status === 'done') {
      return;
    }

    if (action.confirmationRequired) {
      setDocumentDiscussionActionCandidate({ actionId, messageId });
      return;
    }

    executeDocumentDiscussionAction(message, action);
  };

  const handleConfirmDocumentDiscussionAction = () => {
    const message = documentDiscussionMessages.find((item) => item.id === documentDiscussionActionCandidate?.messageId);
    const action = message?.actionProposals?.find((item) => item.id === documentDiscussionActionCandidate?.actionId);
    if (message && action) {
      executeDocumentDiscussionAction(message, action);
    }
    setDocumentDiscussionActionCandidate(undefined);
  };

  return {
    activeDocumentDiscussionActionCandidate,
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
    handleCancelDocumentDiscussionAction: () => setDocumentDiscussionActionCandidate(undefined),
    handleConfirmDocumentDiscussionAction,
    handleDocumentDiscussionAction,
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

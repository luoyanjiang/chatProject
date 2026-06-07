import {
  buildIdeaDiscussionExtractionRefs,
  ideaDiscussionExtractionLabelByKind,
  normalizeSignalSourceId,
  resolveIdeaDiscussionExtractionState,
  type IdeaDiscussionExtractionKind,
} from '../components/ideaDiscussionExtractionModel';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import { composeChannelMessage } from '../domain/selectors';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  IdeaRecord,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateIdeaDiscussionActionsOptions {
  activeWorkflowIdea: IdeaRecord;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  channelRows: Channel[];
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  resourceApi?: CognitiveOsBackendResourceApi;
  selectedChannel: Channel;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

export function createIdeaDiscussionActions({
  activeWorkflowIdea,
  addAuditEvent,
  applySnapshotToState,
  channelMemberRows,
  channelMessageRows,
  channelRows,
  commandApi,
  isBackendMode,
  resourceApi,
  selectedChannel,
  setChannelMessageRows,
  setIdeaRows,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateIdeaDiscussionActionsOptions) {
  const resolveSourceChannelContext = () => {
    const sourceChannel =
      channelRows.find((channel) => channel.id === activeWorkflowIdea.sourceChannelId) ?? selectedChannel;
    const sourceMembers = channelMemberRows.filter((member) => member.channelId === sourceChannel.id);
    const humanActor =
      sourceMembers.find((member) => member.kind === 'human' && member.isAdmin) ??
      sourceMembers.find((member) => member.kind === 'human');
    const aiActor = sourceMembers.find((member) => member.kind === 'ai');

    return {
      aiActor,
      humanActor,
      sourceChannel,
    };
  };

  const handleIdeaDiscussionMessageSend = (content: string) => {
    const trimmedContent = content.trim();
    const { aiActor, humanActor, sourceChannel } = resolveSourceChannelContext();

    if (!trimmedContent || !humanActor) {
      return;
    }

    const tracedContent = `[Idea:${activeWorkflowIdea.id}] ${trimmedContent}`;

    if (resourceApi && isBackendMode) {
      const shouldTriggerAiIntervention = /@ai|@AI/.test(trimmedContent) && Boolean(aiActor && commandApi);

      void resourceApi
        .createChannelMessage(sourceChannel.id, {
          actorId: humanActor.id,
          content: tracedContent,
        })
        .then((response) => {
          setChannelMessageRows((current) =>
            current.some((message) => message.id === response.message.id)
              ? current
              : [...current, response.message],
          );
          addAuditEvent(response.auditEvent);

          if (shouldTriggerAiIntervention && aiActor && commandApi) {
            return commandApi
              .runAgentRuntimeTask({
                actor: aiActor.name,
                channelId: sourceChannel.id,
                ideaId: activeWorkflowIdea.id,
                kind: 'discussion_intervention',
              })
              .then((agentResponse) => {
                applySnapshotToState(agentResponse.snapshot);
                setIsAiEventPanelOpen(true);
                setIsAiEventPanelDismissed(false);
              });
          }

          return undefined;
        })
        .catch(() => undefined);

      return;
    }

    const result = composeChannelMessage({
      channel: sourceChannel,
      channelMembers: channelMemberRows,
      content: tracedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === sourceChannel.id).length,
      humanActor,
      aiActor,
      now: new Date().toISOString(),
    });

    setChannelMessageRows((current) => [...current, ...result.messages]);
    if (result.auditEvent) {
      addAuditEvent(result.auditEvent);
    }
  };

  const handleIdeaDiscussionMessageExtraction = (
    message: ChannelMessage,
    extractionKind: IdeaDiscussionExtractionKind,
  ) => {
    const refs = buildIdeaDiscussionExtractionRefs(message);
    if (!refs.label || resolveIdeaDiscussionExtractionState(activeWorkflowIdea, message)[extractionKind]) {
      return;
    }

    const now = new Date().toISOString();
    const compactNow = normalizeSignalSourceId(now);
    setIdeaRows((current) =>
      current.map((idea) => {
        if (idea.id !== activeWorkflowIdea.id) {
          return idea;
        }

        if (extractionKind === 'evidence') {
          if (idea.evidence.some((evidence) => evidence.id === refs.evidenceId)) {
            return idea;
          }

          return {
            ...idea,
            evidence: [
              ...idea.evidence,
              {
                id: refs.evidenceId,
                label: refs.label,
                strength: 0.68,
              },
            ],
          };
        }

        if (extractionKind === 'assumption') {
          if (idea.assumptions.some((assumption) => assumption.id === refs.assumptionId)) {
            return idea;
          }

          return {
            ...idea,
            assumptions: [
              ...idea.assumptions,
              {
                id: refs.assumptionId,
                label: refs.label,
                status: 'unverified',
              },
            ],
          };
        }

        if (extractionKind === 'counter_evidence') {
          if ((idea.counterEvidence ?? []).some((counterEvidence) => counterEvidence.id === refs.counterEvidenceId)) {
            return idea;
          }

          return {
            ...idea,
            counterEvidence: [
              ...(idea.counterEvidence ?? []),
              {
                id: refs.counterEvidenceId,
                label: refs.label,
                sourceMessageId: message.id,
                strength: 0.64,
              },
            ],
          };
        }

        const riskLabel = refs.riskLabel;
        if (idea.risks.includes(riskLabel)) {
          return idea;
        }

        return {
          ...idea,
          risks: [...idea.risks, riskLabel],
        };
      }),
    );

    addAuditEvent(
      {
        id: `audit-idea-discussion-extracted-${activeWorkflowIdea.id}-${refs.normalizedMessageId}-${extractionKind}-${compactNow}`,
        action: 'idea.discussion_extracted',
        actor: message.authorName,
        targetId: activeWorkflowIdea.id,
        targetType: 'IdeaRecord',
        summary: `${message.authorName} 将讨论消息提取为${ideaDiscussionExtractionLabelByKind[extractionKind]}：${refs.label}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  return {
    handleIdeaDiscussionMessageExtraction,
    handleIdeaDiscussionMessageSend,
  };
}

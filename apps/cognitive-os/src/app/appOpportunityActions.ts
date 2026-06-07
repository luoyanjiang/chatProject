import type { Dispatch, SetStateAction } from 'react';
import type { ViewKey } from './appNavigationModel';
import {
  createIdeaFromOpportunity,
  transitionOpportunityForRadar,
} from '../domain/opportunityRadar';
import { promoteSignalsToOpportunity } from '../domain/opportunitySignals';
import type {
  AuditEvent,
  IdeaRecord,
  Opportunity,
  Signal,
} from '../domain/types';
import {
  createSourceChannelOrganizationScope,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
} from '../domain/workspaceNavigation';

interface CreateOpportunityActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  ideaRows: IdeaRecord[];
  openWorkspaceView: (
    view: ViewKey,
    options?: {
      focusIdeaId?: string;
      channelTab?: ChannelWorkspaceTabKey;
      organizationScope?: OrganizationScope;
      preserveOrganizationScope?: boolean;
    },
  ) => void;
  opportunityRows: Opportunity[];
  signalRows: Signal[];
  setIdeaRows: Dispatch<SetStateAction<IdeaRecord[]>>;
  setOpportunityRows: Dispatch<SetStateAction<Opportunity[]>>;
  setOrganizationScope: Dispatch<SetStateAction<OrganizationScope>>;
  setSelectedIdeaId: Dispatch<SetStateAction<string>>;
  setSelectedOpportunityId: Dispatch<SetStateAction<string>>;
  setSignalRows: Dispatch<SetStateAction<Signal[]>>;
}

type OpportunityAuditAction = Extract<AuditEvent['action'], `opportunity.${string}`>;

export function createOpportunityActions({
  addAuditEvent,
  ideaRows,
  openWorkspaceView,
  opportunityRows,
  signalRows,
  setIdeaRows,
  setOpportunityRows,
  setOrganizationScope,
  setSelectedIdeaId,
  setSelectedOpportunityId,
  setSignalRows,
}: CreateOpportunityActionsOptions) {
  const addOpportunityAuditEvent = (
    opportunity: Opportunity,
    action: OpportunityAuditAction,
    summary: string,
    now: string,
  ) => {
    addAuditEvent(
      {
        id: `audit-${action}-${opportunity.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action,
        actor: '机会雷达',
        targetId: opportunity.id,
        targetType: 'Opportunity',
        summary,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const updateOpportunityRow = (
    opportunityId: string,
    updater: (opportunity: Opportunity, now: string) => Opportunity,
    audit: {
      action: OpportunityAuditAction;
      summary: string;
    },
  ) => {
    const now = new Date().toISOString();
    const opportunity = opportunityRows.find((item) => item.id === opportunityId);

    if (!opportunity) {
      return;
    }

    const nextOpportunity = updater(opportunity, now);
    setOpportunityRows((current) => current.map((item) => (item.id === opportunityId ? nextOpportunity : item)));
    addOpportunityAuditEvent(nextOpportunity, audit.action, audit.summary, now);
  };

  const handleAssignOpportunityOwner = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'assign_owner',
          now,
          ownerRole: opportunity.ownerRole ?? '频道管理员',
        }),
      {
        action: 'opportunity.owner_assigned',
        summary: '机会雷达已为机会指定频道管理员 Owner。',
      },
    );
  };

  const handleRequestOpportunityResearch = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'request_ai_research',
          now,
        }),
      {
        action: 'opportunity.research_requested',
        summary: '机会进入 AI 辅助可行性调研。',
      },
    );
  };

  const handleDismissOpportunity = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'dismiss',
          now,
        }),
      {
        action: 'opportunity.dismissed',
        summary: '机会已从雷达中暂时忽略。',
      },
    );
  };

  const handleArchiveOpportunity = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'archive',
          now,
        }),
      {
        action: 'opportunity.archived',
        summary: '机会已归档。',
      },
    );
  };

  const handleCreateIdeaFromOpportunity = (opportunityId: string) => {
    const opportunity = opportunityRows.find((item) => item.id === opportunityId);

    if (!opportunity) {
      return;
    }

    const now = new Date().toISOString();
    const idea = createIdeaFromOpportunity(opportunity, {
      existingIdeas: ideaRows,
      now,
    });

    setIdeaRows((current) => (current.some((item) => item.id === idea.id) ? current : [idea, ...current]));
    setOpportunityRows((current) =>
      current.map((item) =>
        item.id === opportunityId
          ? transitionOpportunityForRadar(item, {
              action: 'create_idea',
              now,
              relatedIdeaId: idea.id,
            })
          : item,
      ),
    );
    setSelectedIdeaId(idea.id);
    setOrganizationScope(createSourceChannelOrganizationScope(idea.sourceChannelId));
    addOpportunityAuditEvent(opportunity, 'opportunity.idea_created', `机会已生成 Idea：${idea.title}`, now);
    openWorkspaceView('ideas', {
      focusIdeaId: idea.id,
      organizationScope: createSourceChannelOrganizationScope(idea.sourceChannelId),
      preserveOrganizationScope: true,
    });
  };

  const handleCreateOpportunityFromSignal = (signalId: string) => {
    const signal = signalRows.find((item) => item.id === signalId);
    if (!signal || opportunityRows.some((opportunity) => opportunity.signalIds.includes(signal.id))) {
      return;
    }

    const now = new Date().toISOString();
    const baseOpportunityId = `opp-from-${signal.id.replace(/^signal-/, '')}`;
    const opportunityId = opportunityRows.some((opportunity) => opportunity.id === baseOpportunityId)
      ? `${baseOpportunityId}-${opportunityRows.length + 1}`
      : baseOpportunityId;
    const opportunity = promoteSignalsToOpportunity({
      id: opportunityId,
      now,
      signals: [signal],
      title: signal.title,
    });

    setOpportunityRows((current) =>
      current.some((item) => item.id === opportunity.id || item.signalIds.includes(signal.id))
        ? current
        : [opportunity, ...current],
    );
    setSignalRows((current) =>
      current.map((item) =>
        item.id === signal.id ? { ...item, status: 'promoted_to_opportunity', updatedAt: now } : item,
      ),
    );
    setSelectedOpportunityId(opportunity.id);
    addOpportunityAuditEvent(
      opportunity,
      'opportunity.created_from_signal',
      `Signal 已生成 Opportunity：${signal.title}`,
      now,
    );
  };

  return {
    handleArchiveOpportunity,
    handleAssignOpportunityOwner,
    handleCreateIdeaFromOpportunity,
    handleCreateOpportunityFromSignal,
    handleDismissOpportunity,
    handleRequestOpportunityResearch,
  };
}

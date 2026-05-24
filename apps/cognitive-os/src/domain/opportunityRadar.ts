import type { UserChannelPreference, OrganizationScope } from './workspaceNavigation';
import type { Channel, IdeaRecord, Opportunity, OpportunityStatus, Signal } from './types';

export type OpportunityRadarAction =
  | 'assign_owner'
  | 'request_ai_research'
  | 'create_idea'
  | 'dismiss'
  | 'archive';

export interface OpportunityRadarRow {
  id: string;
  title: string;
  summary: string;
  status: OpportunityStatus;
  ownerRole?: string;
  primaryChannelId: string;
  channelNames: string[];
  signalCount: number;
  evidenceCount: number;
  ontologyRefCount: number;
  heatScore: number;
  evidenceStrength: number;
  knowledgeSupport: number;
  businessImpact: number;
  signalSummaries: OpportunityRadarSignalSummary[];
  relatedIdeaIds: string[];
  nextActions: OpportunityRadarAction[];
}

export interface OpportunityRadarSignalSummary {
  id: string;
  title: string;
  summary: string;
  signalType: Signal['signalType'];
  confidence: number;
  sourceLabel: string;
  evidenceRefs: string[];
  recommendedAction: Signal['recommendedAction'];
}

export interface OpportunitySignalInboxRow {
  id: string;
  title: string;
  summary: string;
  signalType: Signal['signalType'];
  status: Signal['status'];
  recommendedAction: Signal['recommendedAction'];
  channelIds: string[];
  channelNames: string[];
  confidence: number;
  heat: number;
  evidenceCount: number;
  ontologyRefCount: number;
  sourceLabel: string;
  createdAt: string;
}

export interface BuildOpportunityRadarRowsInput {
  channels: Channel[];
  opportunities: Opportunity[];
  signals: Signal[];
  organizationScope?: OrganizationScope;
  userChannelPreferences?: Record<string, UserChannelPreference>;
  includeArchived?: boolean;
}

export interface CreateIdeaFromOpportunityOptions {
  existingIdeas: IdeaRecord[];
  now?: string;
}

export interface TransitionOpportunityForRadarInput {
  action: OpportunityRadarAction;
  now?: string;
  ownerRole?: string;
  relatedIdeaId?: string;
}

const defaultScope: OrganizationScope = { kind: 'all' };

const unique = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const channelMatchesScope = (
  channelId: string,
  scope: OrganizationScope,
  preferences: Record<string, UserChannelPreference>,
) => {
  if (scope.kind === 'all') {
    return true;
  }
  if (scope.kind === 'source_channel') {
    return channelId === scope.channelId;
  }

  const preference = preferences[channelId];

  if (scope.kind === 'joined_channels') {
    return !!preference?.isJoined;
  }

  return !!preference?.isFollowed;
};

const opportunityMatchesScope = (
  opportunity: Opportunity,
  scope: OrganizationScope,
  preferences: Record<string, UserChannelPreference>,
) => opportunity.channelIds.some((channelId) => channelMatchesScope(channelId, scope, preferences));

const nextActionsForOpportunity = (opportunity: Opportunity): OpportunityRadarAction[] => {
  if (opportunity.status === 'dismissed' || opportunity.status === 'archived') {
    return ['archive'];
  }

  return [
    opportunity.ownerRole ? 'request_ai_research' : 'assign_owner',
    'create_idea',
    'dismiss',
  ];
};

export function buildOpportunityRadarRows({
  channels,
  includeArchived = false,
  opportunities,
  organizationScope = defaultScope,
  signals,
  userChannelPreferences = {},
}: BuildOpportunityRadarRowsInput): OpportunityRadarRow[] {
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));
  const signalById = new Map(signals.map((signal) => [signal.id, signal]));

  return opportunities
    .filter((opportunity) => includeArchived || !['archived'].includes(opportunity.status))
    .filter((opportunity) => opportunityMatchesScope(opportunity, organizationScope, userChannelPreferences))
    .map((opportunity) => {
      const linkedSignals = opportunity.signalIds
        .map((signalId) => signalById.get(signalId))
        .filter((signal): signal is Signal => !!signal);
      const signalCount =
        opportunity.signalIds.length > 0
          ? opportunity.signalIds.length
          : signals.filter((signal) => signal.channelIds.some((channelId) => opportunity.channelIds.includes(channelId)))
              .length;
      const evidenceCount = unique([
        ...opportunity.evidenceRefs,
        ...opportunity.signalIds.flatMap((signalId) => signalById.get(signalId)?.evidenceRefs ?? []),
      ]).length;

      return {
        id: opportunity.id,
        title: opportunity.title,
        summary: opportunity.summary,
        status: opportunity.status,
        ownerRole: opportunity.ownerRole,
        primaryChannelId: opportunity.channelIds[0] ?? '',
        channelNames: opportunity.channelIds.map((channelId) => channelById.get(channelId)?.name ?? channelId),
        signalCount,
        evidenceCount,
        ontologyRefCount: opportunity.ontologyRefs.length,
        heatScore: opportunity.heatScore,
        evidenceStrength: opportunity.evidenceStrength,
        knowledgeSupport: opportunity.knowledgeSupport,
        businessImpact: opportunity.businessImpact,
        signalSummaries: linkedSignals.map((signal) => ({
          id: signal.id,
          title: signal.title,
          summary: signal.summary,
          signalType: signal.signalType,
          confidence: signal.confidence,
          sourceLabel: signal.sourceRef.label ?? signal.sourceRef.id,
          evidenceRefs: signal.evidenceRefs,
          recommendedAction: signal.recommendedAction,
        })),
        relatedIdeaIds: opportunity.relatedIdeaIds,
        nextActions: nextActionsForOpportunity(opportunity),
      };
    })
    .sort((left, right) => right.heatScore - left.heatScore);
}

export function buildOpportunitySignalInboxRows({
  channels,
  opportunities,
  organizationScope = defaultScope,
  signals,
  userChannelPreferences = {},
}: BuildOpportunityRadarRowsInput): OpportunitySignalInboxRow[] {
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));
  const groupedSignalIds = new Set(opportunities.flatMap((opportunity) => opportunity.signalIds));

  return signals
    .filter((signal) => signal.status === 'new')
    .filter((signal) => !groupedSignalIds.has(signal.id))
    .filter((signal) =>
      signal.channelIds.some((channelId) => channelMatchesScope(channelId, organizationScope, userChannelPreferences)),
    )
    .map((signal) => ({
      id: signal.id,
      title: signal.title,
      summary: signal.summary,
      signalType: signal.signalType,
      status: signal.status,
      recommendedAction: signal.recommendedAction,
      channelIds: signal.channelIds,
      channelNames: signal.channelIds.map((channelId) => channelById.get(channelId)?.name ?? channelId),
      confidence: signal.confidence,
      heat: signal.heat,
      evidenceCount: signal.evidenceRefs.length,
      ontologyRefCount: signal.ontologyRefs.length,
      sourceLabel: signal.sourceRef.label ?? signal.sourceRef.id,
      createdAt: signal.createdAt,
    }))
    .sort((left, right) => right.heat - left.heat || right.confidence - left.confidence);
}

export function createIdeaFromOpportunity(
  opportunity: Opportunity,
  { existingIdeas }: CreateIdeaFromOpportunityOptions,
): IdeaRecord {
  const baseId = `idea-from-${compactId(opportunity.id)}`;
  const id = existingIdeas.some((idea) => idea.id === baseId) ? `${baseId}-${existingIdeas.length + 1}` : baseId;

  return {
    id,
    title: opportunity.title,
    status: 'Enriched Idea',
    ownerName: opportunity.ownerRole,
    summary: opportunity.summary,
    sourceChannelId: opportunity.channelIds[0] ?? '',
    relatedTopicIds: opportunity.ontologyRefs.filter((ref) => ref.startsWith('topic-')),
    evidence: opportunity.evidenceRefs.map((ref, index) => ({
      id: ref,
      label: `机会证据 ${index + 1}`,
      strength: opportunity.evidenceStrength,
    })),
    assumptions: [
      {
        id: `asm-${id}-value`,
        label: '该机会可以通过轻量调研形成可立项方案。',
        status: 'unverified',
      },
    ],
    successMetrics: ['机会验证通过率', '进入立项转化率'],
    risks: opportunity.riskLevel === 'L2' ? ['存在跨频道或高风险依赖，需要管理员确认。'] : [],
    knowledgeLinks: opportunity.ontologyRefs,
    productType: 'AI Agent/自动化型',
  };
}

export function transitionOpportunityForRadar(
  opportunity: Opportunity,
  { action, now = new Date(0).toISOString(), ownerRole, relatedIdeaId }: TransitionOpportunityForRadarInput,
): Opportunity {
  if (action === 'assign_owner') {
    return {
      ...opportunity,
      ownerRole: ownerRole ?? opportunity.ownerRole ?? '频道管理员',
      status: opportunity.status === 'emerging' ? 'triaged' : opportunity.status,
      updatedAt: now,
    };
  }

  if (action === 'request_ai_research') {
    return {
      ...opportunity,
      status: 'validating',
      updatedAt: now,
    };
  }

  if (action === 'create_idea') {
    return {
      ...opportunity,
      relatedIdeaIds: unique([...opportunity.relatedIdeaIds, ...(relatedIdeaId ? [relatedIdeaId] : [])]),
      status: 'triaged',
      updatedAt: now,
    };
  }

  if (action === 'dismiss') {
    return {
      ...opportunity,
      status: 'dismissed',
      updatedAt: now,
    };
  }

  return {
    ...opportunity,
    status: 'archived',
    updatedAt: now,
  };
}

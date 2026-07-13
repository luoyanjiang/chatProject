import type { CognitiveOsSnapshot } from './mockApi';
import type { AuditEvent } from './types';
import type {
  WorkflowGenerationCandidate,
  WorkflowGenerationRiskSummary,
  WorkflowGenerationValidationIssue,
} from './workflowGeneration';

export type SignalHubSearchResultKind =
  | 'approval'
  | 'agent_output'
  | 'agent_recommendation'
  | 'channel'
  | 'context_signal'
  | 'context_snapshot'
  | 'context_topic'
  | 'document'
  | 'file'
  | 'list'
  | 'message'
  | 'opportunity'
  | 'thread'
  | 'workflow_generation';

export interface SignalHubSearchRecord {
  id: string;
  kind: SignalHubSearchResultKind;
  title: string;
  summary: string;
  sourceRef: string;
  accessScope?: 'external_collaboration' | 'internal';
  channelId?: string;
  channelName?: string;
  permissionNotice?: string;
  permissionScope?: string[];
  sourceRefs?: string[];
  updatedAt?: string;
  searchableText: string;
  score?: number;
}

type SignalHubSearchWorkflowGenerationCandidate = WorkflowGenerationCandidate & {
  riskSummary?: WorkflowGenerationRiskSummary;
  validationIssues?: WorkflowGenerationValidationIssue[];
};

export interface SignalHubSearchAnswerCitation
  extends Pick<SignalHubSearchRecord, 'sourceRef' | 'title' | 'kind' | 'channelName' | 'permissionScope'> {
  matchReasons: string[];
  rank: number;
  score?: number;
  sourceRefs: string[];
  summary: string;
}

export type SignalHubSearchAnswerConfidence = 'high' | 'medium' | 'low';

export interface SignalHubSearchAnswerGrounding {
  confidence: SignalHubSearchAnswerConfidence;
  confidenceLabel: string;
  evidenceCount: number;
  permissionBoundary: string;
  rankingReasons: string[];
  selectionPolicy: string;
  unresolvedGaps: string[];
}

export interface SignalHubSearchAnswerSourceCoverage {
  byKind: Array<{
    count: number;
    kind: SignalHubSearchResultKind;
  }>;
  channelNames: string[];
  permissionScope: string[];
  sourceRefs: string[];
  total: number;
}

export interface SignalHubSearchAnswerCitationQuality {
  citationsWithMatchReasons: number;
  citationsWithPermissionScope: number;
  omittedCandidateCount: number;
  selectedCount: number;
}

export interface SignalHubSearchAnswerTrace {
  candidateCount: number;
  citationQuality: SignalHubSearchAnswerCitationQuality;
  filteredCandidateCount: number;
  filteredPermissionScope: string[];
  missingSourceReasons: string[];
  omittedCandidateSourceRefs: string[];
  omittedVisibleCandidateCount: number;
  permissionTraceAvailable: boolean;
  permissionScopeSummary: string;
  query: string;
  selectedCitationSourceRefs: string[];
  selectionPolicy: string;
  visibleCandidateCount: number;
  visiblePermissionScope: string[];
}

export interface SignalHubSearchAnswer {
  citations: SignalHubSearchAnswerCitation[];
  grounding: SignalHubSearchAnswerGrounding;
  permissionTrace?: SignalHubSearchPermissionTrace;
  sourceCoverage: SignalHubSearchAnswerSourceCoverage;
  summary: string;
  trace: SignalHubSearchAnswerTrace;
}

export interface SignalHubSearchOptions {
  selectedChannelId?: string;
  visibleChannelIds: string[];
}

export interface SignalHubSearchFilteredCandidateTrace {
  channelId?: string;
  channelName?: string;
  kind: SignalHubSearchResultKind;
  requiredPermission: 'channel.read';
  requiredPermissionScope: string[];
}

export interface SignalHubSearchPermissionTrace {
  filteredCandidateCount: number;
  filteredCandidates: SignalHubSearchFilteredCandidateTrace[];
  filteredPermissionScope: string[];
  query: string;
  visibleCandidateCount: number;
  visiblePermissionScope: string[];
}

const normalizeSearchText = (value: string) => value.trim().toLocaleLowerCase();

const splitSearchTerms = (query: string) =>
  normalizeSearchText(query)
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

const compactText = (...values: Array<string | undefined>) =>
  values
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .join(' · ');

const uniqueStrings = (values: Array<string | undefined>) =>
  Array.from(new Set(values.filter((value): value is string => Boolean(value?.trim()))));

const displaySearchTerms = (query: string) =>
  query
    .trim()
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

const matchedDisplayTerms = (query: string, value: string | undefined) => {
  const normalizedValue = normalizeSearchText(value ?? '');

  return displaySearchTerms(query).filter((term) => normalizedValue.includes(normalizeSearchText(term)));
};

const matchReason = (label: string, query: string, value: string | undefined) => {
  const terms = uniqueStrings(matchedDisplayTerms(query, value));

  return terms.length > 0 ? `${label}匹配 ${terms.join(' / ')}` : undefined;
};

const summarize = (value: string, maxLength = 120) => {
  const normalized = value.replace(/\s+/g, ' ').trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength)}...`;
};

const valuesToText = (values: Record<string, unknown>) =>
  Object.values(values)
    .map((value) => {
      if (value === null || value === undefined) {
        return '';
      }

      return String(value);
    })
    .filter(Boolean)
    .join(' ');

const describeSourceRef = (sourceRef: string) => {
  if (sourceRef === 'template:idea_validation') {
    return 'Idea 验证 可行性验证';
  }

  if (sourceRef === 'template:opportunity_discovery') {
    return '机会发现 机会识别';
  }

  return sourceRef;
};

const parseCanvasFileMetadata = (value: string) => {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;

    return {
      alt: typeof parsed.alt === 'string' ? parsed.alt : undefined,
      name: typeof parsed.name === 'string' ? parsed.name : undefined,
      size: typeof parsed.size === 'number' ? `${parsed.size} bytes` : undefined,
      type: typeof parsed.type === 'string' ? parsed.type : undefined,
    };
  } catch {
    return {};
  }
};

const channelListKindLabel: Record<string, string> = {
  custom: '自定义表',
  decision_tracker: '决策记录',
  experiment_tracker: '验证实验 任务跟踪',
  risk_tracker: '风险追踪',
  signal_tracker: '机会信号追踪',
};

const formatSignalSourceRef = (sourceRef: { id: string; label?: string; parentId?: string; type: string }) =>
  compactText(sourceRef.label, sourceRef.parentId ? `${sourceRef.type}:${sourceRef.parentId}:${sourceRef.id}` : `${sourceRef.type}:${sourceRef.id}`);

const isChannelVisible = (channelId: string | undefined, visibleChannelIds: Set<string>) =>
  !channelId || visibleChannelIds.has(channelId);

const hasAnyVisibleChannel = (channelIds: string[], visibleChannelIds: Set<string>) =>
  channelIds.some((channelId) => visibleChannelIds.has(channelId));

const visibleChannelFrom = (channelIds: string[], visibleChannelIds: Set<string>) =>
  channelIds.find((channelId) => visibleChannelIds.has(channelId));

const threadRefsFrom = (sourceRefs: string[] = []) => sourceRefs.filter((sourceRef) => sourceRef.startsWith('thread:'));

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const metadataString = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const metadataStringArray = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return isStringArray(value) ? value : [];
};

const refsWithMetadata = (sourceRefs: string[], metadata: Record<string, unknown> | undefined) => [
  ...sourceRefs,
  ...metadataStringArray(metadata, 'permissionScope'),
  ...metadataStringArray(metadata, 'opportunityRefs'),
  ...metadataStringArray(metadata, 'workflowRefs'),
];

const channelRefsFrom = (sourceRefs: string[] = []) =>
  sourceRefs
    .filter((sourceRef) => sourceRef.startsWith('channel:'))
    .map((sourceRef) => sourceRef.slice('channel:'.length));

const recordChannelIdsFrom = ({
  channelId,
  metadata,
  sourceRefs,
}: {
  channelId?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
}) => Array.from(new Set([channelId, ...channelRefsFrom(refsWithMetadata(sourceRefs, metadata))].filter(Boolean) as string[]));

const isContextRecordVisible = ({
  channelId,
  metadata,
  sourceRefs,
  visibleChannelIds,
}: {
  channelId?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
  visibleChannelIds: Set<string>;
}) => {
  const channelIds = recordChannelIdsFrom({ channelId, metadata, sourceRefs });
  return channelIds.length === 0 || hasAnyVisibleChannel(channelIds, visibleChannelIds);
};

const permissionScopeFromContextRecord = ({
  channelId,
  metadata,
  sourceRefs,
}: {
  channelId?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
}) => {
  const explicitScope = metadataStringArray(metadata, 'permissionScope');
  if (explicitScope.length > 0) {
    return explicitScope;
  }

  const channelIds = recordChannelIdsFrom({ channelId, metadata, sourceRefs });
  return channelIds.map((id) => `channel:${id}`);
};

const contextTopicIdFromMetadata = (metadata: Record<string, unknown> | undefined, fallback: string) =>
  metadataString(metadata, 'topicId') ??
  metadataString(metadata, 'topicRef')?.replace(/^topic:/, '') ??
  fallback.trim().toLocaleLowerCase().replace(/\s+/g, '-');

const contextTopicNameFrom = (metadata: Record<string, unknown> | undefined, fallback: string) =>
  metadataString(metadata, 'topicName') ?? metadataString(metadata, 'topic') ?? fallback;

const contextSourceLabelFrom = (metadata: Record<string, unknown> | undefined, sourceRefs: string[]) =>
  metadataString(metadata, 'sourceSystem') ??
  metadataString(metadata, 'source') ??
  sourceRefs.find((sourceRef) => !sourceRef.startsWith('channel:'))?.split(':')[0] ??
  'Context Fabric';

const isWorkflowGenerationSearchCandidate = (
  value: unknown,
): value is SignalHubSearchWorkflowGenerationCandidate => {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.modelRunId === 'string' &&
    typeof value.prompt === 'string' &&
    typeof value.title === 'string' &&
    typeof value.trigger === 'string' &&
    isStringArray(value.sourceRefs) &&
    isStringArray(value.steps)
  );
};

const channelIdFromSourceRefs = (sourceRefs: string[] = []) =>
  sourceRefs.find((sourceRef) => sourceRef.startsWith('channel:'))?.slice('channel:'.length);

const workflowGenerationSourceRefFrom = (candidate: SignalHubSearchWorkflowGenerationCandidate) =>
  candidate.sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-generation:')) ??
  `workflow-generation:${candidate.modelRunId}`;

const addThreadRelatedLabel = (labelsByThreadRef: Map<string, Set<string>>, threadRef: string, label: string) => {
  const trimmedLabel = label.trim();

  if (!trimmedLabel) {
    return;
  }

  const labels = labelsByThreadRef.get(threadRef) ?? new Set<string>();
  labels.add(trimmedLabel);
  labelsByThreadRef.set(threadRef, labels);
};

const buildThreadRelatedArtifactLabels = (
  snapshot: CognitiveOsSnapshot,
  canvasById: Map<string, CognitiveOsSnapshot['channelCanvases'][number]>,
  listById: Map<string, CognitiveOsSnapshot['channelLists'][number]>,
) => {
  const labelsByThreadRef = new Map<string, Set<string>>();

  for (const block of snapshot.channelCanvasBlocks) {
    for (const threadRef of threadRefsFrom(block.sourceRefs)) {
      const canvas = canvasById.get(block.canvasId);
      addThreadRelatedLabel(labelsByThreadRef, threadRef, `文档：${canvas?.title ?? block.title}`);
    }
  }

  for (const item of snapshot.channelListItems) {
    for (const threadRef of threadRefsFrom(item.sourceRefs)) {
      const list = listById.get(item.listId);
      addThreadRelatedLabel(labelsByThreadRef, threadRef, `List：${list?.title ?? item.title}`);
    }
  }

  for (const signal of snapshot.signals) {
    const threadRef =
      signal.sourceRef.type === 'channel_thread'
        ? `thread:${signal.sourceRef.id}`
        : signal.evidenceRefs.find((sourceRef) => sourceRef.startsWith('thread:'));
    if (!threadRef) {
      continue;
    }

    addThreadRelatedLabel(labelsByThreadRef, threadRef, `机会信号：${signal.title}`);
  }

  return labelsByThreadRef;
};

const withSearchableText = (
  record: Omit<SignalHubSearchRecord, 'searchableText'> & {
    searchableText?: string;
  },
): SignalHubSearchRecord => ({
  ...record,
  searchableText: normalizeSearchText(
    compactText(record.searchableText, record.title, record.summary, record.channelName, record.sourceRef),
  ),
});

const citationSourceRefsFrom = (record: SignalHubSearchRecord) =>
  uniqueStrings([
    record.sourceRef,
    ...(record.sourceRefs ?? []),
    record.channelId ? `channel:${record.channelId}` : undefined,
  ]);

const citationPermissionScopeFrom = (record: SignalHubSearchRecord) =>
  uniqueStrings([
    ...(record.permissionScope ?? []),
    record.channelId ? `channel:${record.channelId}` : undefined,
  ]);

const channelIdsFromSearchRecord = (record: SignalHubSearchRecord) =>
  uniqueStrings([
    record.channelId,
    ...channelRefsFrom(record.permissionScope ?? []),
    ...channelRefsFrom(record.sourceRefs ?? []),
    ...channelRefsFrom([record.sourceRef]),
  ]);

const isSearchRecordVisibleForChannelScope = (
  record: SignalHubSearchRecord,
  visibleChannelIds: Set<string>,
) => {
  const channelIds = channelIdsFromSearchRecord(record);

  return channelIds.length === 0 || hasAnyVisibleChannel(channelIds, visibleChannelIds);
};

const requiredPermissionScopeFromSearchRecord = (record: SignalHubSearchRecord) => {
  const channelIds = channelIdsFromSearchRecord(record);

  return channelIds.length > 0 ? channelIds.map((channelId) => `channel:${channelId}`) : citationPermissionScopeFrom(record);
};

const buildAnswerCitationMatchReasons = (record: SignalHubSearchRecord, query: string) => {
  const permissionScope = citationPermissionScopeFrom(record);

  return uniqueStrings([
    matchReason('标题', query, record.title),
    matchReason('摘要', query, record.summary),
    matchReason('频道', query, record.channelName),
    matchReason('来源', query, record.sourceRef),
    record.score !== undefined ? `排序分 ${record.score}` : undefined,
    ...permissionScope.map((scope) => `权限范围 ${scope}`),
  ]);
};

const buildAnswerCitation = (
  record: SignalHubSearchRecord,
  query: string,
  index: number,
): SignalHubSearchAnswerCitation => ({
  channelName: record.channelName,
  kind: record.kind,
  matchReasons: buildAnswerCitationMatchReasons(record, query),
  permissionScope: citationPermissionScopeFrom(record),
  rank: index + 1,
  score: record.score,
  sourceRef: record.sourceRef,
  sourceRefs: citationSourceRefsFrom(record),
  summary: summarize(record.summary, 180),
  title: record.title,
});

const buildAnswerSourceCoverage = (
  citations: SignalHubSearchAnswerCitation[],
): SignalHubSearchAnswerSourceCoverage => {
  const countsByKind = citations.reduce((counts, citation) => {
    counts.set(citation.kind, (counts.get(citation.kind) ?? 0) + 1);
    return counts;
  }, new Map<SignalHubSearchResultKind, number>());

  return {
    byKind: [...countsByKind.entries()]
      .map(([kind, count]) => ({ count, kind }))
      .sort((left, right) => right.count - left.count || left.kind.localeCompare(right.kind)),
    channelNames: uniqueStrings(citations.map((citation) => citation.channelName)),
    permissionScope: uniqueStrings(citations.flatMap((citation) => citation.permissionScope ?? [])),
    sourceRefs: uniqueStrings(citations.flatMap((citation) => citation.sourceRefs)),
    total: citations.length,
  };
};

const confidenceLabelByConfidence: Record<SignalHubSearchAnswerConfidence, string> = {
  high: '高',
  low: '低',
  medium: '中',
};

const confidenceFromCoverage = (
  citations: SignalHubSearchAnswerCitation[],
  sourceCoverage: SignalHubSearchAnswerSourceCoverage,
): SignalHubSearchAnswerConfidence => {
  if (citations.length >= 4 && sourceCoverage.byKind.length >= 3) {
    return 'high';
  }

  if (citations.length >= 2 && sourceCoverage.byKind.length >= 2) {
    return 'medium';
  }

  return 'low';
};

const buildAnswerRankingReasons = (
  query: string,
  citations: SignalHubSearchAnswerCitation[],
  sourceCoverage: SignalHubSearchAnswerSourceCoverage,
) => {
  const queryTermSummary = displaySearchTerms(query).join(' / ');

  return uniqueStrings([
    citations.some((citation) => citation.matchReasons.some((reason) => reason.startsWith('标题匹配')))
      ? `标题匹配 ${queryTermSummary}`
      : undefined,
    citations.some((citation) => citation.matchReasons.some((reason) => reason.startsWith('摘要匹配')))
      ? `摘要匹配 ${queryTermSummary}`
      : undefined,
    sourceCoverage.byKind.length >= 2 ? '多类型证据交叉验证' : undefined,
    citations.some((citation) => citation.score !== undefined) ? '搜索分数优先，同分按更新时间排序' : undefined,
  ]);
};

const buildAnswerUnresolvedGaps = (sourceCoverage: SignalHubSearchAnswerSourceCoverage) => {
  if (sourceCoverage.total === 0) {
    return ['没有可见证据'];
  }

  return uniqueStrings([
    sourceCoverage.byKind.length < 2 ? '来源类型不足，建议补充其他产物' : undefined,
    sourceCoverage.channelNames.length === 1 ? `频道覆盖集中在 ${sourceCoverage.channelNames[0]}` : undefined,
  ]);
};

const buildAnswerGrounding = ({
  citations,
  query,
  sourceCoverage,
}: {
  citations: SignalHubSearchAnswerCitation[];
  query: string;
  sourceCoverage: SignalHubSearchAnswerSourceCoverage;
}): SignalHubSearchAnswerGrounding => {
  const confidence = confidenceFromCoverage(citations, sourceCoverage);

  return {
    confidence,
    confidenceLabel: confidenceLabelByConfidence[confidence],
    evidenceCount: citations.length,
    permissionBoundary: '仅基于当前用户可见频道与工具记录生成，不引用不可见频道内容。',
    rankingReasons: buildAnswerRankingReasons(query, citations, sourceCoverage),
    selectionPolicy: '按搜索分数和更新时间选择前 5 条可见结果。',
    unresolvedGaps: buildAnswerUnresolvedGaps(sourceCoverage),
  };
};

const buildAnswerTrace = ({
  citations,
  grounding,
  permissionTrace,
  query,
  results,
  sourceCoverage,
}: {
  citations: SignalHubSearchAnswerCitation[];
  grounding: SignalHubSearchAnswerGrounding;
  permissionTrace?: SignalHubSearchPermissionTrace;
  query: string;
  results: SignalHubSearchRecord[];
  sourceCoverage: SignalHubSearchAnswerSourceCoverage;
}): SignalHubSearchAnswerTrace => {
  const omittedVisibleCandidateCount = Math.max((permissionTrace?.visibleCandidateCount ?? results.length) - citations.length, 0);
  const missingPermissionScopeCount = citations.filter((citation) => (citation.permissionScope ?? []).length === 0).length;
  const missingSupplementalSourceRefsCount = citations.filter((citation) => citation.sourceRefs.length <= 1).length;

  return {
    candidateCount: results.length,
    citationQuality: {
      citationsWithMatchReasons: citations.filter((citation) => citation.matchReasons.length > 0).length,
      citationsWithPermissionScope: citations.filter((citation) => (citation.permissionScope ?? []).length > 0).length,
      omittedCandidateCount: Math.max(results.length - citations.length, 0),
      selectedCount: citations.length,
    },
    filteredCandidateCount: permissionTrace?.filteredCandidateCount ?? 0,
    filteredPermissionScope: permissionTrace?.filteredPermissionScope ?? [],
    missingSourceReasons: uniqueStrings([
      missingPermissionScopeCount > 0 ? `${missingPermissionScopeCount} 条引用缺少权限范围` : undefined,
      missingSupplementalSourceRefsCount > 0
        ? `${missingSupplementalSourceRefsCount} 条引用缺少补充 sourceRefs`
        : undefined,
      omittedVisibleCandidateCount > 0 ? `${omittedVisibleCandidateCount} 条可见候选未进入前 5 引用` : undefined,
      permissionTrace && permissionTrace.filteredCandidateCount > 0
        ? `${permissionTrace.filteredCandidateCount} 条候选因权限不可见`
        : undefined,
    ]),
    omittedCandidateSourceRefs: uniqueStrings(results.slice(citations.length).map((result) => result.sourceRef)),
    omittedVisibleCandidateCount,
    permissionTraceAvailable: Boolean(permissionTrace),
    permissionScopeSummary:
      sourceCoverage.permissionScope.length > 0 ? sourceCoverage.permissionScope.join(' / ') : '未声明权限范围',
    query,
    selectedCitationSourceRefs: citations.map((citation) => citation.sourceRef),
    selectionPolicy: grounding.selectionPolicy,
    visibleCandidateCount: permissionTrace?.visibleCandidateCount ?? results.length,
    visiblePermissionScope: sourceCoverage.permissionScope,
  };
};

export function buildSignalHubSearchIndex(
  snapshot: CognitiveOsSnapshot,
  options: SignalHubSearchOptions,
): SignalHubSearchRecord[] {
  const visibleChannelIds = new Set(options.visibleChannelIds);
  const channelById = new Map(snapshot.channels.map((channel) => [channel.id, channel]));
  const channelNameById = new Map(snapshot.channels.map((channel) => [channel.id, channel.name]));
  const canvasById = new Map(snapshot.channelCanvases.map((canvas) => [canvas.id, canvas]));
  const canvasBlockById = new Map(snapshot.channelCanvasBlocks.map((block) => [block.id, block]));
  const listById = new Map(snapshot.channelLists.map((list) => [list.id, list]));
  const listItemById = new Map(snapshot.channelListItems.map((item) => [item.id, item]));
  const memberById = new Map(snapshot.channelMembers.map((member) => [member.id, member]));
  const messageById = new Map(snapshot.channelMessages.map((message) => [message.id, message]));
  const huddleNoteById = new Map((snapshot.channelHuddleNotes ?? []).map((note) => [note.id, note]));
  const signalById = new Map(snapshot.signals.map((signal) => [signal.id, signal]));
  const opportunityById = new Map(snapshot.opportunities.map((opportunity) => [opportunity.id, opportunity]));
  const threadRelatedArtifactLabels = buildThreadRelatedArtifactLabels(snapshot, canvasById, listById);
  const records: SignalHubSearchRecord[] = [];
  const selectedChannel = options.selectedChannelId ? channelById.get(options.selectedChannelId) : undefined;
  const isExternalCollaborationContext = selectedChannel?.visibility === 'external';
  const channelSearchMetadata = (channelId: string | undefined) => {
    const channel = channelId ? channelById.get(channelId) : undefined;

    return {
      accessScope: channel?.visibility === 'external' ? ('external_collaboration' as const) : ('internal' as const),
      permissionNotice:
        channel?.visibility === 'external'
          ? '外部协作范围：已按可见频道过滤，不引用内部私有频道内容'
          : undefined,
    };
  };
  const auditChannelIds = (event: CognitiveOsSnapshot['auditEvents'][number]) => {
    const scopedChannelIds = recordChannelIdsFrom({
      channelId: event.channelId,
      metadata: {
        permissionScope: event.permissionScope ?? [],
      },
      sourceRefs: event.sourceRefs ?? [],
    });
    const withScopedChannelIds = (channelIds: Array<string | undefined>) =>
      Array.from(
        new Set([...scopedChannelIds, ...channelIds].filter((channelId): channelId is string => Boolean(channelId))),
      );

    if (event.targetType === 'Channel' && channelById.has(event.targetId)) {
      return withScopedChannelIds([event.targetId]);
    }

    if (event.targetType === 'ChannelMessage') {
      return withScopedChannelIds([messageById.get(event.targetId)?.channelId]);
    }

    if (event.targetType === 'ChannelMember') {
      return withScopedChannelIds([memberById.get(event.targetId)?.channelId]);
    }

    if (event.targetType === 'ChannelCanvasBlock') {
      return withScopedChannelIds([canvasBlockById.get(event.targetId)?.channelId]);
    }

    if (event.targetType === 'ChannelListItem') {
      return withScopedChannelIds([listItemById.get(event.targetId)?.channelId]);
    }

    if (event.targetType === 'ChannelHuddleNote') {
      return withScopedChannelIds([huddleNoteById.get(event.targetId)?.channelId]);
    }

    if (event.targetType === 'Signal') {
      return withScopedChannelIds(signalById.get(event.targetId)?.channelIds ?? []);
    }

    if (event.targetType === 'Opportunity') {
      return withScopedChannelIds(opportunityById.get(event.targetId)?.channelIds ?? []);
    }

    return scopedChannelIds;
  };

  for (const channel of snapshot.channels) {
    if (!isChannelVisible(channel.id, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: channel.id,
        channelName: channel.name,
        id: channel.id,
        kind: 'channel',
        sourceRef: `channel:${channel.id}`,
        summary: channel.summary,
        title: channel.name,
        updatedAt: channel.status,
        ...channelSearchMetadata(channel.id),
      }),
    );
  }

  for (const message of snapshot.channelMessages) {
    if (!isChannelVisible(message.channelId, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: message.channelId,
        channelName: channelNameById.get(message.channelId),
        id: message.id,
        kind: 'message',
        sourceRef: `message:${message.id}`,
        summary: message.content,
        title: compactText(message.authorName, summarize(message.content, 48)),
        updatedAt: message.createdAt,
        ...channelSearchMetadata(message.channelId),
      }),
    );

    for (const attachment of message.attachments ?? []) {
      records.push(
        withSearchableText({
          channelId: message.channelId,
          channelName: channelNameById.get(message.channelId),
          id: attachment.id,
          kind: 'file',
          sourceRef: `file:${attachment.id}`,
          summary: compactText(
            attachment.kind === 'image' ? '图片' : '附件',
            attachment.name,
            attachment.mimeType,
            `${attachment.size} bytes`,
            `上传者：${attachment.uploaderName}`,
            message.content,
            ...attachment.sourceRefs,
          ),
          title: attachment.name,
          updatedAt: attachment.createdAt,
          ...channelSearchMetadata(message.channelId),
        }),
      );
    }
  }

  // Phase 8 消息全文索引：私信也进搜索（跨会话可搜到 DM 内容）。DM 归属于打开会话时
  // 的频道上下文（record.channelId），沿用同一频道可见性过滤，不越权。
  for (const directMessage of snapshot.directMessages ?? []) {
    if (!isChannelVisible(directMessage.channelId, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: directMessage.channelId,
        channelName: channelNameById.get(directMessage.channelId),
        id: directMessage.id,
        kind: 'message',
        searchableText: compactText('私信', directMessage.conversationId, directMessage.authorRole),
        sourceRef: `direct-message:${directMessage.id}`,
        summary: directMessage.content,
        title: compactText('私信', directMessage.authorName, summarize(directMessage.content, 40)),
        updatedAt: directMessage.createdAt,
        ...channelSearchMetadata(directMessage.channelId),
      }),
    );
  }

  for (const thread of snapshot.channelThreads) {
    if (!isChannelVisible(thread.channelId, visibleChannelIds)) {
      continue;
    }

    const rootMessage = messageById.get(thread.rootMessageId);
    const relatedArtifactLabels = [...(threadRelatedArtifactLabels.get(`thread:${thread.id}`) ?? [])];
    records.push(
      withSearchableText({
        channelId: thread.channelId,
        channelName: channelNameById.get(thread.channelId),
        id: thread.id,
        kind: 'thread',
        sourceRef: `thread:${thread.id}`,
        summary: compactText(
          rootMessage?.content ?? thread.title ?? '频道线程',
          relatedArtifactLabels.length > 0 ? `相关沉淀：${relatedArtifactLabels.join(' / ')}` : undefined,
        ),
        title: thread.title ?? compactText('线程', rootMessage ? summarize(rootMessage.content, 40) : thread.id),
        updatedAt: thread.updatedAt,
        ...channelSearchMetadata(thread.channelId),
      }),
    );
  }

  for (const canvas of snapshot.channelCanvases) {
    if (!isChannelVisible(canvas.channelId, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: canvas.channelId,
        channelName: channelNameById.get(canvas.channelId),
        id: canvas.id,
        kind: 'document',
        sourceRef: `document:${canvas.id}`,
        summary: compactText(canvas.purpose, canvas.status, ...canvas.sourceRefs),
        title: canvas.title,
        updatedAt: canvas.updatedAt,
        ...channelSearchMetadata(canvas.channelId),
      }),
    );
  }

  for (const block of snapshot.channelCanvasBlocks) {
    if (!isChannelVisible(block.channelId, visibleChannelIds)) {
      continue;
    }

    const canvas = canvasById.get(block.canvasId);
    if (block.kind === 'image' || block.kind === 'attachment') {
      const metadata = parseCanvasFileMetadata(block.body);
      const fileName = metadata.name ?? block.title;
      records.push(
        withSearchableText({
          channelId: block.channelId,
          channelName: channelNameById.get(block.channelId),
          id: block.id,
          kind: 'file',
          sourceRef: `file:${block.id}`,
          summary: compactText(
            block.kind === 'image' ? '图片' : '附件',
            fileName,
            metadata.alt,
            metadata.type,
            metadata.size,
            ...block.sourceRefs,
          ),
          title: compactText(canvas?.title, fileName),
          updatedAt: block.updatedAt,
          ...channelSearchMetadata(block.channelId),
        }),
      );
      continue;
    }

    records.push(
      withSearchableText({
        channelId: block.channelId,
        channelName: channelNameById.get(block.channelId),
        id: block.id,
        kind: 'document',
        sourceRef: `document:${block.canvasId}/block:${block.id}`,
        summary: block.body,
        title: compactText(canvas?.title, block.title),
        updatedAt: block.updatedAt,
        ...channelSearchMetadata(block.channelId),
      }),
    );
  }

  for (const list of snapshot.channelLists) {
    if (!isChannelVisible(list.channelId, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: list.channelId,
        channelName: channelNameById.get(list.channelId),
        id: list.id,
        kind: 'list',
        sourceRef: `list:${list.id}`,
        summary: compactText(
          channelListKindLabel[list.kind],
          list.kind,
          ...list.fields.map((field) => field.label),
          ...list.sourceRefs.map(describeSourceRef),
        ),
        title: list.title,
        updatedAt: list.updatedAt,
        ...channelSearchMetadata(list.channelId),
      }),
    );
  }

  for (const item of snapshot.channelListItems) {
    if (!isChannelVisible(item.channelId, visibleChannelIds)) {
      continue;
    }

    const list = listById.get(item.listId);
    records.push(
      withSearchableText({
        channelId: item.channelId,
        channelName: channelNameById.get(item.channelId),
        id: item.id,
        kind: 'list',
        sourceRef: `list-item:${item.id}`,
        summary: compactText(valuesToText(item.fieldValues), item.status, ...item.sourceRefs),
        title: compactText(list?.title, item.title),
        updatedAt: item.updatedAt,
        ...channelSearchMetadata(item.channelId),
      }),
    );
  }

  for (const opportunity of snapshot.opportunities) {
    if (!hasAnyVisibleChannel(opportunity.channelIds, visibleChannelIds)) {
      continue;
    }

    const channelId = visibleChannelFrom(opportunity.channelIds, visibleChannelIds) ?? opportunity.channelIds[0];
    records.push(
      withSearchableText({
        channelId,
        channelName: channelNameById.get(channelId),
        id: opportunity.id,
        kind: 'opportunity',
        sourceRef: `opportunity:${opportunity.id}`,
        summary: compactText(
          opportunity.summary,
          `热度 ${opportunity.heatScore}`,
          ...opportunity.evidenceRefs,
          ...opportunity.sourceRefs.map(formatSignalSourceRef),
        ),
        title: opportunity.title,
        updatedAt: opportunity.updatedAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  const contextTopicsById = new Map<
    string,
    {
      channelIds: Set<string>;
      domainNames: Set<string>;
      latestUpdatedAt: string;
      opportunityRefs: Set<string>;
      permissionScope: Set<string>;
      recordCount: number;
      sourceRefs: Set<string>;
      sourceSystems: Set<string>;
      topicId: string;
      topicName: string;
      workflowRefs: Set<string>;
    }
  >();

  const addContextTopic = ({
    channelId,
    createdAt,
    metadata,
    sourceRefs,
    title,
  }: {
    channelId?: string;
    createdAt: string;
    metadata?: Record<string, unknown>;
    sourceRefs: string[];
    title: string;
  }) => {
    if (!isContextRecordVisible({ channelId, metadata, sourceRefs, visibleChannelIds })) {
      return;
    }

    const topicName = contextTopicNameFrom(metadata, title);
    const topicId = contextTopicIdFromMetadata(metadata, topicName);
    const permissionScope = permissionScopeFromContextRecord({ channelId, metadata, sourceRefs });
    const channelIds = recordChannelIdsFrom({ channelId, metadata, sourceRefs });
    const current =
      contextTopicsById.get(topicId) ?? {
        channelIds: new Set<string>(),
        domainNames: new Set<string>(),
        latestUpdatedAt: createdAt,
        opportunityRefs: new Set<string>(),
        permissionScope: new Set<string>(),
        recordCount: 0,
        sourceRefs: new Set<string>(),
        sourceSystems: new Set<string>(),
        topicId,
        topicName,
        workflowRefs: new Set<string>(),
      };

    current.recordCount += 1;
    current.latestUpdatedAt =
      createdAt.localeCompare(current.latestUpdatedAt) > 0 ? createdAt : current.latestUpdatedAt;
    channelIds.forEach((id) => current.channelIds.add(id));
    permissionScope.forEach((scope) => current.permissionScope.add(scope));
    sourceRefs.forEach((sourceRef) => current.sourceRefs.add(sourceRef));
    metadataStringArray(metadata, 'opportunityRefs').forEach((sourceRef) => current.opportunityRefs.add(sourceRef));
    metadataStringArray(metadata, 'workflowRefs').forEach((sourceRef) => current.workflowRefs.add(sourceRef));
    const domainName = metadataString(metadata, 'domainName');
    if (domainName) {
      current.domainNames.add(domainName);
    }
    current.sourceSystems.add(contextSourceLabelFrom(metadata, sourceRefs));
    contextTopicsById.set(topicId, current);
  };

  for (const signal of snapshot.contextSignals) {
    if (!isContextRecordVisible({
      channelId: signal.channelId,
      metadata: signal.metadata,
      sourceRefs: signal.sourceRefs,
      visibleChannelIds,
    })) {
      continue;
    }

    addContextTopic({
      channelId: signal.channelId,
      createdAt: signal.createdAt,
      metadata: signal.metadata,
      sourceRefs: signal.sourceRefs,
      title: signal.title,
    });

    const channelIds = recordChannelIdsFrom({
      channelId: signal.channelId,
      metadata: signal.metadata,
      sourceRefs: signal.sourceRefs,
    });
    const channelId = visibleChannelFrom(channelIds, visibleChannelIds) ?? signal.channelId;
    const sourceSystem = contextSourceLabelFrom(signal.metadata, signal.sourceRefs);

    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: signal.id,
        kind: 'context_signal',
        permissionScope: permissionScopeFromContextRecord({
          channelId: signal.channelId,
          metadata: signal.metadata,
          sourceRefs: signal.sourceRefs,
        }),
        searchableText: valuesToText(signal.metadata ?? {}),
        sourceRef: `context-signal:${signal.id}`,
        sourceRefs: signal.sourceRefs,
        summary: compactText(
          signal.summary,
          `严重度 ${signal.severity}`,
          sourceSystem,
          metadataString(signal.metadata, 'sourceRecordId'),
          metadataString(signal.metadata, 'sourceUrl'),
          ...metadataStringArray(signal.metadata, 'opportunityRefs'),
          ...metadataStringArray(signal.metadata, 'workflowRefs'),
          ...signal.sourceRefs,
        ),
        title: signal.title,
        updatedAt: signal.createdAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  for (const snapshotRecord of snapshot.contextSnapshots) {
    if (!isContextRecordVisible({
      channelId: snapshotRecord.channelId,
      metadata: snapshotRecord.metadata,
      sourceRefs: snapshotRecord.sourceRefs,
      visibleChannelIds,
    })) {
      continue;
    }

    addContextTopic({
      channelId: snapshotRecord.channelId,
      createdAt: snapshotRecord.createdAt,
      metadata: snapshotRecord.metadata,
      sourceRefs: snapshotRecord.sourceRefs,
      title: snapshotRecord.title,
    });

    const channelIds = recordChannelIdsFrom({
      channelId: snapshotRecord.channelId,
      metadata: snapshotRecord.metadata,
      sourceRefs: snapshotRecord.sourceRefs,
    });
    const channelId = visibleChannelFrom(channelIds, visibleChannelIds) ?? snapshotRecord.channelId;
    const sourceSystem = contextSourceLabelFrom(snapshotRecord.metadata, snapshotRecord.sourceRefs);

    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: snapshotRecord.id,
        kind: 'context_snapshot',
        permissionScope: permissionScopeFromContextRecord({
          channelId: snapshotRecord.channelId,
          metadata: snapshotRecord.metadata,
          sourceRefs: snapshotRecord.sourceRefs,
        }),
        searchableText: valuesToText(snapshotRecord.metadata ?? {}),
        sourceRef: `context-snapshot:${snapshotRecord.id}`,
        sourceRefs: snapshotRecord.sourceRefs,
        summary: compactText(
          snapshotRecord.summary,
          sourceSystem,
          ...snapshotRecord.contextRefs,
          ...metadataStringArray(snapshotRecord.metadata, 'opportunityRefs'),
          ...metadataStringArray(snapshotRecord.metadata, 'workflowRefs'),
          ...snapshotRecord.sourceRefs,
        ),
        title: snapshotRecord.title,
        updatedAt: snapshotRecord.createdAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  for (const topic of contextTopicsById.values()) {
    const channelIds = [...topic.channelIds];
    const channelId = visibleChannelFrom(channelIds, visibleChannelIds) ?? channelIds[0];

    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: `context-topic-${topic.topicId}`,
        kind: 'context_topic',
        permissionScope: [...topic.permissionScope],
        searchableText: compactText(
          [...topic.domainNames].join(' '),
          [...topic.sourceSystems].join(' '),
          [...topic.opportunityRefs].join(' '),
          [...topic.workflowRefs].join(' '),
          [...topic.sourceRefs].join(' '),
        ),
        sourceRef: `topic:${topic.topicId}`,
        sourceRefs: [...topic.sourceRefs],
        summary: compactText(
          `${topic.recordCount} 条上下文投影`,
          [...topic.sourceSystems].length > 0 ? `来源 ${[...topic.sourceSystems].join(' / ')}` : undefined,
          [...topic.domainNames].length > 0 ? `领域 ${[...topic.domainNames].join(' / ')}` : undefined,
          ...[...topic.opportunityRefs],
          ...[...topic.workflowRefs],
        ),
        title: topic.topicName,
        updatedAt: topic.latestUpdatedAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  for (const run of snapshot.agentRuntimeRuns) {
    if (!isChannelVisible(run.channelId, visibleChannelIds)) {
      continue;
    }

    records.push(
      withSearchableText({
        channelId: run.channelId,
        channelName: channelNameById.get(run.channelId ?? ''),
        id: run.id,
        kind: 'agent_output',
        permissionScope: run.channelId ? [`channel:${run.channelId}`] : undefined,
        sourceRef: `agent-run:${run.id}`,
        sourceRefs: run.outputRefs,
        summary: compactText(run.outputSummary, run.status, ...run.outputRefs),
        title: compactText(run.actor, run.taskKind),
        updatedAt: run.completedAt ?? run.startedAt,
        ...channelSearchMetadata(run.channelId),
      }),
    );
  }

  for (const recommendation of snapshot.agentRecommendationProposals) {
    const channelIds = Array.from(
      new Set([
        ...recommendation.targetScope.channelIds,
        ...channelRefsFrom(recommendation.sourceRefs),
      ]),
    );
    if (channelIds.length > 0 && !hasAnyVisibleChannel(channelIds, visibleChannelIds)) {
      continue;
    }

    if (channelIds.length === 0 && isExternalCollaborationContext) {
      continue;
    }

    const channelId = visibleChannelFrom(channelIds, visibleChannelIds) ?? channelIds[0];
    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: recommendation.id,
        kind: 'agent_recommendation',
        permissionScope: channelIds.map((id) => `channel:${id}`),
        sourceRef: `agent-recommendation:${recommendation.id}`,
        sourceRefs: recommendation.sourceRefs,
        summary: compactText(
          recommendation.reason,
          `Agent ${recommendation.agentId}`,
          `置信度 ${recommendation.confidence}`,
          ...recommendation.targetScope.topicContext,
          ...recommendation.sourceRefs,
        ),
        title: `推荐 Agent：${recommendation.agentId}`,
        updatedAt: recommendation.createdAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  for (const event of snapshot.auditEvents) {
    if (event.action !== 'channel_workflow.generation_candidate_created') {
      continue;
    }

    const candidate = event.metadata?.candidate;
    if (!isWorkflowGenerationSearchCandidate(candidate)) {
      continue;
    }

    const channelId = channelIdFromSourceRefs(candidate.sourceRefs);
    if (!isChannelVisible(channelId, visibleChannelIds)) {
      continue;
    }

    const validationMessages = (candidate.validationIssues ?? [])
      .map((issue) => issue.message)
      .filter(Boolean);
    const riskLevel = candidate.riskSummary?.highestRiskLevel ?? 'L0';

    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: candidate.id,
        kind: 'workflow_generation',
        permissionScope: channelId ? [`channel:${channelId}`] : undefined,
        sourceRef: workflowGenerationSourceRefFrom(candidate),
        sourceRefs: candidate.sourceRefs,
        summary: compactText(
          candidate.prompt,
          candidate.trigger,
          candidate.steps.join(' '),
          `风险 ${riskLevel}`,
          validationMessages.length > 0 ? `校验问题 ${validationMessages.join(' ')}` : undefined,
          ...candidate.sourceRefs,
        ),
        title: candidate.title,
        updatedAt: event.createdAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  for (const event of snapshot.auditEvents) {
    const relatedChannelIds = auditChannelIds(event);
    if (relatedChannelIds.length > 0 && !hasAnyVisibleChannel(relatedChannelIds, visibleChannelIds)) {
      continue;
    }

    if (relatedChannelIds.length === 0 && isExternalCollaborationContext) {
      continue;
    }

    const channelId = visibleChannelFrom(relatedChannelIds, visibleChannelIds);
    records.push(
      withSearchableText({
        channelId,
        channelName: channelId ? channelNameById.get(channelId) : undefined,
        id: event.id,
        kind: 'approval',
        sourceRef: `audit:${event.id}`,
        sourceRefs: event.sourceRefs,
        summary: compactText(event.summary, event.action, event.targetType, event.targetId),
        title: event.summary,
        updatedAt: event.createdAt,
        ...channelSearchMetadata(channelId),
      }),
    );
  }

  return records;
}

export function searchSignalHub(index: SignalHubSearchRecord[], query: string): SignalHubSearchRecord[] {
  const terms = splitSearchTerms(query);

  if (terms.length === 0) {
    return index
      .slice()
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
      .slice(0, 20);
  }

  return index
    .map((record) => {
      const title = normalizeSearchText(record.title);
      const summary = normalizeSearchText(record.summary);
      const score = terms.reduce((current, term) => {
        if (!record.searchableText.includes(term)) {
          return current;
        }

        const titleBoost = title.includes(term) ? 4 : 0;
        const summaryBoost = summary.includes(term) ? 2 : 0;

        return current + 1 + titleBoost + summaryBoost;
      }, 0);

      return {
        ...record,
        score,
      };
    })
    .filter((record) => record.score > 0)
    .sort((a, b) => {
      if ((b.score ?? 0) !== (a.score ?? 0)) {
        return (b.score ?? 0) - (a.score ?? 0);
      }

      return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
    })
    .slice(0, 30);
}

export function buildSignalHubSearchPermissionTrace(
  snapshot: CognitiveOsSnapshot,
  options: SignalHubSearchOptions & {
    filteredCandidateLimit?: number;
    query: string;
  },
): SignalHubSearchPermissionTrace {
  const visibleChannelIds = new Set(options.visibleChannelIds);
  const allChannelIds = uniqueStrings([...snapshot.channels.map((channel) => channel.id), ...options.visibleChannelIds]);
  const allIndex = buildSignalHubSearchIndex(snapshot, {
    selectedChannelId: options.selectedChannelId,
    visibleChannelIds: allChannelIds,
  });
  const matchingResults = searchSignalHub(allIndex, options.query);
  const visibleResults = matchingResults.filter((result) =>
    isSearchRecordVisibleForChannelScope(result, visibleChannelIds),
  );
  const filteredResults = matchingResults.filter(
    (result) => !isSearchRecordVisibleForChannelScope(result, visibleChannelIds),
  );
  const filteredCandidates = filteredResults.slice(0, options.filteredCandidateLimit ?? 5).map((result) => ({
    channelId: channelIdsFromSearchRecord(result)[0],
    channelName: result.channelName,
    kind: result.kind,
    requiredPermission: 'channel.read' as const,
    requiredPermissionScope: requiredPermissionScopeFromSearchRecord(result),
  }));

  return {
    filteredCandidateCount: filteredResults.length,
    filteredCandidates,
    filteredPermissionScope: uniqueStrings(
      filteredResults.flatMap((result) => requiredPermissionScopeFromSearchRecord(result)),
    ),
    query: options.query,
    visibleCandidateCount: visibleResults.length,
    visiblePermissionScope: uniqueStrings(visibleResults.flatMap((result) => citationPermissionScopeFrom(result))),
  };
}

export function buildSignalHubSearchAnswer({
  permissionTrace,
  query,
  results,
}: {
  permissionTrace?: SignalHubSearchPermissionTrace;
  query: string;
  results: SignalHubSearchRecord[];
}): SignalHubSearchAnswer {
  const citations = results.slice(0, 5).map((result, index) => buildAnswerCitation(result, query, index));
  const sourceCoverage = buildAnswerSourceCoverage(citations);
  const grounding = buildAnswerGrounding({ citations, query, sourceCoverage });
  const trace = buildAnswerTrace({
    citations,
    grounding,
    permissionTrace,
    query,
    results,
    sourceCoverage,
  });

  if (citations.length > 0) {
    const lead = results[0];
    const supporting = results
      .slice(1, 3)
      .map((result) => result.title)
      .join('、');
    const permissionNotice = results.find((result) => result.permissionNotice)?.permissionNotice;
    const sourceCoverageSummary = compactText(
      `来源覆盖 ${sourceCoverage.total} 条`,
      sourceCoverage.byKind.map((item) => `${item.kind} ${item.count}`).join(' / '),
      sourceCoverage.channelNames.length > 0 ? `频道 ${sourceCoverage.channelNames.join(' / ')}` : undefined,
    );

    return {
      citations,
      grounding,
      permissionTrace,
      sourceCoverage,
      summary: compactText(
        permissionNotice,
        `基于可见记录，${query} 相关内容主要指向：${lead.title}`,
        summarize(lead.summary, 96),
        supporting ? `可继续查看 ${supporting}` : undefined,
        sourceCoverageSummary,
      ),
      trace,
    };
  }

  return {
    citations: [],
    grounding,
    permissionTrace,
    sourceCoverage,
    summary: `没有找到与 ${query} 相关的可见记录。`,
    trace,
  };
}

const compactAuditTimestamp = (value: string) => value.replace(/\D/g, '');

const compactAuditText = (value: string) =>
  normalizeSearchText(value)
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

export function buildSignalHubSearchAnswerAuditEventDraft({
  actor,
  answer,
  now,
}: {
  actor: string;
  answer: SignalHubSearchAnswer;
  now: string;
}): AuditEvent {
  const sourceRefs = uniqueStrings([
    `search-query:${answer.trace.query}`,
    ...answer.trace.selectedCitationSourceRefs,
    ...answer.trace.visiblePermissionScope,
    ...answer.trace.filteredPermissionScope,
  ]);
  const queryKey = compactAuditText(answer.trace.query) || 'empty-query';

  return {
    action: 'search.answer_generated',
    actor,
    createdAt: now,
    id: `audit-search-answer-${queryKey}-${compactAuditTimestamp(now)}`,
    metadata: {
      citationQuality: answer.trace.citationQuality,
      filteredCandidateCount: answer.trace.filteredCandidateCount,
      filteredPermissionScope: answer.trace.filteredPermissionScope,
      missingSourceReasons: answer.trace.missingSourceReasons,
      omittedVisibleCandidateCount: answer.trace.omittedVisibleCandidateCount,
      permissionTraceAvailable: answer.trace.permissionTraceAvailable,
      permissionScopeSummary: answer.trace.permissionScopeSummary,
      query: answer.trace.query,
      selectedCitationCount: answer.trace.citationQuality.selectedCount,
      visibleCandidateCount: answer.trace.visibleCandidateCount,
      visiblePermissionScope: answer.trace.visiblePermissionScope,
    },
    sourceRefs,
    summary: `${actor} 生成搜索回答：${answer.trace.query}`,
    targetId: `search-answer:${queryKey}`,
    targetType: 'SignalHubSearchAnswer',
  };
}

import type {
  ChannelDailyInsight,
  ChannelDailyInsightExternalSignal,
  ChannelDailyInsightLearningSignal,
  ChannelIdeaCandidate,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  ExternalInformationScanDigest,
  ExternalInformationScanRun,
  ExternalScannerJob,
  ExternalScannerResultPacket,
  ExternalInformationSource,
} from './types';
import { evaluateExternalScannerSourcePolicy } from './externalScannerContract';

export type IdeaCandidateFeedbackKind = 'upvote' | 'downvote' | 'question' | 'evidence' | 'request_research';
export type IdeaCandidateFeedbackPriority = 'low' | 'medium' | 'high';
export type IdeaCandidateFeedbackCounts = Record<IdeaCandidateFeedbackKind, number>;

export interface IdeaCandidateFeedbackOption {
  key: IdeaCandidateFeedbackKind;
  label: string;
  effect: number;
}

export interface IdeaCandidateFeedbackSummary {
  adjustedConfidence: number;
  priority: IdeaCandidateFeedbackPriority;
  priorityLabel: string;
  reactions: Array<{
    key: IdeaCandidateFeedbackKind;
    label: string;
    count: number;
  }>;
}

export const ideaCandidateFeedbackOptions: IdeaCandidateFeedbackOption[] = [
  { key: 'upvote', label: '赞', effect: 0.02 },
  { key: 'downvote', label: '踩', effect: -0.03 },
  { key: 'question', label: '疑问', effect: -0.01 },
  { key: 'evidence', label: '补充证据', effect: 0.03 },
  { key: 'request_research', label: '请求调研', effect: 0.04 },
];

export const emptyIdeaCandidateFeedbackCounts: IdeaCandidateFeedbackCounts = {
  downvote: 0,
  evidence: 0,
  question: 0,
  request_research: 0,
  upvote: 0,
};

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');
const compactDate = (value: string) => value.slice(0, 10);

const confidenceByTrustLevel: Record<ExternalInformationSource['trustLevel'], number> = {
  curated: 0.76,
  open_web: 0.64,
  verified: 0.84,
};

const uniqueBy = <T>(items: T[], getKey: (item: T) => string) => {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = getKey(item);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

export function buildExternalScannerJob(
  source: ExternalInformationSource,
  actor: string,
  now = new Date(0).toISOString(),
): ExternalScannerJob {
  const policy = evaluateExternalScannerSourcePolicy(source);
  if (policy.gate === 'blocked') {
    throw new Error(`External scanner source ${source.id} is blocked: ${policy.reason}`);
  }

  const timestamp = compactTimestamp(now);

  return {
    id: `external-scan-job-${source.id}-${timestamp}`,
    sourceId: source.id,
    channelId: source.channelId,
    status: 'queued',
    requestedBy: actor,
    requestedAt: now,
    idempotencyKey: `external-scan:${source.id}:${compactDate(now)}`,
    dispatchEndpoint: '/external-scanner/jobs',
    callbackUrl: '/api/external-scanner/webhooks/results',
    payload: {
      sourceName: source.name,
      sourceUrl: source.url,
      sourceType: source.type,
      cadence: source.cadence,
      trustLevel: source.trustLevel,
      tags: source.tags,
    },
  };
}

export function buildMockExternalScannerResultPacket(
  source: ExternalInformationSource,
  now = new Date(0).toISOString(),
): ExternalScannerResultPacket {
  const timestamp = compactTimestamp(now);
  const signals = source.enabled
    ? source.tags.map((tag, index) => ({
        id: `signal-${source.id}-${index + 1}-${timestamp}`,
        sourceId: source.id,
        channelId: source.channelId,
        title: `${tag}：${source.name}`,
        summary: `${source.name} 出现与“${tag}”相关的新变化，适合进入频道每日洞察并等待管理员确认。`,
        url: `${source.url}#${tag}`,
        publishedAt: now,
        confidence: confidenceByTrustLevel[source.trustLevel],
        tags: [tag],
        candidateIdeaTitle: `${tag} 机会验证`,
      }))
    : [];

  return {
    externalRunId: `scanner-run-${source.id}-${timestamp}`,
    sourceId: source.id,
    channelId: source.channelId,
    status: source.enabled ? 'succeeded' : 'failed',
    fetchedAt: now,
    idempotencyKey: `external-scan-result:${source.id}:${compactDate(now)}`,
    signals,
    rawContentRefs: signals.map((signal) => signal.url),
    errorMessage: source.enabled ? undefined : '信息源已停用',
  };
}

export function acceptExternalScannerResultPacket(
  source: ExternalInformationSource,
  packet: ExternalScannerResultPacket,
  receivedAt = new Date(0).toISOString(),
): ExternalInformationScanRun {
  const timestamp = compactTimestamp(packet.fetchedAt);

  return {
    id: `scan-${source.id}-${timestamp}`,
    externalRunId: packet.externalRunId,
    sourceId: source.id,
    channelId: source.channelId,
    status: packet.status,
    startedAt: packet.fetchedAt,
    completedAt: packet.status === 'succeeded' ? packet.fetchedAt : undefined,
    receivedAt,
    createdBy: 'external_scanner_service',
    idempotencyKey: packet.idempotencyKey,
    signalCount: packet.signals.length,
    signals: packet.signals,
    rawContentRefs: packet.rawContentRefs,
    errorMessage: packet.errorMessage,
  };
}

export function buildExternalInformationScanRun(
  source: ExternalInformationSource,
  now = new Date(0).toISOString(),
): ExternalInformationScanRun {
  return acceptExternalScannerResultPacket(source, buildMockExternalScannerResultPacket(source, now), now);
}

export function buildExternalScanDigest({
  channelId,
  scanRuns,
  sources,
}: {
  channelId: string;
  scanRuns: ExternalInformationScanRun[];
  sources: ExternalInformationSource[];
}): ExternalInformationScanDigest {
  const channelSources = sources.filter((source) => source.channelId === channelId);
  const channelRuns = scanRuns.filter((run) => run.channelId === channelId);
  const succeededRuns = channelRuns.filter((run) => run.status === 'succeeded');
  const healthySourceIds = new Set(succeededRuns.map((run) => run.sourceId));
  const sourceById = new Map(channelSources.map((source) => [source.id, source]));
  const scanSignals = succeededRuns.flatMap((run) => run.signals);
  const signals: ChannelDailyInsightExternalSignal[] = scanSignals.map((signal) => {
    const source = sourceById.get(signal.sourceId);

    return {
      id: signal.id,
      sourceId: signal.sourceId,
      source: source?.name ?? signal.sourceId,
      title: signal.title,
      summary: signal.summary,
      confidence: signal.confidence,
      url: signal.url,
      publishedAt: signal.publishedAt,
      tags: signal.tags,
      candidateIdeaTitle: signal.candidateIdeaTitle,
    };
  });
  const candidateIdeas = uniqueBy(
    scanSignals
      .filter((signal) => signal.candidateIdeaTitle)
      .map((signal) => ({
        title: signal.candidateIdeaTitle ?? signal.title,
        sourceSignalId: signal.id,
        confidence: signal.confidence,
      })),
    (idea) => idea.title,
  );
  const latestRunAt = channelRuns
    .map((run) => run.completedAt ?? run.startedAt)
    .filter((value): value is string => typeof value === 'string')
    .sort()
    .at(-1);

  return {
    channelId,
    sourceCount: channelSources.length,
    enabledSourceCount: channelSources.filter((source) => source.enabled).length,
    healthySourceCount: healthySourceIds.size,
    latestRunAt,
    signals,
    candidateIdeas,
    recommendedActions:
      signals.length > 0
        ? [`频道管理员确认 ${signals.length} 条外部信号是否进入每日洞察。`]
        : ['检查信息源配置或等待下一轮外部扫描。'],
  };
}

const priorityLabelByKey: Record<IdeaCandidateFeedbackPriority, string> = {
  high: '高优先级',
  low: '低优先级',
  medium: '中优先级',
};

const clampConfidence = (value: number) => Math.max(0, Math.min(0.99, Number(value.toFixed(2))));

export function summarizeIdeaCandidateFeedback(
  counts: Partial<IdeaCandidateFeedbackCounts> = {},
  baseConfidence = 0,
): IdeaCandidateFeedbackSummary {
  const normalizedCounts: IdeaCandidateFeedbackCounts = {
    ...emptyIdeaCandidateFeedbackCounts,
    ...counts,
  };
  const adjustedConfidence = clampConfidence(
    ideaCandidateFeedbackOptions.reduce(
      (confidence, option) => confidence + normalizedCounts[option.key] * option.effect,
      baseConfidence,
    ),
  );
  const priorityScore =
    normalizedCounts.upvote +
    normalizedCounts.evidence * 2 +
    normalizedCounts.request_research * 3 -
    normalizedCounts.downvote * 2;
  const priority: IdeaCandidateFeedbackPriority = priorityScore >= 4 ? 'high' : priorityScore <= -2 ? 'low' : 'medium';

  return {
    adjustedConfidence,
    priority,
    priorityLabel: priorityLabelByKey[priority],
    reactions: ideaCandidateFeedbackOptions.map((option) => ({
      key: option.key,
      label: option.label,
      count: normalizedCounts[option.key],
    })),
  };
}

export function buildChannelDailyInsight({
  candidate,
  externalDigest,
  externalSignals = [],
  now = new Date(0).toISOString(),
  retrospectiveLearnings = [],
  summary,
  workspace,
}: {
  candidate: ChannelIdeaCandidate;
  externalDigest?: ExternalInformationScanDigest;
  externalSignals?: ChannelDailyInsightExternalSignal[];
  now?: string;
  retrospectiveLearnings?: ChannelDailyInsightLearningSignal[];
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
}): ChannelDailyInsight {
  const aiMessageCount = workspace.messages.filter((message) => message.authorKind === 'ai').length;
  const feedbackSummary = summarizeIdeaCandidateFeedback(undefined, candidate.confidence);
  const hasLearnings = retrospectiveLearnings.length > 0;
  const learningActions = retrospectiveLearnings.map(
    (learning) => `复盘学习回流：${learning.title} — ${learning.summary}`,
  );
  const recommendedActions = [
    ...workspace.relatedDiffs.map((diff) => diff.suggestedAction),
    candidate.nextAction,
    ...(externalDigest?.recommendedActions ?? []),
    ...learningActions,
  ].filter((action, index, actions) => action.length > 0 && actions.indexOf(action) === index);

  return {
    channelId: workspace.channel.id,
    generatedAt: now,
    internalSummary: [
      `主主题：${summary.primaryTheme}`,
      `频道讨论 ${workspace.messages.length} 条，AI 参与 ${aiMessageCount} 条，证据轨迹 ${summary.evidenceTrailCount} 条。`,
      `共识：${summary.consensus.join('；') || workspace.channel.summary}`,
    ],
    externalSignals,
    externalSourceCoverage: externalDigest
      ? {
          sourceCount: externalDigest.sourceCount,
          enabledSourceCount: externalDigest.enabledSourceCount,
          healthySourceCount: externalDigest.healthySourceCount,
          latestRunAt: externalDigest.latestRunAt,
        }
      : undefined,
    changes: workspace.relatedDiffs.map((diff) => ({
      id: diff.id,
      title: diff.title,
      type: diff.type,
      evidenceCount: diff.evidenceCount,
      confidence: diff.confidence,
    })),
    candidateIdeas: [
      {
        id: candidate.id,
        title: candidate.title,
        confidence: candidate.confidence,
        feedbackPriority: feedbackSummary.priority,
      },
    ],
    recommendedActions,
    ...(hasLearnings ? { learningSignals: retrospectiveLearnings.map((learning) => ({ ...learning })) } : {}),
  };
}

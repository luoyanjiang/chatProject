import type {
  Channel,
  ChannelMessage,
  ChannelThread,
  ExternalInformationScanRun,
  ExternalInformationSource,
  Opportunity,
  RiskLevel,
  Signal,
  SignalRecommendedAction,
  SignalSourceRef,
  SignalType,
  Topic,
} from './types';
import { buildChannelThreadSourceRefs } from './channelThreads';

export interface BuildSignalsFromChannelMessagesInput {
  channels: Channel[];
  messages: ChannelMessage[];
  topics: Topic[];
  now?: string;
}

export interface BuildSignalsFromExternalScanRunsInput {
  scanRuns: ExternalInformationScanRun[];
  sources: ExternalInformationSource[];
  now?: string;
}

export interface CreateManualSignalFromChannelMessageInput {
  actor?: string;
  channels: Channel[];
  message: ChannelMessage;
  now?: string;
  topics: Topic[];
}

export interface CreateManualSignalFromChannelThreadInput {
  actor?: string;
  channels: Channel[];
  replies: ChannelMessage[];
  rootMessage: ChannelMessage;
  thread: ChannelThread;
  now?: string;
  topics: Topic[];
}

export interface PromoteSignalsToOpportunityInput {
  id: string;
  title: string;
  signals: Signal[];
  now?: string;
  ownerRole?: string;
  relatedIdeaIds?: string[];
  hypothesisIds?: string[];
  knowledgeInteractionIds?: string[];
}

export interface SignalChannelSummary {
  id: string;
  title: string;
  summary: string;
  channelIds: string[];
  signalType: SignalType;
  confidence: number;
  sourceVisible: boolean;
  hiddenReason?: 'requires_source_channel_admin_confirmation';
}

const opportunityKeywords = [
  '预算',
  '审批',
  'ROI',
  'roi',
  'champion',
  '价值',
  '阻塞',
  '痛点',
  '机会',
  '风险',
  '缺口',
  '不足',
  '转化',
  '流失',
  '采购',
  '复杂度',
  '模式',
  '试点',
];

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const unique = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

const clampScore = (value: number) => Math.max(0, Math.min(1, Number(value.toFixed(2))));

const includesAny = (value: string, keywords: string[]) => keywords.some((keyword) => value.includes(keyword));

const classifySignalType = (content: string): SignalType => {
  if (/风险|失败|阻断|阻塞/.test(content)) {
    return 'risk';
  }
  if (/流失|转化|机会|试点|验证/.test(content)) {
    return 'idea_seed';
  }
  if (/卡在|痛点|不足|复杂|无法/.test(content)) {
    return 'customer_pain';
  }
  if (/缺口|开放问题|需要补/.test(content)) {
    return 'knowledge_gap';
  }
  if (/模式|复用|可复用/.test(content)) {
    return 'reuse_pattern';
  }

  return 'market_change';
};

const recommendedActionFor = (signalType: SignalType, confidence: number): SignalRecommendedAction => {
  if (signalType === 'risk') {
    return 'request_human_review';
  }
  if (signalType === 'knowledge_gap') {
    return 'ask_ai_research';
  }
  if (signalType === 'idea_seed' || signalType === 'customer_pain' || confidence >= 0.78) {
    return 'promote_opportunity';
  }

  return 'observe';
};

const deriveOntologyRefs = (content: string, topics: Topic[] = []) => {
  const refs = topics
    .filter((topic) => {
      if (content.includes(topic.title)) {
        return true;
      }
      if (/ROI|roi|价值/.test(content) && topic.title.includes('ROI')) {
        return true;
      }
      if (/预算|审批|委员会/.test(content) && topic.title.includes('预算')) {
        return true;
      }
      if (/价格/.test(content) && topic.title.includes('价格')) {
        return true;
      }

      return false;
    })
    .map((topic) => topic.id);

  return unique(refs);
};

const summarizeTitle = (channelName: string, content: string) => {
  const normalized = content.replace(/\s+/g, ' ').trim();
  const shortContent = normalized.length > 30 ? `${normalized.slice(0, 30)}...` : normalized;

  return `${channelName}：${shortContent}`;
};

const signalTextFromMessage = (message: ChannelMessage) =>
  [message.content, message.sharedPost?.title, message.sharedPost?.sourceLabel].filter(Boolean).join(' ');

const summaryFromMessage = (message: ChannelMessage) => {
  if (!message.sharedPost) {
    return message.content;
  }

  return [
    message.content,
    `分享：${message.sharedPost.title}`,
    message.sharedPost.url ? `链接：${message.sharedPost.url}` : '',
  ]
    .filter(Boolean)
    .join('\n');
};

const evidenceRefsFromMessage = (message: ChannelMessage) =>
  unique([
    `message:${message.id}`,
    message.sharedPost?.url ? `shared-post:${message.sharedPost.url}` : '',
  ]);

const signalTextFromThread = (rootMessage: ChannelMessage, replies: ChannelMessage[]) =>
  [rootMessage, ...replies]
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .map((message) => [message.content, message.sharedPost?.title, message.sharedPost?.sourceLabel].filter(Boolean).join(' '))
    .join(' ');

const summaryFromThread = (rootMessage: ChannelMessage, replies: ChannelMessage[]) =>
  [
    `根消息：${rootMessage.content}`,
    ...replies
      .slice()
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .map((reply) => `${reply.authorName}：${reply.content}`),
  ].join('\n');

const evidenceRefsFromThread = (thread: ChannelThread, rootMessage: ChannelMessage, replies: ChannelMessage[]) =>
  buildChannelThreadSourceRefs({ replies, rootMessage, thread });

const confidenceFromMessage = (message: ChannelMessage, signalType: SignalType) => {
  const authorBoost = message.authorKind === 'ai' ? 0.04 : 0.08;
  const typeBoost = signalType === 'customer_pain' || signalType === 'idea_seed' ? 0.08 : 0.02;

  return clampScore(0.62 + authorBoost + typeBoost);
};

export function buildSignalsFromChannelMessages({
  channels,
  messages,
  now = new Date(0).toISOString(),
  topics,
}: BuildSignalsFromChannelMessagesInput): Signal[] {
  const channelById = new Map(channels.map((channel) => [channel.id, channel]));

  return messages
    .filter((message) => includesAny(signalTextFromMessage(message), opportunityKeywords))
    .map((message) => {
      const channel = channelById.get(message.channelId);
      const signalText = signalTextFromMessage(message);
      const signalType = classifySignalType(signalText);
      const confidence = confidenceFromMessage(message, signalType);

      return {
        id: `signal-channel-message-${compactId(message.id)}`,
        title: summarizeTitle(channel?.name ?? message.channelId, message.sharedPost?.title ?? message.content),
        summary: summaryFromMessage(message),
        signalType,
        sourceRef: {
          type: 'channel_message',
          id: message.id,
          label: message.authorName,
          occurredAt: message.createdAt,
        },
        channelIds: [message.channelId],
        evidenceRefs: evidenceRefsFromMessage(message),
        ontologyRefs: deriveOntologyRefs(signalText, topics),
        confidence,
        heat: confidence,
        status: 'new',
        recommendedAction: recommendedActionFor(signalType, confidence),
        sensitivity: 'internal',
        permission: {
          visibility: 'channel_members',
          sourceChannelId: message.channelId,
          requiresSourceChannelAdminConfirmation: true,
          requiresTargetChannelAdminConfirmation: true,
        },
        tags: unique([signalType, channel?.type ?? 'channel', message.sharedPost ? 'shared_post' : '']),
        relatedIdeaIds: [],
        createdAt: now,
        updatedAt: now,
      };
    });
}

export function createManualSignalFromChannelMessage({
  actor,
  channels,
  message,
  now = new Date(0).toISOString(),
  topics,
}: CreateManualSignalFromChannelMessageInput): Signal {
  const channel = channels.find((item) => item.id === message.channelId);
  const signalText = signalTextFromMessage(message);
  const signalType = classifySignalType(signalText);
  const confidence = clampScore(Math.max(confidenceFromMessage(message, signalType), 0.8));

  return {
    id: `signal-manual-channel-message-${compactId(message.id)}`,
    title: summarizeTitle(channel?.name ?? message.channelId, message.sharedPost?.title ?? message.content),
    summary: summaryFromMessage(message),
    signalType,
    sourceRef: {
      type: 'channel_message',
      id: message.id,
      label: actor ?? message.authorName,
      occurredAt: message.createdAt,
    },
    channelIds: [message.channelId],
    evidenceRefs: evidenceRefsFromMessage(message),
    ontologyRefs: deriveOntologyRefs(signalText, topics),
    confidence,
    heat: confidence,
    status: 'new',
    recommendedAction: recommendedActionFor(signalType, confidence),
    sensitivity: 'internal',
    permission: {
      visibility: 'channel_members',
      sourceChannelId: message.channelId,
      requiresSourceChannelAdminConfirmation: false,
      requiresTargetChannelAdminConfirmation: true,
    },
    tags: unique([signalType, channel?.type ?? 'channel', 'manual', message.sharedPost ? 'shared_post' : '']),
    relatedIdeaIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createManualSignalFromChannelThread({
  actor,
  channels,
  replies,
  rootMessage,
  thread,
  now = new Date(0).toISOString(),
  topics,
}: CreateManualSignalFromChannelThreadInput): Signal {
  const channel = channels.find((item) => item.id === rootMessage.channelId);
  const signalText = signalTextFromThread(rootMessage, replies);
  const signalType = classifySignalType(signalText);
  const confidence = clampScore(Math.max(confidenceFromMessage(rootMessage, signalType), 0.82));

  return {
    id: `signal-manual-channel-thread-${compactId(thread.id)}`,
    title: summarizeTitle(channel?.name ?? rootMessage.channelId, thread.title || rootMessage.content),
    summary: summaryFromThread(rootMessage, replies),
    signalType,
    sourceRef: {
      type: 'channel_thread',
      id: thread.id,
      label: actor ?? thread.title ?? rootMessage.authorName,
      parentId: rootMessage.id,
      occurredAt: thread.createdAt,
    },
    channelIds: [rootMessage.channelId],
    evidenceRefs: evidenceRefsFromThread(thread, rootMessage, replies),
    ontologyRefs: deriveOntologyRefs(signalText, topics),
    confidence,
    heat: confidence,
    status: 'new',
    recommendedAction: recommendedActionFor(signalType, confidence),
    sensitivity: 'internal',
    permission: {
      visibility: 'channel_members',
      sourceChannelId: rootMessage.channelId,
      requiresSourceChannelAdminConfirmation: false,
      requiresTargetChannelAdminConfirmation: true,
    },
    tags: unique([signalType, channel?.type ?? 'channel', 'manual', 'thread']),
    relatedIdeaIds: unique(thread.linkedIdeaIds),
    createdAt: now,
    updatedAt: now,
  };
}

export function buildSignalsFromExternalScanRuns({
  scanRuns,
  sources,
  now = new Date(0).toISOString(),
}: BuildSignalsFromExternalScanRunsInput): Signal[] {
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const signalById = new Map<string, Signal>();

  for (const run of scanRuns) {
    if (run.status !== 'succeeded') {
      continue;
    }

    for (const externalSignal of run.signals) {
      const id = `signal-external-scan-${compactId(`${externalSignal.sourceId}-${externalSignal.id}`)}`;

      if (signalById.has(id)) {
        continue;
      }

      const source = sourceById.get(externalSignal.sourceId);
      const signalType: SignalType = externalSignal.candidateIdeaTitle ? 'idea_seed' : 'market_change';
      const confidence = clampScore(externalSignal.confidence);
      const sourceRef: SignalSourceRef = {
        type: 'external_scan',
        id: externalSignal.id,
        parentId: run.id,
        label: source?.name ?? externalSignal.title,
        occurredAt: externalSignal.publishedAt,
        url: externalSignal.url,
      };

      signalById.set(id, {
        id,
        title: externalSignal.candidateIdeaTitle ?? externalSignal.title,
        summary: externalSignal.summary,
        signalType,
        sourceRef,
        channelIds: [run.channelId],
        evidenceRefs: [`external-scan:${run.id}:${externalSignal.id}`],
        ontologyRefs: unique(externalSignal.tags.map((tag) => `tag:${tag}`)),
        confidence,
        heat: confidence,
        status: 'new',
        recommendedAction: recommendedActionFor(signalType, confidence),
        sensitivity: 'internal',
        permission: {
          visibility: 'channel_members',
          sourceChannelId: run.channelId,
          requiresSourceChannelAdminConfirmation: true,
          requiresTargetChannelAdminConfirmation: true,
        },
        tags: externalSignal.tags,
        relatedIdeaIds: [],
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return [...signalById.values()];
}

const uniqueSourceRefs = (sourceRefs: SignalSourceRef[]) => {
  const seen = new Set<string>();

  return sourceRefs.filter((sourceRef) => {
    const key = `${sourceRef.type}:${sourceRef.id}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
};

const average = (values: number[]) => {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const riskLevelFromSignals = (signals: Signal[]): RiskLevel =>
  signals.some((signal) => signal.signalType === 'risk') ? 'L2' : 'L1';

export function promoteSignalsToOpportunity({
  hypothesisIds = [],
  id,
  knowledgeInteractionIds = [],
  now = new Date(0).toISOString(),
  ownerRole,
  relatedIdeaIds = [],
  signals,
  title,
}: PromoteSignalsToOpportunityInput): Opportunity {
  const confidence = average(signals.map((signal) => signal.confidence));
  const channelCountBoost = Math.min(unique(signals.flatMap((signal) => signal.channelIds)).length * 0.04, 0.12);
  const signalCountBoost = Math.min(signals.length * 0.03, 0.15);
  const ontologyRefs = unique(signals.flatMap((signal) => signal.ontologyRefs));

  return {
    id,
    title,
    summary: signals.map((signal) => signal.summary).join(' / '),
    status: 'emerging',
    ownerRole,
    channelIds: unique(signals.flatMap((signal) => signal.channelIds)),
    signalIds: unique(signals.map((signal) => signal.id)),
    sourceRefs: uniqueSourceRefs(signals.map((signal) => signal.sourceRef)),
    evidenceRefs: unique(signals.flatMap((signal) => signal.evidenceRefs)),
    ontologyRefs,
    relatedIdeaIds: unique(relatedIdeaIds),
    hypothesisIds: unique(hypothesisIds),
    knowledgeInteractionIds: unique(knowledgeInteractionIds),
    heatScore: clampScore(confidence + channelCountBoost + signalCountBoost),
    evidenceStrength: clampScore(confidence),
    knowledgeSupport: clampScore(ontologyRefs.length * 0.18),
    businessImpact: clampScore(confidence + signalCountBoost),
    riskLevel: riskLevelFromSignals(signals),
    createdAt: now,
    updatedAt: now,
  };
}

export function mergeSignalsIntoOpportunity(
  opportunity: Opportunity,
  signals: Signal[],
  now = new Date(0).toISOString(),
): Opportunity {
  const nextSignalIds = unique([...opportunity.signalIds, ...signals.map((signal) => signal.id)]);
  const nextSourceRefs = uniqueSourceRefs([...opportunity.sourceRefs, ...signals.map((signal) => signal.sourceRef)]);
  const nextEvidenceRefs = unique([...opportunity.evidenceRefs, ...signals.flatMap((signal) => signal.evidenceRefs)]);
  const nextOntologyRefs = unique([...opportunity.ontologyRefs, ...signals.flatMap((signal) => signal.ontologyRefs)]);
  const confidence = average([opportunity.evidenceStrength, ...signals.map((signal) => signal.confidence)]);

  return {
    ...opportunity,
    channelIds: unique([...opportunity.channelIds, ...signals.flatMap((signal) => signal.channelIds)]),
    signalIds: nextSignalIds,
    sourceRefs: nextSourceRefs,
    evidenceRefs: nextEvidenceRefs,
    ontologyRefs: nextOntologyRefs,
    heatScore: clampScore(Math.max(opportunity.heatScore, confidence + Math.min(nextSignalIds.length * 0.03, 0.18))),
    evidenceStrength: clampScore(Math.max(opportunity.evidenceStrength, confidence)),
    knowledgeSupport: clampScore(Math.max(opportunity.knowledgeSupport, nextOntologyRefs.length * 0.18)),
    updatedAt: now,
  };
}

export function summarizeSignalForChannel(signal: Signal, targetChannelId: string): SignalChannelSummary {
  const sourceVisible =
    signal.permission.visibility === 'workspace_members' ||
    signal.permission.visibility === 'approved_cross_channel' ||
    signal.channelIds.includes(targetChannelId);

  if (sourceVisible) {
    return {
      id: signal.id,
      title: signal.title,
      summary: signal.summary,
      channelIds: signal.channelIds,
      signalType: signal.signalType,
      confidence: signal.confidence,
      sourceVisible: true,
    };
  }

  return {
    id: signal.id,
    title: signal.title,
    summary: '该信号来自其他频道，需源频道管理员确认后查看原始上下文。',
    channelIds: signal.channelIds,
    signalType: signal.signalType,
    confidence: signal.confidence,
    sourceVisible: false,
    hiddenReason: 'requires_source_channel_admin_confirmation',
  };
}

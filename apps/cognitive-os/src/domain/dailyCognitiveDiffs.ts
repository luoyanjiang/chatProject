import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  CognitiveDiff,
  ExternalInformationScanRun,
} from './types';

export interface CreateDailyCognitiveDiffInput {
  actor: ChannelMember;
  channel: Channel;
  channelMessages: ChannelMessage[];
  cognitiveDiffs: CognitiveDiff[];
  externalInformationScanRuns: ExternalInformationScanRun[];
  now: string;
}

const compactContent = (value: string, maxLength = 34) => {
  const normalized = value.replace(/\s+/g, ' ').trim();

  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
};

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const confidenceFromEvidence = (evidenceCount: number, externalSignalCount: number) =>
  Math.min(0.92, Number((0.58 + Math.min(evidenceCount, 10) * 0.03 + (externalSignalCount > 0 ? 0.05 : 0)).toFixed(2)));

export function createDailyCognitiveDiff({
  actor,
  channel,
  channelMessages,
  cognitiveDiffs,
  externalInformationScanRuns,
  now,
}: CreateDailyCognitiveDiffInput): { auditEvent: AuditEvent; diff: CognitiveDiff } {
  const generatedDate = now.slice(0, 10);
  const relatedMessages = channelMessages.filter((message) => message.channelId === channel.id);
  const relatedExternalSignals = externalInformationScanRuns
    .filter((run) => run.channelId === channel.id && run.status === 'succeeded')
    .flatMap((run) => run.signals);
  const existingChannelDiffs = cognitiveDiffs.filter((diff) => diff.channelId === channel.id);
  const latestSignal = [...relatedExternalSignals]
    .sort((left, right) => (left.publishedAt ?? '').localeCompare(right.publishedAt ?? ''))
    .at(-1);
  const latestHumanMessage = [...relatedMessages]
    .filter((message) => message.authorKind === 'human')
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .at(-1);
  const evidenceCount = Math.max(1, relatedMessages.length + relatedExternalSignals.length);
  const title = latestSignal
    ? `${channel.name}外部信号出现新变化：${latestSignal.title}`
    : latestHumanMessage
      ? `${channel.name}讨论判断更新：${compactContent(latestHumanMessage.content)}`
      : `${channel.name}每日认知更新`;
  const diff: CognitiveDiff = {
    id: `diff-${channel.id}-${generatedDate}`,
    channelId: channel.id,
    confidence: confidenceFromEvidence(evidenceCount, relatedExternalSignals.length),
    evidenceCount,
    suggestedAction:
      relatedExternalSignals.length > 0
        ? `频道管理员确认 ${relatedExternalSignals.length} 条外部信号是否进入知识候选或 Idea 论证。`
        : '频道管理员确认该变化是否进入知识候选或 Idea 论证。',
    title,
    type: existingChannelDiffs.length > 0 ? 'Shifted' : relatedExternalSignals.length > 0 ? 'Rising' : 'New',
  };

  return {
    auditEvent: {
      id: `audit-${diff.id}-created-${compactTimestamp(now)}`,
      action: 'cognitive_diff.created',
      actor: actor.name,
      createdAt: now,
      summary: `${actor.name} 生成 ${channel.name} 每日认知变化：${diff.title}`,
      targetId: diff.id,
      targetType: 'CognitiveDiff',
    },
    diff,
  };
}

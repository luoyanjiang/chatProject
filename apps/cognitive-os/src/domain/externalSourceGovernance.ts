import { buildExternalScannerJob } from './channelInsights';
import { evaluateExternalScannerSourcePolicy } from './externalScannerContract';
import type { AuditEvent, Channel, ExternalInformationSource, ExternalScannerJob } from './types';

export interface CreateChannelExternalInformationSourceInput {
  actorName: string;
  channel: Channel;
  existingSources: ExternalInformationSource[];
  now: string;
}

export interface CreateChannelExternalInformationSourceResult {
  auditEvent: AuditEvent;
  source: ExternalInformationSource;
}

export interface QueueExternalScanJobInput {
  actorName: string;
  existingJobs: ExternalScannerJob[];
  now: string;
  source: ExternalInformationSource;
}

export interface QueueExternalScanJobResult {
  auditEvent: AuditEvent;
  job?: ExternalScannerJob;
  wasAlreadyQueued: boolean;
  wasBlocked: boolean;
  wasLegalReviewRequired: boolean;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const countChannelSources = (sources: ExternalInformationSource[], channelId: string) =>
  sources.filter((source) => source.channelId === channelId).length;

export function createChannelExternalInformationSource({
  actorName,
  channel,
  existingSources,
  now,
}: CreateChannelExternalInformationSourceInput): CreateChannelExternalInformationSourceResult {
  let index = countChannelSources(existingSources, channel.id) + 1;
  const existingIds = new Set(existingSources.map((source) => source.id));
  let id = `source-${channel.id}-curated-${index}`;

  while (existingIds.has(id)) {
    index += 1;
    id = `source-${channel.id}-curated-${index}`;
  }

  const source: ExternalInformationSource = {
    id,
    channelId: channel.id,
    name: `${channel.name} 外部观察源 ${index}`,
    type: 'web',
    url: `https://example.com/${channel.id}/external-source-${index}`,
    ownerRole: '频道管理员',
    cadence: 'daily',
    trustLevel: 'curated',
    enabled: true,
    tags: [channel.name, '市场变化', '客户信号'],
  };

  return {
    source,
    auditEvent: {
      id: `audit-${id}-created-${compactTimestamp(now)}`,
      action: 'external_source.created',
      actor: actorName,
      targetId: source.id,
      targetType: 'ExternalInformationSource',
      summary: `${actorName} 为${channel.name}新增外部信息源：${source.name}`,
      createdAt: now,
    },
  };
}

export function queueExternalScanJob({
  actorName,
  existingJobs,
  now,
  source,
}: QueueExternalScanJobInput): QueueExternalScanJobResult {
  const policy = evaluateExternalScannerSourcePolicy(source);
  if (policy.gate === 'blocked') {
    const reason = source.sourcePolicyReason ?? policy.reason;

    return {
      wasAlreadyQueued: false,
      wasBlocked: true,
      wasLegalReviewRequired: false,
      auditEvent: {
        id: `audit-external-scan-blocked-${source.id}-${compactTimestamp(now)}`,
        action: 'external_scanner.source_blocked',
        actor: actorName,
        targetId: source.id,
        targetType: 'ExternalInformationSource',
        summary: `${actorName} 阻止 ${source.name} 创建扫描任务：${reason}`,
        createdAt: now,
        metadata: {
          gate: policy.gate,
          reason,
          robotsStatus: source.robotsStatus,
          sourcePolicyGate: source.sourcePolicyGate,
        },
      },
    };
  }

  if (policy.gate === 'requires_legal_review') {
    const reason = source.sourcePolicyReason ?? policy.reason;

    return {
      wasAlreadyQueued: false,
      wasBlocked: false,
      wasLegalReviewRequired: true,
      auditEvent: {
        id: `audit-external-scan-legal-review-${source.id}-${compactTimestamp(now)}`,
        action: 'external_scanner.legal_review_required',
        actor: actorName,
        targetId: source.id,
        targetType: 'ExternalInformationSource',
        summary: `${actorName} 暂停 ${source.name} 扫描任务：${reason}`,
        createdAt: now,
        metadata: {
          gate: policy.gate,
          reason,
          robotsStatus: source.robotsStatus,
          sourcePolicyGate: source.sourcePolicyGate,
        },
      },
    };
  }

  const nextJob = buildExternalScannerJob(source, actorName, now);
  const existingJob = existingJobs.find((job) => job.idempotencyKey === nextJob.idempotencyKey);
  const job = existingJob ?? nextJob;
  const wasAlreadyQueued = Boolean(existingJob);
  const summary = wasAlreadyQueued
    ? `${actorName} 已为 ${source.name} 创建过今日外部扫描任务，复用队列记录。`
    : `${actorName} 为 ${source.name} 创建今日外部扫描任务，等待 External Scanner Service 拉取。`;

  return {
    job,
    wasAlreadyQueued,
    wasBlocked: false,
    wasLegalReviewRequired: false,
    auditEvent: {
      id: `audit-${job.id}-queued-${compactTimestamp(now)}`,
      action: 'external_scanner.job_queued',
      actor: actorName,
      targetId: job.id,
      targetType: 'ExternalScannerJob',
      summary,
      createdAt: now,
    },
  };
}

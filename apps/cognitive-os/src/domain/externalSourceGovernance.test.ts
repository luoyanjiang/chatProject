import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  createChannelExternalInformationSource,
  queueExternalScanJob,
} from './externalSourceGovernance';

describe('external source governance', () => {
  it('creates a channel-scoped curated information source with an audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = createChannelExternalInformationSource({
      actorName: '销售负责人',
      channel,
      existingSources: snapshot.externalInformationSources,
      now: '2026-05-22T08:15:00.000Z',
    });

    expect(result.source).toMatchObject({
      id: 'source-channel-sales-curated-2',
      channelId: 'channel-sales',
      name: 'B2C 外部观察源 2',
      type: 'web',
      url: 'https://example.com/channel-sales/external-source-2',
      ownerRole: '频道管理员',
      cadence: 'daily',
      trustLevel: 'curated',
      enabled: true,
      tags: ['B2C', '市场变化', '客户信号'],
    });
    expect(result.auditEvent).toMatchObject({
      action: 'external_source.created',
      actor: '销售负责人',
      targetId: 'source-channel-sales-curated-2',
      targetType: 'ExternalInformationSource',
      summary: '销售负责人 为B2C新增外部信息源：B2C 外部观察源 2',
    });
  });

  it('queues at most one external scanner job per source per day', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    if (!source) {
      throw new Error('source fixture was not found');
    }

    const existingJob = queueExternalScanJob({
      actorName: '销售负责人',
      existingJobs: [],
      now: '2026-05-22T08:15:00.000Z',
      source,
    }).job;
    expect(existingJob).toBeDefined();
    const result = queueExternalScanJob({
      actorName: '销售负责人',
      existingJobs: existingJob ? [existingJob] : [],
      now: '2026-05-22T09:15:00.000Z',
      source,
    });

    expect(result.job).toBe(existingJob);
    expect(result.wasAlreadyQueued).toBe(true);
    expect(result.auditEvent).toMatchObject({
      action: 'external_scanner.job_queued',
      actor: '销售负责人',
      targetId: existingJob?.id,
      targetType: 'ExternalScannerJob',
      summary: '销售负责人 已为 B2B 预算审批周报 创建过今日外部扫描任务，复用队列记录。',
    });
  });

  it('blocks scanner job creation for blocked sources and writes an audit event', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const source = {
      ...snapshot.externalInformationSources[0],
      enabled: false,
      robotsStatus: 'disallowed' as const,
      sourcePolicyGate: 'blocked' as const,
      sourcePolicyReason: 'robots disallowed',
    };

    const result = queueExternalScanJob({
      actorName: '合规管理员',
      existingJobs: [],
      now: '2026-05-22T08:15:00.000Z',
      source,
    });

    expect(result.job).toBeUndefined();
    expect(result.wasBlocked).toBe(true);
    expect(result.auditEvent).toMatchObject({
      action: 'external_scanner.source_blocked',
      actor: '合规管理员',
      targetId: source.id,
      targetType: 'ExternalInformationSource',
      summary: '合规管理员 阻止 B2B 预算审批周报 创建扫描任务：robots disallowed',
    });
  });

  it('does not queue scan jobs for sources that still require legal review', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const source = {
      ...snapshot.externalInformationSources[0],
      contentLicense: 'unknown' as const,
      riskFlags: ['personal_data' as const],
      sourcePolicyGate: 'requires_legal_review' as const,
      sourcePolicyReason: 'contains personal data',
    };

    const result = queueExternalScanJob({
      actorName: '频道管理员',
      existingJobs: [],
      now: '2026-05-22T08:15:00.000Z',
      source,
    });

    expect(result.job).toBeUndefined();
    expect(result.wasBlocked).toBe(false);
    expect(result.wasLegalReviewRequired).toBe(true);
    expect(result.auditEvent).toMatchObject({
      action: 'external_scanner.legal_review_required',
      actor: '频道管理员',
      targetId: source.id,
      targetType: 'ExternalInformationSource',
      summary: '频道管理员 暂停 B2B 预算审批周报 扫描任务：contains personal data',
    });
  });
});

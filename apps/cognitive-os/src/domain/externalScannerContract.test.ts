import { describe, expect, it } from 'vitest';
import { buildExternalScannerJob } from './channelInsights';
import {
  buildExternalScannerBlockedSourceAudit,
  buildExternalScannerSourcePreflightDecision,
  downgradeExternalScannerResultPacketV2,
  evaluateExternalScannerSourcePolicy,
  externalScannerBlockedSourceAuditExample,
  externalScannerResultPacketV2Example,
  externalScannerResultPacketV2JsonSchema,
  externalScannerSourcePreflightExample,
  isExternalScannerResultPacketV2,
} from './externalScannerContract';
import type { ExternalInformationSource, ExternalScannerResultPacketV2 } from './types';

const baseSource: ExternalInformationSource = {
  id: 'source-market-report',
  channelId: 'channel-sales',
  name: '市场公开报告',
  type: 'report',
  url: 'https://example.com/report',
  ownerRole: '频道管理员',
  cadence: 'daily',
  trustLevel: 'verified',
  enabled: true,
  tags: ['市场变化'],
};

describe('external scanner production contract', () => {
  it('approves low-risk authorized sources and blocks unsafe crawling patterns', () => {
    expect(
      evaluateExternalScannerSourcePolicy({
        ...baseSource,
        legalBasis: 'official_api',
        robotsStatus: 'allowed',
        contentLicense: 'open',
        riskFlags: [],
      }),
    ).toMatchObject({
      gate: 'approved',
      reason: '信息源符合授权、robots、许可和风险策略。',
    });

    expect(
      evaluateExternalScannerSourcePolicy({
        ...baseSource,
        legalBasis: 'public_low_risk',
        robotsStatus: 'allowed',
        contentLicense: 'unknown',
        riskFlags: ['personal_data'],
      }),
    ).toMatchObject({
      gate: 'requires_legal_review',
      reason: '信息源包含个人信息或竞争敏感风险，需要法务/合规复核。',
    });

    expect(
      evaluateExternalScannerSourcePolicy({
        ...baseSource,
        legalBasis: 'public_low_risk',
        robotsStatus: 'disallowed',
        contentLicense: 'restricted',
        riskFlags: ['anti_crawl'],
      }),
    ).toMatchObject({
      gate: 'blocked',
      reason: '信息源触发禁止抓取条件。',
    });
  });

  it('prevents blocked sources from entering scanner worker queues', () => {
    const blockedSource: ExternalInformationSource = {
      ...baseSource,
      sourcePolicyGate: 'blocked',
      sourcePolicyReason: 'robots disallowed',
    };

    expect(() => buildExternalScannerJob(blockedSource, 'channel-admin', '2026-05-25T10:00:00.000Z')).toThrow(
      'External scanner source source-market-report is blocked: robots disallowed',
    );
  });

  it('builds source preflight and blocked audit packets before scanner dispatch', () => {
    const blockedSource: ExternalInformationSource = {
      ...baseSource,
      contentLicense: 'restricted',
      legalBasis: 'public_low_risk',
      riskFlags: ['paid_content'],
      robotsStatus: 'disallowed',
    };

    const decision = buildExternalScannerSourcePreflightDecision({
      evaluatedAt: '2026-05-25T10:00:00.000Z',
      source: blockedSource,
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
    const audit = buildExternalScannerBlockedSourceAudit({
      actor: 'external-scanner-service',
      createdAt: '2026-05-25T10:00:01.000Z',
      decision,
    });

    expect(decision).toMatchObject({
      schemaVersion: 'external-scanner.source-preflight.v1',
      allowedOperations: [],
      gate: 'blocked',
      idempotencyKey: 'external-scanner-preflight:tenant-acme:ws-1:source-market-report:2026-05-25',
      riskFlags: ['paid_content'],
    });
    expect(audit).toMatchObject({
      schemaVersion: 'external-scanner.blocked-source-audit.v1',
      action: 'external_scanner.source_blocked',
      decisionId: decision.id,
      idempotencyKey: 'external-scanner-blocked-source:tenant-acme:ws-1:source-market-report:2026-05-25',
      sourceId: blockedSource.id,
    });
  });

  it('validates result packet v2 and downgrades it to the existing gateway packet', () => {
    const packet: ExternalScannerResultPacketV2 = {
      schemaVersion: 'external-scanner.result.v2',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      jobId: 'external-scan-job-source-market-report',
      externalRunId: 'scanner-run-source-market-report',
      sourceId: baseSource.id,
      channelId: baseSource.channelId,
      status: 'succeeded',
      fetchedAt: '2026-05-25T10:00:00.000Z',
      idempotencyKey: 'external-scan-result:source-market-report:2026-05-25',
      sourcePolicy: {
        gate: 'approved',
        reason: '信息源符合授权、robots、许可和风险策略。',
      },
      legalBasis: 'official_api',
      robotsStatus: 'allowed',
      contentLicense: 'open',
      dedupeHashes: ['sha256:abc'],
      digest: {
        title: '市场变化摘要',
        summary: '公开报告显示预算审批口径变化。',
        keyChanges: ['预算审批更强调 ROI 证据'],
        candidateIdeas: ['ROI 证据助手'],
      },
      riskFlags: [],
      rawContentRefs: ['s3://scanner/raw/source-market-report/1'],
      signals: [
        {
          id: 'signal-market-1',
          sourceId: baseSource.id,
          channelId: baseSource.channelId,
          title: '预算审批变化',
          summary: '预算审批更强调 ROI 证据。',
          url: 'https://example.com/report#roi',
          publishedAt: '2026-05-25T10:00:00.000Z',
          confidence: 0.86,
          tags: ['预算审批'],
          candidateIdeaTitle: 'ROI 证据助手',
        },
      ],
    };

    expect(isExternalScannerResultPacketV2(packet)).toBe(true);
    expect(downgradeExternalScannerResultPacketV2(packet)).toMatchObject({
      externalRunId: 'scanner-run-source-market-report',
      sourceId: 'source-market-report',
      channelId: 'channel-sales',
      status: 'succeeded',
      signals: packet.signals,
      rawContentRefs: ['s3://scanner/raw/source-market-report/1'],
    });
  });

  it('publishes a machine-readable result packet v2 schema and example for scanner handoff', () => {
    expect(externalScannerResultPacketV2JsonSchema.required).toContain('tenantId');
    expect(externalScannerResultPacketV2JsonSchema.required).toContain('workspaceId');
    expect(externalScannerResultPacketV2JsonSchema.required).toContain('sourcePolicy');
    expect(externalScannerResultPacketV2JsonSchema.properties.status.enum).toEqual([
      'succeeded',
      'failed',
      'blocked',
    ]);
    expect(externalScannerResultPacketV2JsonSchema.properties.sourcePolicy.required).toEqual(['gate', 'reason']);
    expect(externalScannerResultPacketV2JsonSchema.properties.riskFlags.items.enum).toContain('anti_crawl');
    expect(isExternalScannerResultPacketV2(externalScannerResultPacketV2Example)).toBe(true);
    expect(externalScannerSourcePreflightExample).toMatchObject({
      schemaVersion: 'external-scanner.source-preflight.v1',
      gate: 'approved',
      permissionScope: 'channel:channel-sales',
    });
    expect(externalScannerBlockedSourceAuditExample).toMatchObject({
      schemaVersion: 'external-scanner.blocked-source-audit.v1',
      action: 'external_scanner.source_blocked',
    });
  });
});

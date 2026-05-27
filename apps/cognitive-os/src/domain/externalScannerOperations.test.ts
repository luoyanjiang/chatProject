import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildExternalScannerOperationsOverview } from './externalScannerOperations';

describe('external scanner operations overview', () => {
  it('summarizes scanner health, stale sources, failed runs, and recommended actions', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const overview = buildExternalScannerOperationsOverview({
      jobs: [
        ...snapshot.externalScannerJobs,
        {
          ...snapshot.externalScannerJobs[0],
          id: 'external-scan-job-failed',
          status: 'failed',
        },
      ],
      now: '2026-05-22T12:00:00.000Z',
      runs: [
        ...snapshot.externalInformationScanRuns,
        {
          ...snapshot.externalInformationScanRuns[0],
          id: 'scan-run-failed',
          status: 'failed',
          errorMessage: 'HTTP 429 rate limited',
        },
      ],
      sources: [
        ...snapshot.externalInformationSources,
        {
          ...snapshot.externalInformationSources[0],
          id: 'source-stale',
          name: '长时间未扫描的信息源',
          lastScannedAt: '2026-05-20T00:00:00.000Z',
        },
      ],
    });

    expect(overview.health).toBe('attention');
    expect(overview.sourceCount).toBe(4);
    expect(overview.enabledSourceCount).toBe(4);
    expect(overview.healthySourceCount).toBeGreaterThan(0);
    expect(overview.failedRunCount).toBe(1);
    expect(overview.failedJobCount).toBe(1);
    expect(overview.staleSources.map((source) => source.id)).toContain('source-stale');
    expect(overview.recommendedActions).toEqual(
      expect.arrayContaining([
        '处理 1 个失败扫描运行，优先检查限流、认证或解析错误。',
        '重新派发 1 个失败 scanner job，或将其移入人工排障。',
      ]),
    );
  });

  it('marks scanner health critical when every enabled source is stale or unhealthy', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const overview = buildExternalScannerOperationsOverview({
      jobs: [],
      now: '2026-05-22T12:00:00.000Z',
      runs: [],
      sources: snapshot.externalInformationSources.map((source) => ({
        ...source,
        lastScannedAt: '2026-05-20T00:00:00.000Z',
      })),
    });

    expect(overview.health).toBe('critical');
    expect(overview.healthySourceCount).toBe(0);
    expect(overview.recommendedActions[0]).toBe('所有启用信息源都缺少健康扫描结果，需要检查 External Scanner Service 是否运行。');
  });

  it('surfaces compliance gate counts for blocked and legal-review sources', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const overview = buildExternalScannerOperationsOverview({
      jobs: [],
      now: '2026-05-21T13:00:00.000Z',
      runs: snapshot.externalInformationScanRuns,
      sources: [
        ...snapshot.externalInformationSources,
        {
          ...snapshot.externalInformationSources[0],
          id: 'source-legal-review',
          name: '需要法务复核的信息源',
          robotsStatus: 'unknown',
          sourcePolicyGate: 'requires_legal_review',
          sourcePolicyReason: '公开来源但存在个人信息风险',
        },
        {
          ...snapshot.externalInformationSources[0],
          id: 'source-blocked',
          name: '禁止抓取的信息源',
          robotsStatus: 'disallowed',
          sourcePolicyGate: 'blocked',
          sourcePolicyReason: 'robots disallowed',
        },
      ],
    });

    expect(overview.health).toBe('attention');
    expect(overview.legalReviewSourceCount).toBe(1);
    expect(overview.blockedSourceCount).toBe(1);
    expect(overview.recommendedActions).toEqual(
      expect.arrayContaining([
        '处理 1 个 blocked 信息源，确认授权、robots 和内容许可后再启用扫描。',
        '推进 1 个需要法务复核的信息源，复核前只允许 metadata-only 处理。',
      ]),
    );
  });
});

import type {
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
} from './types';

export type ExternalScannerOperationsHealth = 'healthy' | 'attention' | 'critical';

export interface ExternalScannerOperationsOverview {
  health: ExternalScannerOperationsHealth;
  sourceCount: number;
  enabledSourceCount: number;
  healthySourceCount: number;
  blockedSourceCount: number;
  legalReviewSourceCount: number;
  signalCount: number;
  pendingJobCount: number;
  failedJobCount: number;
  failedRunCount: number;
  governanceSources: ExternalInformationSource[];
  staleSources: ExternalInformationSource[];
  latestRunAt?: string;
  recommendedActions: string[];
}

const staleThresholdHoursByCadence: Record<ExternalInformationSource['cadence'], number> = {
  daily: 36,
  hourly: 2,
  weekly: 192,
};

const timeValue = (value?: string) => (value ? Date.parse(value) : Number.NaN);

const hoursBetween = (from: string | undefined, to: string) => {
  const fromMs = timeValue(from);
  const toMs = timeValue(to);

  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(0, (toMs - fromMs) / 3_600_000);
};

const runTimestamp = (run: ExternalInformationScanRun) => run.completedAt ?? run.receivedAt ?? run.startedAt;

const sourceIsBlocked = (source: ExternalInformationSource) =>
  source.sourcePolicyGate === 'blocked' || source.robotsStatus === 'disallowed';

const sourceRequiresLegalReview = (source: ExternalInformationSource) =>
  !sourceIsBlocked(source) &&
  (source.sourcePolicyGate === 'requires_legal_review' || source.robotsStatus === 'unknown');

const latestRunBySource = (runs: ExternalInformationScanRun[]) => {
  const entries = new Map<string, ExternalInformationScanRun>();

  runs.forEach((run) => {
    const current = entries.get(run.sourceId);

    if (!current || timeValue(runTimestamp(run)) > timeValue(runTimestamp(current))) {
      entries.set(run.sourceId, run);
    }
  });

  return entries;
};

export function buildExternalScannerOperationsOverview({
  jobs,
  now,
  runs,
  sources,
}: {
  jobs: ExternalScannerJob[];
  now: string;
  runs: ExternalInformationScanRun[];
  sources: ExternalInformationSource[];
}): ExternalScannerOperationsOverview {
  const enabledSources = sources.filter((source) => source.enabled);
  const latestRuns = latestRunBySource(runs);
  const staleSources = enabledSources.filter((source) => {
    const latestRun = latestRuns.get(source.id);
    const latestScanAt = latestRun ? runTimestamp(latestRun) : source.lastScannedAt;

    return hoursBetween(latestScanAt, now) > staleThresholdHoursByCadence[source.cadence];
  });
  const healthySourceCount = enabledSources.filter((source) => {
    const latestRun = latestRuns.get(source.id);

    if (!latestRun || latestRun.status !== 'succeeded') {
      return false;
    }

    return !staleSources.some((staleSource) => staleSource.id === source.id);
  }).length;
  const failedRunCount = runs.filter((run) => run.status === 'failed').length;
  const failedJobCount = jobs.filter((job) => job.status === 'failed').length;
  const pendingJobCount = jobs.filter((job) => job.status === 'queued' || job.status === 'dispatched').length;
  const blockedSources = sources.filter(sourceIsBlocked);
  const legalReviewSources = sources.filter(sourceRequiresLegalReview);
  const governanceSources = sources
    .filter(
      (source) =>
        Boolean(source.sourcePolicyGate) ||
        source.robotsStatus === 'disallowed' ||
        source.robotsStatus === 'unknown',
    )
    .sort((left, right) => left.name.localeCompare(right.name));
  const blockedSourceCount = blockedSources.length;
  const legalReviewSourceCount = legalReviewSources.length;
  const latestRunAt = runs
    .map(runTimestamp)
    .filter((value): value is string => typeof value === 'string')
    .sort()
    .at(-1);
  const recommendedActions: string[] = [];

  if (enabledSources.length > 0 && healthySourceCount === 0) {
    recommendedActions.push('所有启用信息源都缺少健康扫描结果，需要检查 External Scanner Service 是否运行。');
  }
  if (failedRunCount > 0) {
    recommendedActions.push(`处理 ${failedRunCount} 个失败扫描运行，优先检查限流、认证或解析错误。`);
  }
  if (failedJobCount > 0) {
    recommendedActions.push(`重新派发 ${failedJobCount} 个失败 scanner job，或将其移入人工排障。`);
  }
  if (staleSources.length > 0) {
    recommendedActions.push(`复核 ${staleSources.length} 个过期信息源的 cadence、权限和抓取入口。`);
  }
  if (blockedSourceCount > 0) {
    recommendedActions.push(`处理 ${blockedSourceCount} 个 blocked 信息源，确认授权、robots 和内容许可后再启用扫描。`);
  }
  if (legalReviewSourceCount > 0) {
    recommendedActions.push(`推进 ${legalReviewSourceCount} 个需要法务复核的信息源，复核前只允许 metadata-only 处理。`);
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('外部扫描运行正常，等待下一轮信号进入频道每日洞察。');
  }

  const health: ExternalScannerOperationsHealth =
    enabledSources.length > 0 && healthySourceCount === 0
      ? 'critical'
      : failedRunCount > 0 ||
          failedJobCount > 0 ||
          staleSources.length > 0 ||
          blockedSourceCount > 0 ||
          legalReviewSourceCount > 0
        ? 'attention'
        : 'healthy';

  return {
    health,
    sourceCount: sources.length,
    enabledSourceCount: enabledSources.length,
    healthySourceCount,
    blockedSourceCount,
    legalReviewSourceCount,
    signalCount: runs.reduce((total, run) => total + run.signalCount, 0),
    pendingJobCount,
    failedJobCount,
    failedRunCount,
    governanceSources,
    staleSources,
    latestRunAt,
    recommendedActions,
  };
}

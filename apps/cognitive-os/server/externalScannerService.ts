import { buildMockExternalScannerResultPacket } from '../src/domain/channelInsights';
import type { ExternalInformationSource, ExternalScannerJob, ExternalScannerResultPacket } from '../src/domain/types';

export interface ExternalScannerServiceRunOptions {
  workspaceId: string;
  source: ExternalInformationSource;
  callbackBaseUrl: string;
  callbackPath: string;
  fetchFn?: typeof fetch;
  job?: ExternalScannerJob;
  now?: () => string;
}

export interface ExternalScannerServiceRunResult {
  workspaceId: string;
  sourceId: string;
  callbackUrl: string;
  jobId?: string;
  responseStatus: number;
  packet: ExternalScannerResultPacket;
}

export interface ExternalScannerServiceCycleOptions {
  workspaceId: string;
  backendBaseUrl: string;
  fetchFn?: typeof fetch;
  now?: () => string;
}

export interface ExternalScannerServiceCycleResult {
  workspaceId: string;
  sourceCount: number;
  enabledSourceCount: number;
  succeededCount: number;
  failedCount: number;
  runs: ExternalScannerServiceRunResult[];
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

export async function runExternalScannerServiceOnce({
  callbackBaseUrl,
  callbackPath,
  fetchFn = fetch,
  job,
  now,
  source,
  workspaceId,
}: ExternalScannerServiceRunOptions): Promise<ExternalScannerServiceRunResult> {
  const timestamp = now?.() ?? new Date().toISOString();
  const packet = buildMockExternalScannerResultPacket(source, timestamp);
  const callbackUrl = `${trimTrailingSlash(callbackBaseUrl)}${callbackPath.startsWith('/') ? '' : '/'}${callbackPath}`;
  const response = await fetchFn(callbackUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      jobId: job?.id,
      workspaceId,
      packet,
    }),
  });

  return {
    workspaceId,
    sourceId: source.id,
    callbackUrl,
    jobId: job?.id,
    responseStatus: response.status,
    packet,
  };
}

const readJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    throw new Error(`External scanner service request failed with HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};

export async function runExternalScannerServiceCycle({
  backendBaseUrl,
  fetchFn = fetch,
  now,
  workspaceId,
}: ExternalScannerServiceCycleOptions): Promise<ExternalScannerServiceCycleResult> {
  const baseUrl = trimTrailingSlash(backendBaseUrl);
  const sources = await readJson<ExternalInformationSource[]>(
    await fetchFn(`${baseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/resources/external_information_sources`),
  );
  const jobs = await readJson<ExternalScannerJob[]>(
    await fetchFn(`${baseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/resources/external_scanner_jobs`),
  );
  const enabledSources = sources.filter((source) => source.enabled);
  const sourceById = new Map(enabledSources.map((source) => [source.id, source]));
  const queuedJobs = jobs.filter((job) => job.status === 'queued' || job.status === 'dispatched');
  const workItems: Array<{ job?: ExternalScannerJob; source: ExternalInformationSource }> =
    queuedJobs.length > 0
      ? queuedJobs
          .map((job) => ({ job, source: sourceById.get(job.sourceId) }))
          .filter((item): item is { job: ExternalScannerJob; source: ExternalInformationSource } => Boolean(item.source))
      : enabledSources.map((source) => ({ source }));
  const runs: ExternalScannerServiceRunResult[] = [];

  for (const item of workItems) {
    runs.push(
      await runExternalScannerServiceOnce({
        callbackBaseUrl: baseUrl,
        callbackPath: '/api/external-scanner/webhooks/results',
        fetchFn,
        job: item.job,
        now,
        source: item.source,
        workspaceId,
      }),
    );
  }

  return {
    workspaceId,
    sourceCount: sources.length,
    enabledSourceCount: enabledSources.length,
    succeededCount: runs.filter((run) => run.responseStatus >= 200 && run.responseStatus < 300).length,
    failedCount: runs.filter((run) => run.responseStatus < 200 || run.responseStatus >= 300).length,
    runs,
  };
}

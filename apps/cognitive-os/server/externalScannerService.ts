import { buildMockExternalScannerResultPacket } from '../src/domain/channelInsights';
import {
  buildExternalScannerBlockedSourceAudit,
  buildExternalScannerSourcePreflightDecision,
  type ExternalScannerBlockedSourceAudit,
  type ExternalScannerSourcePreflightDecision,
} from '../src/domain/externalScannerContract';
import type { ExternalInformationSource, ExternalScannerJob, ExternalScannerResultPacket } from '../src/domain/types';

export interface ExternalScannerServiceRunOptions {
  workspaceId: string;
  tenantId?: string;
  serviceAccountId?: string;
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
  preflight: ExternalScannerSourcePreflightDecision;
  skippedReason?: string;
}

export interface ExternalScannerServiceCycleOptions {
  workspaceId: string;
  tenantId?: string;
  serviceAccountId?: string;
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
  preflightDecisions: ExternalScannerSourcePreflightDecision[];
  blockedAudits: ExternalScannerBlockedSourceAudit[];
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const buildExternalScannerServiceHeaders = (serviceAccountId?: string): HeadersInit =>
  serviceAccountId ? { 'x-cognitive-os-service-account-id': serviceAccountId } : {};

const buildExternalScannerResultHeaders = (serviceAccountId?: string): HeadersInit => ({
  'content-type': 'application/json',
  ...buildExternalScannerServiceHeaders(serviceAccountId),
});

export async function runExternalScannerServiceOnce({
  callbackBaseUrl,
  callbackPath,
  fetchFn = fetch,
  job,
  now,
  serviceAccountId,
  source,
  tenantId = 'tenant-local',
  workspaceId,
}: ExternalScannerServiceRunOptions): Promise<ExternalScannerServiceRunResult> {
  const timestamp = now?.() ?? new Date().toISOString();
  const packet = buildMockExternalScannerResultPacket(source, timestamp);
  const callbackUrl = `${trimTrailingSlash(callbackBaseUrl)}${callbackPath.startsWith('/') ? '' : '/'}${callbackPath}`;
  const preflight = buildExternalScannerSourcePreflightDecision({
    evaluatedAt: timestamp,
    source,
    tenantId,
    workspaceId,
  });

  if (!preflight.allowedOperations.includes('scan')) {
    return {
      workspaceId,
      sourceId: source.id,
      callbackUrl,
      jobId: job?.id,
      responseStatus: 0,
      packet,
      preflight,
      skippedReason: preflight.reason,
    };
  }

  const response = await fetchFn(callbackUrl, {
    method: 'POST',
    headers: buildExternalScannerResultHeaders(serviceAccountId),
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
    preflight,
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
  serviceAccountId,
  tenantId = 'tenant-local',
  workspaceId,
}: ExternalScannerServiceCycleOptions): Promise<ExternalScannerServiceCycleResult> {
  const baseUrl = trimTrailingSlash(backendBaseUrl);
  const serviceHeaders = buildExternalScannerServiceHeaders(serviceAccountId);
  const sources = await readJson<ExternalInformationSource[]>(
    await fetchFn(`${baseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/resources/external_information_sources`, {
      headers: serviceHeaders,
    }),
  );
  const jobs = await readJson<ExternalScannerJob[]>(
    await fetchFn(`${baseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/resources/external_scanner_jobs`, {
      headers: serviceHeaders,
    }),
  );
  const enabledSources = sources.filter((source) => source.enabled);
  const evaluatedAt = now?.() ?? new Date().toISOString();
  const preflightDecisions = enabledSources.map((source) =>
    buildExternalScannerSourcePreflightDecision({
      evaluatedAt,
      source,
      tenantId,
      workspaceId,
    }),
  );
  const preflightBySourceId = new Map(preflightDecisions.map((decision) => [decision.sourceId, decision]));
  const blockedAudits = preflightDecisions
    .filter((decision) => decision.gate === 'blocked')
    .map((decision) =>
      buildExternalScannerBlockedSourceAudit({
        actor: 'external-scanner-service',
        createdAt: evaluatedAt,
        decision,
      }),
    );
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
    const preflight = preflightBySourceId.get(item.source.id);
    if (!preflight?.allowedOperations.includes('scan')) {
      continue;
    }

    runs.push(
      await runExternalScannerServiceOnce({
        callbackBaseUrl: baseUrl,
        callbackPath: '/api/external-scanner/webhooks/results',
        fetchFn,
        job: item.job,
        now,
        serviceAccountId,
        source: item.source,
        tenantId,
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
    preflightDecisions,
    blockedAudits,
  };
}

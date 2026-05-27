import { buildMockExternalScannerResultPacket } from '../src/domain/channelInsights';
import {
  buildExternalScannerBlockedSourceAudit,
  buildExternalScannerSourcePreflightDecision,
  type ExternalScannerBlockedSourceAudit,
  type ExternalScannerSourcePreflightDecision,
} from '../src/domain/externalScannerContract';
import type { AuditEvent, ExternalInformationSource, ExternalScannerJob, ExternalScannerResultPacket } from '../src/domain/types';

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

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const buildBlockedSourceAuditEvent = (audit: ExternalScannerBlockedSourceAudit): AuditEvent => ({
  id: `audit-${audit.id}`,
  action: audit.action,
  actor: audit.actor,
  targetId: audit.sourceId,
  targetType: 'ExternalInformationSource',
  summary: `${audit.actor} blocked ${audit.sourceId}: ${audit.reason}`,
  createdAt: audit.createdAt,
  metadata: {
    decisionId: audit.decisionId,
    gate: 'blocked',
    idempotencyKey: audit.idempotencyKey,
    riskFlags: audit.riskFlags,
    tenantId: audit.tenantId,
    workspaceId: audit.workspaceId,
  },
});

const persistBlockedSourceAudits = async ({
  backendBaseUrl,
  blockedAudits,
  fetchFn,
  serviceAccountId,
  workspaceId,
}: {
  backendBaseUrl: string;
  blockedAudits: ExternalScannerBlockedSourceAudit[];
  fetchFn: typeof fetch;
  serviceAccountId?: string;
  workspaceId: string;
}) => {
  if (blockedAudits.length === 0) {
    return;
  }

  const batchId = `external-scanner-blocked-audits-${compactId(workspaceId)}-${compactId(blockedAudits[0].createdAt)}`;

  await readJson<{ receipt: unknown }>(
    await fetchFn(`${backendBaseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/resource-mutations/run-batch`, {
      method: 'POST',
      headers: buildExternalScannerResultHeaders(serviceAccountId),
      body: JSON.stringify({
        id: batchId,
        idempotencyKey: `external-scanner-blocked-audits:${workspaceId}:${blockedAudits
          .map((audit) => audit.idempotencyKey)
          .join('|')}`,
        operation: '记录外部扫描阻断审计',
        startedAt: blockedAudits[0].createdAt,
        steps: blockedAudits.map((audit) => {
          const auditEvent = buildBlockedSourceAuditEvent(audit);

          return {
            id: `upsert-${auditEvent.id}`,
            operation: 'upsert',
            resourceId: auditEvent.id,
            row: auditEvent,
            tableName: 'audit_events',
          };
        }),
      }),
    }),
  );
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
  await persistBlockedSourceAudits({
    backendBaseUrl: baseUrl,
    blockedAudits,
    fetchFn,
    serviceAccountId,
    workspaceId,
  });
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

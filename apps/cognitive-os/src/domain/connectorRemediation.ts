import { retryProjectManagementConnectorJob } from './selectors';
import type {
  AuditEvent,
  ConnectorRemediationRecord,
  ProjectManagementConnectorJob,
} from './types';

export interface ConnectorFailureClassification {
  errorClassLabel: string;
  ownerRole: string;
  remediationDetail: string;
  remediationKind: ConnectorRemediationRecord['remediationKind'];
  remediationLabel: string;
}

export interface ConnectorRemediationActionOptions {
  actor: string;
  mode: 'start' | 'resolve' | 'resolve_and_replay';
  now: string;
  reason: string;
}

export interface ConnectorRemediationActionResult {
  auditEvents: AuditEvent[];
  job?: ProjectManagementConnectorJob;
  record: ConnectorRemediationRecord;
}

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

export function classifyConnectorFailureForOperations(
  job: ProjectManagementConnectorJob,
): ConnectorFailureClassification {
  const errorCode = job.receipt?.errorCode ?? job.lastErrorCode;
  const normalized = (errorCode ?? job.lastErrorMessage ?? job.receipt?.errorMessage ?? '').toUpperCase();

  if (
    normalized.includes('FIELD_MAPPING') ||
    normalized.includes('CREATEMETA') ||
    normalized.includes('REQUIRED_FIELD') ||
    normalized.includes('CONFIG')
  ) {
    return {
      errorClassLabel: '配置错误',
      ownerRole: '集成管理员',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
    };
  }

  if (
    normalized.includes('AUTH') ||
    normalized.includes('FORBIDDEN') ||
    normalized.includes('UNAUTHORIZED') ||
    normalized.includes('401') ||
    normalized.includes('403')
  ) {
    return {
      errorClassLabel: '认证权限',
      ownerRole: '集成管理员',
      remediationDetail: '检查 Jira 凭证、项目权限、API scope 和服务账号授权，修复后执行 connector job 重放。',
      remediationKind: 'fix_auth',
      remediationLabel: '修认证权限',
    };
  }

  if (normalized.includes('RATE_LIMIT') || normalized.includes('429')) {
    return {
      errorClassLabel: '限流',
      ownerRole: '项目交接管理员',
      remediationDetail: '尊重 retry-after / nextRunAt，必要时降低批量并发后重试。',
      remediationKind: 'wait_rate_limit',
      remediationLabel: '等待限流恢复',
    };
  }

  if (normalized.includes('NOT_FOUND') || normalized.includes('404')) {
    return {
      errorClassLabel: '数据缺失',
      ownerRole: '平台管理员',
      remediationDetail: '检查 connector request、handoff payload 和外部项目配置是否仍存在，修复资源后重放。',
      remediationKind: 'repair_data',
      remediationLabel: '修复请求资源',
    };
  }

  if (normalized.includes('IDEMPOTENCY') || normalized.includes('CONFLICT') || normalized.includes('409')) {
    return {
      errorClassLabel: '幂等冲突',
      ownerRole: '项目交接管理员',
      remediationDetail: '核对外部 receipt 和已创建 issue，确认无重复后从保存的 external ids 继续。',
      remediationKind: 'manual_reconcile',
      remediationLabel: '核对外部回执',
    };
  }

  if (normalized.includes('5XX') || normalized.includes('500') || normalized.includes('502') || normalized.includes('503')) {
    return {
      errorClassLabel: '外部暂态',
      ownerRole: '项目交接管理员',
      remediationDetail: '观察外部项目系统健康度，保留 receipt 并重试 connector job。',
      remediationKind: 'retry_external',
      remediationLabel: '重试外部系统',
    };
  }

  return {
    errorClassLabel: '待诊断',
    ownerRole: '项目交接管理员',
    remediationDetail: '查看 connector receipt、外部请求和审计链，确认后选择重试、重放或人工处理。',
    remediationKind: 'human_review',
    remediationLabel: '人工诊断',
  };
}

const buildAuditEvent = ({
  action,
  actor,
  createdAt,
  id,
  metadata,
  record,
  summary,
}: {
  action: Extract<AuditEvent['action'], `connector.remediation_${string}`>;
  actor: string;
  createdAt: string;
  id: string;
  metadata?: Record<string, unknown>;
  record: ConnectorRemediationRecord;
  summary: string;
}): AuditEvent => ({
  action,
  actor,
  createdAt,
  id,
  metadata,
  summary,
  targetId: record.id,
  targetType: 'connector_remediation',
});

export function applyConnectorRemediationAction(
  job: ProjectManagementConnectorJob,
  { actor, mode, now, reason }: ConnectorRemediationActionOptions,
): ConnectorRemediationActionResult {
  const classification = classifyConnectorFailureForOperations(job);
  const compactNow = compactId(now);
  const recordId = `connector-remediation-${job.id}-${compactNow}`;
  const baseRecord: ConnectorRemediationRecord = {
    actor,
    adapterPayloadId: job.adapterPayloadId,
    auditEventIds: [],
    createdAt: now,
    errorClassLabel: classification.errorClassLabel,
    errorCode: job.receipt?.errorCode ?? job.lastErrorCode,
    id: recordId,
    jobId: job.id,
    reason,
    remediationDetail: classification.remediationDetail,
    remediationKind: classification.remediationKind,
    remediationLabel: classification.remediationLabel,
    status: mode === 'start' ? 'started' : mode === 'resolve' ? 'resolved' : 'replayed',
    targetSystem: job.targetSystem,
    updatedAt: now,
  };

  if (mode === 'start') {
    const auditId = `audit-connector-remediation-started-${job.id}-${compactNow}`;
    const record = {
      ...baseRecord,
      auditEventIds: [auditId],
    };
    const auditEvent = buildAuditEvent({
      action: 'connector.remediation_started',
      actor,
      createdAt: now,
      id: auditId,
      metadata: {
        errorCode: record.errorCode,
        remediationKind: record.remediationKind,
        targetSystem: record.targetSystem,
      },
      record,
      summary: `${actor}开始处理连接器故障：${record.remediationLabel}`,
    });

    return {
      auditEvents: [auditEvent],
      record,
    };
  }

  if (mode === 'resolve') {
    const auditId = `audit-connector-remediation-resolved-${job.id}-${compactNow}`;
    const record = {
      ...baseRecord,
      auditEventIds: [auditId],
      replayTriggered: false,
    };
    const auditEvent = buildAuditEvent({
      action: 'connector.remediation_resolved',
      actor,
      createdAt: now,
      id: auditId,
      metadata: {
        errorCode: record.errorCode,
        remediationKind: record.remediationKind,
        targetSystem: record.targetSystem,
      },
      record,
      summary: `${actor}完成连接器故障处置：${record.remediationLabel}`,
    });

    return {
      auditEvents: [auditEvent],
      record,
    };
  }

  const replayResult = retryProjectManagementConnectorJob(job, actor, {
    now,
    reason,
  });
  const resolvedAuditId = `audit-connector-remediation-resolved-${job.id}-${compactNow}`;
  const replayedAuditId = `audit-connector-remediation-replayed-${job.id}-${compactNow}`;
  const record = {
    ...baseRecord,
    auditEventIds: [resolvedAuditId, replayedAuditId, replayResult.auditEvent.id],
    replayJobStatus: replayResult.item.status,
    replayTriggered: true,
  };
  const resolvedAudit = buildAuditEvent({
    action: 'connector.remediation_resolved',
    actor,
    createdAt: now,
    id: resolvedAuditId,
    metadata: {
      errorCode: record.errorCode,
      remediationKind: record.remediationKind,
      targetSystem: record.targetSystem,
    },
    record,
    summary: `${actor}完成连接器故障处置：${record.remediationLabel}`,
  });
  const replayedAudit = buildAuditEvent({
    action: 'connector.remediation_replayed',
    actor,
    createdAt: now,
    id: replayedAuditId,
    metadata: {
      jobId: job.id,
      replayJobStatus: replayResult.item.status,
      targetSystem: job.targetSystem,
    },
    record,
    summary: `${actor}处置后重放 connector job：${job.id}`,
  });

  return {
    auditEvents: [resolvedAudit, replayedAudit, replayResult.auditEvent],
    job: replayResult.item,
    record,
  };
}

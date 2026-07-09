import { describe, expect, it } from 'vitest';
import {
  PostgresResourceRepository,
  buildPostgresProductionMigrations,
  claimPostgresConnectorJobs,
  claimPostgresWorkflowOutboxItems,
  markPostgresConnectorJobDeadLetter,
  markPostgresConnectorJobFailure,
  markPostgresWorkflowOutboxDeadLetter,
  markPostgresWorkflowOutboxFailure,
  replayPostgresConnectorJob,
  replayPostgresWorkflowOutboxItem,
  runPostgresProductionMigrations,
  seedPostgresResourceRows,
  type PostgresQueryClient,
} from './postgresResourceRepository';
import { buildResourceDatabaseFromSnapshot, resourceTableNames } from './resourceRepository';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import type { AgentModelServiceCredential } from '../src/domain/agentModelSettings';
import type {
  AgentRuntimeRun,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  KnowledgeInteractionRecord,
  ProjectManagementConnectorJob,
} from '../src/domain/types';
import type { EnterpriseRoleBinding } from '../src/domain/enterpriseAccess';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from '../src/domain/workflowOutbox';

class RecordingPostgresClient implements PostgresQueryClient {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  rows: unknown[][] = [];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: (this.rows.shift() ?? []) as Row[],
    };
  }
}

describe('Postgres resource repository', () => {
  it('builds production migrations for resource rows, audit, outbox, connectors, RBAC and credentials', () => {
    const migrations = buildPostgresProductionMigrations();

    expect(migrations.map((migration) => migration.id)).toEqual([
      '001_resource_rows',
      '002_operational_tables',
      '003_rbac_and_credentials',
      '004_runtime_fact_tables',
      '005_outbox_claim_indexes',
      '006_tenant_workspace_rls_policies',
      '007_project_status_polling_runs',
      '008_role_binding_status',
      '009_connector_job_claim_indexes',
      '010_connector_worker_runs',
      '011_workflow_outbox_worker_run_operational_counts',
      '012_connector_worker_run_operational_counts',
      '013_connector_remediation_records',
      '014_enterprise_query_indexes',
      '015_assistant_conversations',
    ]);
    expect(migrations[0].sql).toContain('CREATE TABLE IF NOT EXISTS resource_rows');
    expect(migrations[1].sql).toContain('CREATE TABLE IF NOT EXISTS workflow_outbox_items');
    expect(migrations[1].sql).toContain('CREATE TABLE IF NOT EXISTS connector_jobs');
    expect(migrations[2].sql).toContain('CREATE TABLE IF NOT EXISTS role_bindings');
    expect(migrations[2].sql).toContain('CREATE TABLE IF NOT EXISTS service_credentials');
    expect(migrations[3].sql).toContain('CREATE TABLE IF NOT EXISTS knowledge_interaction_records');
    expect(migrations[3].sql).toContain('CREATE TABLE IF NOT EXISTS workflow_outbox_worker_runs');
    expect(migrations[3].sql).toContain('CREATE TABLE IF NOT EXISTS backend_worker_cycles');
    expect(migrations[3].sql).toContain('CREATE TABLE IF NOT EXISTS agent_runtime_runs');
    expect(migrations[4].sql).toContain('resource_rows_workflow_outbox_claim_idx');
    expect(migrations[4].sql).toContain("row_data->>'status'");
    expect(migrations[5].sql).toContain('CREATE POLICY resource_rows_tenant_workspace_isolation');
    expect(migrations[5].sql).toContain("current_setting('cognitive_os.tenant_id', true)");
    expect(migrations[5].sql).toContain("current_setting('cognitive_os.workspace_id', true)");
    expect(migrations[5].sql).not.toContain('ENABLE ROW LEVEL SECURITY');
    expect(migrations[6].sql).toContain('CREATE TABLE IF NOT EXISTS project_status_polling_runs');
    expect(migrations[6].sql).toContain('project_status_polling_runs_workspace_latest_idx');
    expect(migrations[7].sql).toContain('ALTER TABLE role_bindings');
    expect(migrations[7].sql).toContain('ADD COLUMN IF NOT EXISTS status text');
    expect(migrations[8].sql).toContain('resource_rows_connector_job_claim_idx');
    expect(migrations[8].sql).toContain("row_data->>'nextRunAt'");
    expect(migrations[9].sql).toContain('CREATE TABLE IF NOT EXISTS connector_worker_runs');
    expect(migrations[9].sql).toContain('connector_worker_runs_workspace_heartbeat_idx');
    expect(migrations[9].sql).toContain('connector_worker_runs_tenant_workspace_isolation');
    expect(migrations[10].sql).toContain('ALTER TABLE workflow_outbox_worker_runs');
    expect(migrations[10].sql).toContain('ADD COLUMN IF NOT EXISTS claimed_count integer');
    expect(migrations[10].sql).toContain('workflow_outbox_worker_runs_workspace_status_idx');
    expect(migrations[11].sql).toContain('ALTER TABLE connector_worker_runs');
    expect(migrations[11].sql).toContain('ADD COLUMN IF NOT EXISTS retry_scheduled_count integer');
    expect(migrations[11].sql).toContain('connector_worker_runs_workspace_status_idx');
    expect(migrations[12].sql).toContain('CREATE TABLE IF NOT EXISTS connector_remediation_records');
    expect(migrations[12].sql).toContain('connector_remediation_records_workspace_job_idx');
    expect(migrations[12].sql).toContain('connector_remediation_records_tenant_workspace_isolation');
    expect(migrations[13].sql).toContain('audit_events_workspace_created_idx');
    expect(migrations[13].sql).toContain('audit_events_workspace_action_created_idx');
    expect(migrations[13].sql).toContain('workflow_outbox_items_workspace_status_due_idx');
    expect(migrations[13].sql).toContain('connector_jobs_workspace_status_due_idx');
    expect(migrations[13].sql).toContain('backend_worker_cycles_workspace_latest_idx');
    expect(migrations[13].sql).toContain('resource_rows_channel_scope_updated_idx');
    expect(migrations[13].sql).toContain("row_data->>'channelId'");
    expect(migrations[13].sql).toContain('resource_rows_workflow_run_status_idx');
    expect(migrations[13].sql).toContain('channel_workflow_runs');
  });

  it('applies pending production migrations through an idempotent schema migration ledger', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push([], [{ migration_id: '001_resource_rows' }]);

    const result = await runPostgresProductionMigrations({
      client,
      now: '2026-05-25T13:00:00.000Z',
    });

    expect(result).toEqual({
      appliedIds: [
        '002_operational_tables',
        '003_rbac_and_credentials',
        '004_runtime_fact_tables',
        '005_outbox_claim_indexes',
        '006_tenant_workspace_rls_policies',
        '007_project_status_polling_runs',
        '008_role_binding_status',
        '009_connector_job_claim_indexes',
        '010_connector_worker_runs',
        '011_workflow_outbox_worker_run_operational_counts',
        '012_connector_worker_run_operational_counts',
        '013_connector_remediation_records',
        '014_enterprise_query_indexes',
        '015_assistant_conversations',
      ],
      skippedIds: ['001_resource_rows'],
    });
    expect(client.calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations');
    expect(client.calls[1].sql).toContain('SELECT migration_id');
    expect(client.calls.filter((call) => call.sql === 'BEGIN')).toHaveLength(14);
    expect(client.calls.filter((call) => call.sql === 'COMMIT')).toHaveLength(14);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS workflow_outbox_items'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS role_bindings'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS agent_runtime_runs'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('resource_rows_workflow_outbox_claim_idx'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('resource_rows_tenant_workspace_isolation'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS project_status_polling_runs'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('ADD COLUMN IF NOT EXISTS status text'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('resource_rows_connector_job_claim_idx'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS connector_worker_runs'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('ADD COLUMN IF NOT EXISTS claimed_count integer'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('ADD COLUMN IF NOT EXISTS retry_scheduled_count integer'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS connector_remediation_records'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('resource_rows_channel_scope_updated_idx'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('workflow_outbox_items_workspace_status_due_idx'))).toBe(true);
    expect(client.calls.filter((call) => call.sql.includes('INSERT INTO cognitive_os_schema_migrations'))).toHaveLength(14);
  });

  it('mirrors Jira polling audit events into a typed project status polling run table', async () => {
    const client = new RecordingPostgresClient();
    const pollingRun: AuditEvent = {
      id: 'audit-jira-status-polling-pip-idea-roi-2026-05-25T10-30',
      action: 'project_management.status_polling_run',
      actor: 'svc-jira-poller',
      createdAt: '2026-05-25T10:30:00.000Z',
      metadata: {
        callbackCount: 3,
        externalProjectId: 'COPS-1',
        failedCount: 1,
        idempotencyKey:
          'jira-status-polling:ws-1:pip-idea-roi:2026-05-25T09:00:00.000Z:2026-05-25T09:00:00.000Z:2026-05-25T10:30:00.000Z',
        lastSyncAt: '2026-05-25T09:00:00.000Z',
        nextSyncAt: '2026-05-25T09:00:00.000Z',
        projectPackageId: 'pip-idea-roi',
        succeededCount: 2,
      },
      summary: 'Jira status polling checked 3 issue updates for pip-idea-roi.',
      targetId: 'jira-status-polling:pip-idea-roi',
      targetType: 'connector',
    };
    client.rows.push([{ row_data: pollingRun }], []);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T10:30:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'audit_events', pollingRun);

    expect(client.calls[1].sql).toContain('INSERT INTO audit_events');
    expect(client.calls[2].sql).toContain('INSERT INTO project_status_polling_runs');
    expect(client.calls[2].params).toEqual([
      'tenant-acme',
      'ws-1',
      'audit-jira-status-polling-pip-idea-roi-2026-05-25T10-30',
      'pip-idea-roi',
      'COPS-1',
      3,
      2,
      1,
      '2026-05-25T09:00:00.000Z',
      '2026-05-25T09:00:00.000Z',
      pollingRun,
      '2026-05-25T10:30:00.000Z',
    ]);
  });

  it('mirrors workflow worker run upserts into the typed runtime fact table', async () => {
    const client = new RecordingPostgresClient();
    const run: WorkflowOutboxWorkerRun = {
      id: 'worker-run-1',
      auditTrail: [],
      blockedCount: 0,
      claimedCount: 2,
      completedAt: '2026-05-25T13:02:00.000Z',
      deadLetterCount: 0,
      failedCount: 0,
      heartbeatAt: '2026-05-25T13:01:00.000Z',
      itemResults: [],
      leaseExpiresAt: '2026-05-25T13:06:00.000Z',
      processedCount: 2,
      queueDepthAtEnd: 0,
      queueDepthAtStart: 2,
      retryScheduledCount: 0,
      startedAt: '2026-05-25T13:00:00.000Z',
      status: 'completed',
      succeededCount: 2,
      triggeredBy: 'outbox-worker-a',
      workerId: 'outbox-worker-a',
    };
    client.rows.push([{ row_data: run }], []);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T13:02:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'workflow_outbox_worker_runs', run);

    expect(client.calls[0].sql).toContain('INSERT INTO resource_rows');
    expect(client.calls[1].sql).toContain('INSERT INTO workflow_outbox_worker_runs');
    expect(client.calls[1].params).toEqual([
      'tenant-acme',
      'ws-1',
      'worker-run-1',
      'outbox-worker-a',
      'completed',
      2,
      2,
      2,
      0,
      0,
      0,
      0,
      2,
      0,
      '2026-05-25T13:01:00.000Z',
      '2026-05-25T13:06:00.000Z',
      run,
      '2026-05-25T13:00:00.000Z',
      '2026-05-25T13:02:00.000Z',
      '2026-05-25T13:02:00.000Z',
    ]);
  });

  it('mirrors connector worker run operational counts into the typed runtime fact table', async () => {
    const client = new RecordingPostgresClient();
    const run: ConnectorWorkerRun = {
      id: 'connector-worker-run-1',
      blockedCount: 0,
      claimedCount: 3,
      completedAt: '2026-05-25T13:32:00.000Z',
      deadLetterCount: 1,
      failedCount: 1,
      heartbeatAt: '2026-05-25T13:31:00.000Z',
      jobResults: [],
      leaseExpiresAt: '2026-05-25T13:36:00.000Z',
      processedCount: 3,
      queueDepthAtEnd: 4,
      queueDepthAtStart: 6,
      retryScheduledCount: 1,
      startedAt: '2026-05-25T13:30:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 1,
      workerId: 'connector-worker-a',
    };
    client.rows.push([{ row_data: run }], []);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T13:32:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'connector_worker_runs', run);

    expect(client.calls[0].sql).toContain('INSERT INTO resource_rows');
    expect(client.calls[1].sql).toContain('INSERT INTO connector_worker_runs');
    expect(client.calls[1].sql).toContain('retry_scheduled_count');
    expect(client.calls[1].sql).toContain('queue_depth_at_start');
    expect(client.calls[1].sql).toContain('queue_depth_at_end');
    expect(client.calls[1].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector-worker-run-1',
      'connector-worker-a',
      'completed_with_errors',
      3,
      3,
      1,
      1,
      0,
      1,
      1,
      6,
      4,
      '2026-05-25T13:31:00.000Z',
      '2026-05-25T13:36:00.000Z',
      run,
      '2026-05-25T13:30:00.000Z',
      '2026-05-25T13:32:00.000Z',
      '2026-05-25T13:32:00.000Z',
    ]);
  });

  it('mirrors knowledge, backend cycle and agent run upserts into typed runtime fact tables', async () => {
    const client = new RecordingPostgresClient();
    const knowledgeRecord: KnowledgeInteractionRecord = {
      id: 'knowledge-record-1',
      channelId: 'channel-sales',
      createdAt: '2026-05-25T12:00:00.000Z',
      direction: 'knowledge_to_cognitive_os',
      knowledgeBaseRef: 'kb-growth',
      ontologyRefs: ['ontology:customer'],
      opportunityId: 'opp-growth',
      sourceRefs: ['source:daily-diff'],
      status: 'received',
      summary: '知识平台发现相似案例',
      updatedAt: '2026-05-25T12:01:00.000Z',
    };
    const cycle: BackendWorkerCycleRun = {
      id: 'backend-cycle-1',
      completedAt: '2026-05-25T12:05:00.000Z',
      connectorFailedCount: 0,
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
      outboxProcessedCount: 2,
      startedAt: '2026-05-25T12:04:00.000Z',
      triggeredBy: 'scheduler',
      workspaceCount: 1,
      workspaceResults: [],
    };
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-1',
      actor: 'ai-growth-researcher',
      approvalStatus: 'not_required',
      channelId: 'channel-sales',
      completedAt: '2026-05-25T12:07:00.000Z',
      ideaId: 'idea-growth',
      inputRefs: ['idea:idea-growth'],
      outputRefs: ['artifact:research-1'],
      riskLevel: 'L1',
      startedAt: '2026-05-25T12:06:00.000Z',
      status: 'succeeded',
      taskKind: 'idea_research',
    };
    client.rows.push([{ row_data: knowledgeRecord }], [], [{ row_data: cycle }], [], [{ row_data: agentRun }], []);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T12:08:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'knowledge_interaction_records', knowledgeRecord);
    await repository.upsert('ws-1', 'backend_worker_cycles', cycle);
    await repository.upsert('ws-1', 'agent_runtime_runs', agentRun);

    expect(client.calls[1].sql).toContain('INSERT INTO knowledge_interaction_records');
    expect(client.calls[1].params).toEqual([
      'tenant-acme',
      'ws-1',
      'knowledge-record-1',
      'knowledge_to_cognitive_os',
      'received',
      'channel-sales',
      'opp-growth',
      'kb-growth',
      knowledgeRecord,
      '2026-05-25T12:00:00.000Z',
      '2026-05-25T12:01:00.000Z',
    ]);
    expect(client.calls[3].sql).toContain('INSERT INTO backend_worker_cycles');
    expect(client.calls[3].params).toEqual([
      'tenant-acme',
      'ws-1',
      'backend-cycle-1',
      'scheduler',
      2,
      1,
      cycle,
      '2026-05-25T12:04:00.000Z',
      '2026-05-25T12:05:00.000Z',
      '2026-05-25T12:08:00.000Z',
    ]);
    expect(client.calls[5].sql).toContain('INSERT INTO agent_runtime_runs');
    expect(client.calls[5].params).toEqual([
      'tenant-acme',
      'ws-1',
      'agent-run-1',
      'ai-growth-researcher',
      'idea_research',
      'succeeded',
      'L1',
      agentRun,
      '2026-05-25T12:06:00.000Z',
      '2026-05-25T12:07:00.000Z',
      '2026-05-25T12:08:00.000Z',
    ]);
  });

  it('mirrors audit, workflow outbox and connector job upserts into typed operational tables', async () => {
    const client = new RecordingPostgresClient();
    const auditEvent: AuditEvent = {
      id: 'audit-1',
      action: 'connector.job_failed',
      actor: 'integration-admin',
      createdAt: '2026-05-25T12:09:00.000Z',
      metadata: {
        retryable: true,
      },
      summary: 'Jira rate limit triggered a retry',
      targetId: 'connector-job-1',
      targetType: 'ProjectManagementConnectorJob',
    };
    const outboxItem: WorkflowOutboxItem = {
      id: 'outbox-1',
      attempts: 0,
      createdAt: '2026-05-25T12:10:00.000Z',
      idempotencyKey: 'project_handoff:pip-1:jira',
      kind: 'project_handoff',
      maxAttempts: 3,
      payload: {
        packageId: 'pip-1',
      },
      sourceId: 'pip-1',
      sourceType: 'ProjectInitiationPackage',
      status: 'queued',
      summary: '推送 Jira 立项包',
      targetSystem: 'project-management-system',
      updatedAt: '2026-05-25T12:10:00.000Z',
    };
    const connectorJob: ProjectManagementConnectorJob = {
      id: 'connector-job-1',
      adapterPayloadId: 'payload-1',
      attempt: 1,
      idempotencyKey: 'jira:pip-1',
      maxAttempts: 3,
      queuedAt: '2026-05-25T12:11:00.000Z',
      requestId: 'connector-request-1',
      retryable: true,
      status: 'queued',
      targetSystem: 'jira',
      updatedAt: '2026-05-25T12:11:00.000Z',
    };
    const serviceCredential: AgentModelServiceCredential = {
      id: 'credential-openai',
      createdAt: '2026-05-25T12:12:00.000Z',
      metadata: {
        allowExternalData: true,
        providerKind: 'hosted',
      },
      providerId: 'openai',
      scopes: ['discussion', 'idea_research'],
      secretRef: 'secret://llm/openai-api-key',
      serviceAccountId: 'svc-agent-runtime',
      status: 'configured',
    };
    const roleBinding: EnterpriseRoleBinding = {
      id: 'rb-workspace-admin',
      allowedActions: ['channel.manage', 'connector.config_validate'],
      principalId: 'user-admin',
      principalType: 'user',
      role: 'workspace_admin',
      scope: {
        id: 'ws-1',
        type: 'workspace',
      },
      status: 'disabled',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    };
    client.rows.push(
      [{ row_data: auditEvent }],
      [],
      [{ row_data: outboxItem }],
      [],
      [{ row_data: connectorJob }],
      [],
      [{ row_data: serviceCredential }],
      [],
      [{ row_data: roleBinding }],
      [],
    );
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T12:12:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'audit_events', auditEvent);
    await repository.upsert('ws-1', 'workflow_outbox_items', outboxItem);
    await repository.upsert('ws-1', 'connector_jobs', connectorJob);
    await repository.upsert('ws-1', 'service_credentials', serviceCredential);
    await repository.upsert('ws-1', 'role_bindings', roleBinding);

    expect(client.calls[1].sql).toContain('INSERT INTO audit_events');
    expect(client.calls[1].params).toEqual([
      'tenant-acme',
      'ws-1',
      'audit-1',
      'connector.job_failed',
      'integration-admin',
      'ProjectManagementConnectorJob',
      'connector-job-1',
      auditEvent,
      '2026-05-25T12:09:00.000Z',
    ]);
    expect(client.calls[3].sql).toContain('INSERT INTO workflow_outbox_items');
    expect(client.calls[3].params).toEqual([
      'tenant-acme',
      'ws-1',
      'outbox-1',
      'queued',
      'project_handoff',
      'project_handoff:pip-1:jira',
      outboxItem,
      null,
      '2026-05-25T12:10:00.000Z',
    ]);
    expect(client.calls[5].sql).toContain('INSERT INTO connector_jobs');
    expect(client.calls[5].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector-job-1',
      'jira',
      'queued',
      'jira:pip-1',
      connectorJob,
      null,
      '2026-05-25T12:11:00.000Z',
    ]);
    expect(client.calls[7].sql).toContain('INSERT INTO service_credentials');
    expect(client.calls[7].params).toEqual([
      'tenant-acme',
      'ws-1',
      'credential-openai',
      'svc-agent-runtime',
      'secret://llm/openai-api-key',
      ['discussion', 'idea_research'],
      serviceCredential,
      '2026-05-25T12:12:00.000Z',
      null,
    ]);
    expect(client.calls[9].sql).toContain('INSERT INTO role_bindings');
    expect(client.calls[9].params).toEqual([
      'tenant-acme',
      'ws-1',
      'rb-workspace-admin',
      'user-admin',
      'user',
      'workspace_admin',
      'disabled',
      'workspace',
      'ws-1',
      roleBinding,
      '2026-05-25T12:12:00.000Z',
    ]);
  });

  it('mirrors connector remediation records into a typed operational table', async () => {
    const client = new RecordingPostgresClient();
    const remediationRecord: ConnectorRemediationRecord = {
      id: 'connector-remediation-connector-job-1-2026-05-25T12-13-00-000Z',
      actor: 'ops-admin',
      adapterPayloadId: 'payload-1',
      auditEventIds: [
        'audit-connector-remediation-resolved-connector-job-1',
        'audit-connector-remediation-replayed-connector-job-1',
      ],
      createdAt: '2026-05-25T12:13:00.000Z',
      errorClassLabel: '配置错误',
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      jobId: 'connector-job-1',
      reason: 'Jira 字段映射已修复',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
      replayJobStatus: 'queued',
      replayTriggered: true,
      status: 'replayed',
      targetSystem: 'jira',
      updatedAt: '2026-05-25T12:13:00.000Z',
    };
    client.rows.push([{ row_data: remediationRecord }], []);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T12:13:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.upsert('ws-1', 'connector_remediation_records', remediationRecord);

    expect(client.calls[1].sql).toContain('INSERT INTO connector_remediation_records');
    expect(client.calls[1].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector-remediation-connector-job-1-2026-05-25T12-13-00-000Z',
      'connector-job-1',
      'jira',
      'replayed',
      'fix_configuration',
      '配置错误',
      'JIRA_FIELD_MAPPING_INVALID',
      'ops-admin',
      true,
      'queued',
      remediationRecord,
      '2026-05-25T12:13:00.000Z',
      '2026-05-25T12:13:00.000Z',
    ]);
  });

  it('scopes list, get, upsert and delete by tenant and workspace', async () => {
    const client = new RecordingPostgresClient();
    const channel: Channel = {
      id: 'channel-sales',
      aiMode: '协作',
      members: 3,
      name: '中型客户转化',
      status: 'Active',
      summary: '销售机会频道',
      type: '领域型',
    };
    client.rows.push([{ row_data: channel }], [{ row_data: channel }], [{ row_data: channel }], [{ row_data: channel }]);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T12:00:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.list('ws-1', 'channels');
    await repository.get('ws-1', 'channels', channel.id);
    await repository.upsert('ws-1', 'channels', channel);
    await repository.delete('ws-1', 'channels', channel.id);

    expect(client.calls[0]).toMatchObject({
      params: ['tenant-acme', 'ws-1', 'channels'],
    });
    expect(client.calls[1]).toMatchObject({
      params: ['tenant-acme', 'ws-1', 'channels', 'channel-sales'],
    });
    expect(client.calls[2].sql).toContain('ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)');
    expect(client.calls[2].params).toEqual([
      'tenant-acme',
      'ws-1',
      'channels',
      'channel-sales',
      channel,
      '2026-05-25T12:00:00.000Z',
    ]);
    expect(client.calls[3].sql).toContain('DELETE FROM resource_rows');
    expect(client.calls[3].params).toEqual(['tenant-acme', 'ws-1', 'channels', 'channel-sales']);
  });

  it('seeds all resource rows, including generated read models, into Postgres resource_rows', async () => {
    const client = new RecordingPostgresClient();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T13:10:00.000Z');
    const database = buildResourceDatabaseFromSnapshot({
      now: '2026-05-25T13:10:00.000Z',
      snapshot,
      workspaceId: 'ws-seed',
    });

    const result = await seedPostgresResourceRows({
      client,
      database,
      now: '2026-05-25T13:11:00.000Z',
      tenantId: 'tenant-acme',
    });

    expect(result.tableCount).toBe(resourceTableNames.length);
    expect(result.rowCount).toBeGreaterThan(0);
    expect(client.calls[0].sql).toContain('INSERT INTO resource_rows');
    expect(client.calls.some((call) => call.params[2] === 'project_initiation_packages')).toBe(true);
    expect(client.calls.some((call) => call.params[2] === 'project_handoff_payloads')).toBe(true);
    expect(client.calls.every((call) => call.params[0] === 'tenant-acme' && call.params[1] === 'ws-seed')).toBe(true);
  });

  it('claims workflow outbox rows with tenant scope and skip-locked semantics', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'outbox-1',
            status: 'running',
          },
        },
      ],
      [],
    );

    const claimed = await claimPostgresWorkflowOutboxItems({
      client,
      limit: 10,
      now: '2026-05-25T12:00:00.000Z',
      tenantId: 'tenant-acme',
      workerId: 'worker-a',
      workspaceId: 'ws-1',
    });

    expect(claimed).toEqual([
      {
        claimedAt: '2026-05-25T12:00:00.000Z',
        claimedBy: 'worker-a',
        id: 'outbox-1',
        leaseExpiresAt: '2026-05-25T12:05:00.000Z',
        status: 'running',
      },
    ]);
    expect(client.calls[0].sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(client.calls[0].sql).toContain("row_data->>'status' = 'running'");
    expect(client.calls[0].sql).toContain("row_data->>'leaseExpiresAt'");
    expect(client.calls[0].sql).toContain("row_data->>'targetSystem'");
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"running\"'::jsonb");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      '2026-05-25T12:00:00.000Z',
      'worker-a',
      10,
      '2026-05-25T12:05:00.000Z',
      [],
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO workflow_outbox_items');
  });

  it('marks workflow outbox rows as dead-letter with failure context', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'outbox-1',
            status: 'dead_letter',
            lastErrorMessage: 'Jira 403',
          },
        },
      ],
      [],
    );

    const deadLetter = await markPostgresWorkflowOutboxDeadLetter({
      client,
      errorMessage: 'Jira 403',
      itemId: 'outbox-1',
      now: '2026-05-25T12:05:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(deadLetter).toMatchObject({
      id: 'outbox-1',
      status: 'dead_letter',
      lastErrorMessage: 'Jira 403',
    });
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"dead_letter\"'::jsonb");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'workflow_outbox_items',
      'outbox-1',
      'Jira 403',
      '2026-05-25T12:05:00.000Z',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO workflow_outbox_items');
  });

  it('marks workflow outbox failures with retry scheduling and max-attempt dead-letter handling', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'outbox-retry',
            status: 'failed',
            attempts: 1,
            maxAttempts: 3,
            nextAttemptAt: '2026-05-25T12:15:00.000Z',
            lastErrorMessage: 'Jira 429',
          },
        },
      ],
      [],
      [
        {
          row_data: {
            id: 'outbox-dead',
            status: 'dead_letter',
            attempts: 3,
            maxAttempts: 3,
            deadLetteredAt: '2026-05-25T12:10:00.000Z',
            lastErrorMessage: 'Jira 403',
            blockedReason: {
              code: 'max_attempts_exceeded',
              message: 'Jira 403',
            },
          },
        },
      ],
      [],
    );

    const retryable = await markPostgresWorkflowOutboxFailure({
      client,
      errorMessage: 'Jira 429',
      itemId: 'outbox-retry',
      now: '2026-05-25T12:10:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
    const exhausted = await markPostgresWorkflowOutboxFailure({
      client,
      errorMessage: 'Jira 403',
      itemId: 'outbox-dead',
      now: '2026-05-25T12:10:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(retryable).toMatchObject({
      id: 'outbox-retry',
      status: 'failed',
      attempts: 1,
      nextAttemptAt: '2026-05-25T12:15:00.000Z',
      lastErrorMessage: 'Jira 429',
    });
    expect(exhausted).toMatchObject({
      id: 'outbox-dead',
      status: 'dead_letter',
      attempts: 3,
      deadLetteredAt: '2026-05-25T12:10:00.000Z',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 403',
      },
    });
    expect(client.calls[0].sql).toContain("COALESCE((row_data->>'attempts')::int, 0) + 1");
    expect(client.calls[0].sql).toContain('FOR UPDATE');
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'workflow_outbox_items',
      'outbox-retry',
      'Jira 429',
      '2026-05-25T12:10:00.000Z',
      '2026-05-25T12:15:00.000Z',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO workflow_outbox_items');
    expect(client.calls[3].sql).toContain('INSERT INTO workflow_outbox_items');
  });

  it('replays failed or dead-letter workflow outbox rows as queued with operator context', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'outbox-replay',
            status: 'queued',
            attempts: 0,
            maxAttempts: 3,
            replayCount: 2,
            previousStatus: 'dead_letter',
            replayedAt: '2026-05-25T12:20:00.000Z',
            replayedBy: 'ops-admin',
            replayReason: 'Jira permission fixed',
            nextAttemptAt: '2026-05-25T12:20:00.000Z',
          },
        },
      ],
      [],
    );

    const replayed = await replayPostgresWorkflowOutboxItem({
      actor: 'ops-admin',
      client,
      itemId: 'outbox-replay',
      now: '2026-05-25T12:20:00.000Z',
      reason: 'Jira permission fixed',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(replayed).toMatchObject({
      attempts: 0,
      id: 'outbox-replay',
      nextAttemptAt: '2026-05-25T12:20:00.000Z',
      previousStatus: 'dead_letter',
      replayCount: 2,
      replayedBy: 'ops-admin',
      replayReason: 'Jira permission fixed',
      status: 'queued',
    });
    expect(client.calls[0].sql).toContain("row_data->>'status' IN ('failed', 'blocked', 'dead_letter')");
    expect(client.calls[0].sql).toContain("'replayCount', COALESCE((row_data->>'replayCount')::int, 0) + 1");
    expect(client.calls[0].sql).toContain("- 'deadLetteredAt'");
    expect(client.calls[0].sql).toContain("- 'blockedReason'");
    expect(client.calls[0].sql).toContain("- 'leaseExpiresAt'");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'workflow_outbox_items',
      'outbox-replay',
      'ops-admin',
      '2026-05-25T12:20:00.000Z',
      'Jira permission fixed',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO workflow_outbox_items');
  });

  it('claims connector jobs with tenant scope, retry schedule, and skip-locked leases', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'connector-job-jira',
            requestId: 'connector-request-jira',
            adapterPayloadId: 'handoff-payload-jira',
            targetSystem: 'jira',
            status: 'running',
            attempt: 1,
            maxAttempts: 3,
            idempotencyKey: 'jira:handoff-payload-jira',
            queuedAt: '2026-05-25T12:00:00.000Z',
            updatedAt: '2026-05-25T12:00:00.000Z',
            retryable: false,
          },
        },
      ],
      [],
    );

    const claimed = await claimPostgresConnectorJobs({
      client,
      limit: 5,
      now: '2026-05-25T12:20:00.000Z',
      tenantId: 'tenant-acme',
      workerId: 'connector-worker-a',
      workspaceId: 'ws-1',
    });

    expect(claimed).toEqual([
      {
        adapterPayloadId: 'handoff-payload-jira',
        attempt: 1,
        claimedAt: '2026-05-25T12:20:00.000Z',
        claimedBy: 'connector-worker-a',
        id: 'connector-job-jira',
        idempotencyKey: 'jira:handoff-payload-jira',
        leaseExpiresAt: '2026-05-25T12:25:00.000Z',
        maxAttempts: 3,
        queuedAt: '2026-05-25T12:00:00.000Z',
        requestId: 'connector-request-jira',
        retryable: false,
        status: 'running',
        targetSystem: 'jira',
        updatedAt: '2026-05-25T12:00:00.000Z',
      },
    ]);
    expect(client.calls[0].sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(client.calls[0].sql).toContain("table_name = 'connector_jobs'");
    expect(client.calls[0].sql).toContain("row_data->>'status' = 'running'");
    expect(client.calls[0].sql).toContain("row_data->>'nextRunAt'");
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"running\"'::jsonb");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      '2026-05-25T12:20:00.000Z',
      'connector-worker-a',
      5,
      '2026-05-25T12:25:00.000Z',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO connector_jobs');
  });

  it('marks connector job failures with retry scheduling and max-attempt dead-letter handling', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'connector-job-retry',
            status: 'failed',
            attempt: 2,
            maxAttempts: 3,
            retryable: true,
            nextRunAt: '2026-05-25T12:35:00.000Z',
            lastErrorCode: 'JIRA_RATE_LIMITED',
            lastErrorMessage: 'Jira 429',
          },
        },
      ],
      [],
      [
        {
          row_data: {
            id: 'connector-job-dead',
            status: 'dead_letter',
            attempt: 3,
            maxAttempts: 3,
            retryable: false,
            deadLetteredAt: '2026-05-25T12:30:00.000Z',
            lastErrorCode: 'JIRA_FORBIDDEN',
            lastErrorMessage: 'Jira 403',
            blockedReason: {
              code: 'max_attempts_exceeded',
              message: 'Jira 403',
            },
          },
        },
      ],
      [],
    );

    const retryable = await markPostgresConnectorJobFailure({
      client,
      errorCode: 'JIRA_RATE_LIMITED',
      errorMessage: 'Jira 429',
      jobId: 'connector-job-retry',
      now: '2026-05-25T12:30:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
    const exhausted = await markPostgresConnectorJobFailure({
      client,
      errorCode: 'JIRA_FORBIDDEN',
      errorMessage: 'Jira 403',
      jobId: 'connector-job-dead',
      now: '2026-05-25T12:30:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(retryable).toMatchObject({
      id: 'connector-job-retry',
      status: 'failed',
      attempt: 2,
      retryable: true,
      nextRunAt: '2026-05-25T12:35:00.000Z',
      lastErrorCode: 'JIRA_RATE_LIMITED',
      lastErrorMessage: 'Jira 429',
    });
    expect(exhausted).toMatchObject({
      id: 'connector-job-dead',
      status: 'dead_letter',
      attempt: 3,
      retryable: false,
      deadLetteredAt: '2026-05-25T12:30:00.000Z',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 403',
      },
    });
    expect(client.calls[0].sql).toContain("COALESCE((row_data->>'attempt')::int, 1) AS current_attempt");
    expect(client.calls[0].sql).toContain('FOR UPDATE');
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector_jobs',
      'connector-job-retry',
      'JIRA_RATE_LIMITED',
      'Jira 429',
      '2026-05-25T12:30:00.000Z',
      '2026-05-25T12:35:00.000Z',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO connector_jobs');
    expect(client.calls[3].sql).toContain('INSERT INTO connector_jobs');
  });

  it('marks connector jobs as dead-letter with explicit operator context', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'connector-job-operator-dead',
            status: 'dead_letter',
            lastErrorCode: 'FIELD_MAPPING_INVALID',
            lastErrorMessage: 'Jira 字段映射缺失 assignee',
            deadLetteredAt: '2026-05-25T12:40:00.000Z',
            blockedReason: {
              code: 'manual_dead_letter',
              message: 'Jira 字段映射缺失 assignee',
            },
          },
        },
      ],
      [],
    );

    const deadLetter = await markPostgresConnectorJobDeadLetter({
      client,
      errorCode: 'FIELD_MAPPING_INVALID',
      errorMessage: 'Jira 字段映射缺失 assignee',
      jobId: 'connector-job-operator-dead',
      now: '2026-05-25T12:40:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(deadLetter).toMatchObject({
      id: 'connector-job-operator-dead',
      status: 'dead_letter',
      lastErrorCode: 'FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      blockedReason: {
        code: 'manual_dead_letter',
        message: 'Jira 字段映射缺失 assignee',
      },
    });
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"dead_letter\"'::jsonb");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector_jobs',
      'connector-job-operator-dead',
      'FIELD_MAPPING_INVALID',
      'Jira 字段映射缺失 assignee',
      '2026-05-25T12:40:00.000Z',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO connector_jobs');
  });

  it('replays failed or dead-letter connector jobs as queued with operator context', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'connector-job-replay',
            requestId: 'connector-request-jira',
            adapterPayloadId: 'handoff-payload-jira',
            targetSystem: 'jira',
            status: 'queued',
            attempt: 1,
            maxAttempts: 3,
            idempotencyKey: 'jira:handoff-payload-jira',
            queuedAt: '2026-05-25T12:00:00.000Z',
            updatedAt: '2026-05-25T12:45:00.000Z',
            nextRunAt: '2026-05-25T12:45:00.000Z',
            retryable: false,
            previousStatus: 'dead_letter',
            replayCount: 1,
            replayedAt: '2026-05-25T12:45:00.000Z',
            replayedBy: 'ops-admin',
            replayReason: 'Jira field mapping fixed',
          },
        },
      ],
      [],
    );

    const replayed = await replayPostgresConnectorJob({
      actor: 'ops-admin',
      client,
      jobId: 'connector-job-replay',
      now: '2026-05-25T12:45:00.000Z',
      reason: 'Jira field mapping fixed',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(replayed).toMatchObject({
      attempt: 1,
      id: 'connector-job-replay',
      nextRunAt: '2026-05-25T12:45:00.000Z',
      previousStatus: 'dead_letter',
      replayCount: 1,
      replayedBy: 'ops-admin',
      replayReason: 'Jira field mapping fixed',
      retryable: false,
      status: 'queued',
    });
    expect(client.calls[0].sql).toContain("row_data->>'status' IN ('failed', 'blocked', 'dead_letter')");
    expect(client.calls[0].sql).toContain("'replayCount', COALESCE((row_data->>'replayCount')::int, 0) + 1");
    expect(client.calls[0].sql).toContain("- 'deadLetteredAt'");
    expect(client.calls[0].sql).toContain("- 'blockedReason'");
    expect(client.calls[0].sql).toContain("- 'leaseExpiresAt'");
    expect(client.calls[0].sql).toContain("- 'lastErrorCode'");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'connector_jobs',
      'connector-job-replay',
      'ops-admin',
      '2026-05-25T12:45:00.000Z',
      'Jira field mapping fixed',
    ]);
    expect(client.calls[1].sql).toContain('INSERT INTO connector_jobs');
  });
});

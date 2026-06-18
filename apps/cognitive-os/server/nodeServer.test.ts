import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createActionApprovalOutboxItem } from '../src/domain/workflowOutbox';
import { startCognitiveOsServer, type CognitiveOsServerRuntime } from './nodeServer';
import type { PostgresMigrationNodeClient } from './postgresMigrationNodeService';
import { MemoryWorkspaceStore } from './workspaceStore';

const runtimes: CognitiveOsServerRuntime[] = [];
const auxiliaryServers: Array<{ close: () => Promise<void> }> = [];
const temporaryDirectories: string[] = [];

const waitFor = async (predicate: () => Promise<boolean>, timeoutMs = 500) => {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (await predicate()) {
      return;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  }

  throw new Error('Timed out waiting for predicate');
};

afterEach(async () => {
  await Promise.all(runtimes.splice(0).map((runtime) => runtime.close()));
  await Promise.all(auxiliaryServers.splice(0).map((runtime) => runtime.close()));
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })));
  vi.unstubAllEnvs();
});

const createTemporaryResourceDatabaseFile = async () => {
  const directory = await mkdtemp(join(tmpdir(), 'cognitive-os-node-resource-db-'));
  temporaryDirectories.push(directory);

  return join(directory, 'resources.json');
};

const startKnowledgeIntegrationEndpoint = async () => {
  const received: Array<{ body: unknown; headers: Record<string, string | string[] | undefined>; url?: string }> = [];
  const server = createHttpServer((request, response) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      const bodyText = Buffer.concat(chunks).toString('utf8');
      received.push({
        body: bodyText ? JSON.parse(bodyText) : undefined,
        headers: request.headers,
        url: request.url,
      });
      response.statusCode = request.url === '/api/integrations/knowledge/query' ? 200 : 404;
      response.setHeader('content-type', 'application/json');
      response.end(
        JSON.stringify({
          answer: {
            citations: ['knowledge:item:node-gateway'],
            text: 'Node runtime knowledge gateway is configured.',
          },
        }),
      );
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();

  if (!address || typeof address === 'string') {
    throw new Error('Knowledge integration test server did not open a TCP port');
  }

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  auxiliaryServers.push({ close });

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    received,
  };
};

class RecordingPostgresNodeClient implements PostgresMigrationNodeClient {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  closed = false;
  rows: unknown[][] = [];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: (this.rows.shift() ?? []) as Row[],
    };
  }

  async end() {
    this.closed = true;
  }
}

describe('cognitive os node server', () => {
  it('binds to the configured host for LAN or production ingress', async () => {
    vi.stubEnv('HOST', '0.0.0.0');

    const runtime = await startCognitiveOsServer({
      port: 0,
      store: new MemoryWorkspaceStore(),
    });
    runtimes.push(runtime);

    const address = runtime.server.address();

    expect(runtime.host).toBe('0.0.0.0');
    expect(address && typeof address !== 'string' ? address.address : undefined).toBe('0.0.0.0');
  });

  it('applies configured CORS origins at the node server boundary', async () => {
    vi.stubEnv('COGNITIVE_OS_ALLOWED_ORIGINS', 'http://192.168.1.8:5173,https://signalhub.example.com');

    const runtime = await startCognitiveOsServer({
      host: '127.0.0.1',
      port: 0,
      store: new MemoryWorkspaceStore(),
    });
    runtimes.push(runtime);

    const baseUrl = `http://127.0.0.1:${runtime.port}`;
    const allowed = await fetch(`${baseUrl}/api/health`, {
      headers: {
        Origin: 'http://192.168.1.8:5173',
      },
    });
    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: {
        Origin: 'http://10.0.0.21:5173',
      },
    });

    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://192.168.1.8:5173');
    expect(allowed.headers.get('vary')).toContain('Origin');
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('can run the backend worker on an interval', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-interval-worker': {
          ...snapshot,
          workflowOutboxItems: [
            createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z'),
          ],
        },
      },
      now: () => '2026-05-21T12:05:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      store,
      workerIntervalMs: 10,
      now: () => '2026-05-21T12:05:00.000Z',
    });
    runtimes.push(runtime);

    await waitFor(async () => {
      const reloaded = await store.getSnapshot('ws-interval-worker');

      return reloaded.workflowOutboxItems[0]?.status === 'succeeded';
    });

    const reloaded = await store.getSnapshot('ws-interval-worker');
    expect(reloaded.workflowOutboxWorkerRuns[0]).toMatchObject({
      triggeredBy: 'backend-interval-worker',
    });
  });

  it('can serve resource routes from the memory resource database runtime mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-db': snapshot,
      },
      now: () => '2026-05-21T12:00:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      store,
      resourceRepositoryMode: 'memory-resource-db',
      now: () => '2026-05-21T12:05:00.000Z',
    });
    runtimes.push(runtime);

    const baseUrl = `http://127.0.0.1:${runtime.port}`;
    const listResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resources/channels`);
    const listedChannels = (await listResponse.json()) as Array<{ id: string; name: string }>;

    expect(listResponse.status).toBe(200);
    expect(listedChannels.map((item) => item.id)).toContain(channel.id);

    const mutationResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resource-mutations/run-batch`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        id: 'resource-db-runtime-channel-update',
        idempotencyKey: 'resource-db-runtime:channel-sales:update',
        operation: 'node_runtime_resource_database_update',
        startedAt: '2026-05-21T12:05:00.000Z',
        steps: [
          {
            id: 'patch-channel-name',
            operation: 'patch',
            tableName: 'channels',
            resourceId: channel.id,
            patch: {
              name: '资源数据库运行时频道',
            },
          },
        ],
      }),
    });
    const mutationBody = (await mutationResponse.json()) as { receipt?: { status: string } };

    expect(mutationResponse.status).toBe(200);
    expect(mutationBody.receipt).toMatchObject({ status: 'succeeded' });

    const detailResponse = await fetch(`${baseUrl}/api/workspaces/ws-resource-db/resources/channels/${channel.id}`);
    const updatedChannel = (await detailResponse.json()) as { id: string; name: string };

    expect(detailResponse.status).toBe(200);
    expect(updatedChannel).toMatchObject({
      id: channel.id,
      name: '资源数据库运行时频道',
    });

    const snapshotAfterMutation = await store.getSnapshot('ws-resource-db');
    expect(snapshotAfterMutation.channels.find((item) => item.id === channel.id)?.name).toBe(channel.name);
  });

  it('passes enterprise access config into the node backend service', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:05:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-node-rbac': snapshot,
      },
      now: () => '2026-05-25T20:05:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-node-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: channel.id,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-node-rbac',
          },
        ],
      },
      port: 0,
      store,
      now: () => '2026-05-25T20:05:00.000Z',
    });
    runtimes.push(runtime);
    const baseUrl = `http://127.0.0.1:${runtime.port}`;

    const denied = await fetch(`${baseUrl}/api/workspaces/ws-node-rbac/resources/channels/${channel.id}`);
    const allowed = await fetch(`${baseUrl}/api/workspaces/ws-node-rbac/resources/channels/${channel.id}`, {
      headers: {
        'x-cognitive-os-actor': 'user-channel-admin',
      },
    });
    const deniedBody = (await denied.json()) as { authorizationDecision?: { action: string } };
    const allowedBody = (await allowed.json()) as { id: string };

    expect(denied.status).toBe(403);
    expect(deniedBody.authorizationDecision).toMatchObject({
      action: 'channel.read',
    });
    expect(allowed.status).toBe(200);
    expect(allowedBody.id).toBe(channel.id);
  });

  it('filters audit export by actor action target type and created time range', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:05:00.000Z');
    snapshot.auditEvents = [
      {
        id: 'audit-jira-status-callback',
        action: 'project_management.status_callback_received',
        actor: 'Jira Polling Worker',
        createdAt: '2026-05-25T20:10:00.000Z',
        summary: 'Jira 回写状态。',
        targetId: 'handoff-jira',
        targetType: 'ProjectHandoffPayload',
      },
      {
        id: 'audit-scanner-policy',
        action: 'external_source.policy_blocked',
        actor: '合规管理员',
        createdAt: '2026-05-25T20:20:00.000Z',
        summary: '阻断扫描源。',
        targetId: 'source-risky',
        targetType: 'ExternalInformationSource',
      },
    ];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-audit-export-filter': snapshot,
      },
      now: () => '2026-05-25T20:30:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      resourceRepositoryMode: 'memory-resource-db',
      store,
      now: () => '2026-05-25T20:30:00.000Z',
    });
    runtimes.push(runtime);
    const baseUrl = `http://127.0.0.1:${runtime.port}`;

    const response = await fetch(
      `${baseUrl}/api/workspaces/ws-audit-export-filter/audit/export?actor=jira&action=project_management.status_callback_received&targetType=ProjectHandoffPayload&from=2026-05-25T20:00:00.000Z&to=2026-05-25T20:15:00.000Z`,
    );
    const body = (await response.json()) as { events?: Array<{ id: string }> };

    expect(response.status).toBe(200);
    expect(body.events?.map((event) => event.id)).toEqual(['audit-jira-status-callback']);
  });

  it('persists resource database runtime state across node server restarts', async () => {
    const resourceDatabaseFile = await createTemporaryResourceDatabaseFile();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-file': snapshot,
      },
      now: () => '2026-05-21T12:00:00.000Z',
    });

    const firstRuntime = await startCognitiveOsServer({
      port: 0,
      store,
      resourceDatabaseFile,
      resourceRepositoryMode: 'memory-resource-db',
      now: () => '2026-05-21T12:05:00.000Z',
    });
    const firstBaseUrl = `http://127.0.0.1:${firstRuntime.port}`;
    const mutationResponse = await fetch(
      `${firstBaseUrl}/api/workspaces/ws-resource-file/resource-mutations/run-batch`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          id: 'resource-file-runtime-channel-update',
          idempotencyKey: 'resource-file-runtime:channel-sales:update',
          operation: 'node_runtime_resource_database_file_update',
          startedAt: '2026-05-21T12:05:00.000Z',
          steps: [
            {
              id: 'patch-channel-summary',
              operation: 'patch',
              tableName: 'channels',
              resourceId: channel.id,
              patch: {
                summary: '文件资源数据库在服务重启后仍保留频道变更。',
              },
            },
          ],
        }),
      },
    );
    expect(mutationResponse.status).toBe(200);
    await firstRuntime.close();

    const secondRuntime = await startCognitiveOsServer({
      port: 0,
      store,
      resourceDatabaseFile,
      resourceRepositoryMode: 'memory-resource-db',
      now: () => '2026-05-21T12:10:00.000Z',
    });
    runtimes.push(secondRuntime);

    const detailResponse = await fetch(
      `http://127.0.0.1:${secondRuntime.port}/api/workspaces/ws-resource-file/resources/channels/${channel.id}`,
    );
    const updatedChannel = (await detailResponse.json()) as { id: string; summary: string };
    const snapshotAfterRestart = await store.getSnapshot('ws-resource-file');

    expect(detailResponse.status).toBe(200);
    expect(updatedChannel).toMatchObject({
      id: channel.id,
      summary: '文件资源数据库在服务重启后仍保留频道变更。',
    });
    expect(snapshotAfterRestart.channels.find((item) => item.id === channel.id)?.summary).toBe(channel.summary);
  });

  it('wires knowledge integration environment config into the node backend service', async () => {
    const knowledgeEndpoint = await startKnowledgeIntegrationEndpoint();
    vi.stubEnv('COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL', knowledgeEndpoint.baseUrl);
    vi.stubEnv('COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID', 'node-knowledge-gateway');
    vi.stubEnv('COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES', 'viewer,knowledge_reader');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-node-knowledge-query': snapshot,
      },
      now: () => '2026-05-23T11:00:00.000Z',
    });

    const runtime = await startCognitiveOsServer({
      port: 0,
      store,
      now: () => '2026-05-23T11:08:00.000Z',
    });
    runtimes.push(runtime);
    const response = await fetch(`http://127.0.0.1:${runtime.port}/api/workspaces/ws-node-knowledge-query/knowledge-integration/query`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        actorId: 'user-sales-member',
        channelId: 'channel-sales',
        maxItems: 8,
        mode: 'both',
        query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
      }),
    });
    const body = (await response.json()) as {
      auditEvent?: { action: string };
      interactionRecord?: { id: string; status: string };
      result?: { answer?: { citations?: string[] } };
    };
    const snapshotAfterQuery = await store.getSnapshot('ws-node-knowledge-query');

    expect(response.status).toBe(200);
    expect(knowledgeEndpoint.received[0]).toMatchObject({
      body: {
        maxItems: 8,
        mode: 'both',
        query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
      },
      url: '/api/integrations/knowledge/query',
    });
    expect(knowledgeEndpoint.received[0]?.headers['x-user-id']).toBe('node-knowledge-gateway');
    expect(knowledgeEndpoint.received[0]?.headers['x-user-roles']).toBe('viewer,knowledge_reader');
    expect(body.auditEvent).toMatchObject({ action: 'knowledge.query_requested' });
    expect(body.result?.answer?.citations).toEqual(['knowledge:item:node-gateway']);
    expect(body.interactionRecord).toMatchObject({
      status: 'synced',
    });
    expect(snapshotAfterQuery.knowledgeInteractionRecords[0]).toMatchObject({
      id: body.interactionRecord?.id,
      status: 'synced',
    });
  });

  it('can serve resource routes from the Postgres repository runtime mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const postgresClient = new RecordingPostgresNodeClient();
    postgresClient.rows.push([{ row_data: channel }]);
    const connectedUrls: string[] = [];

    const runtime = await startCognitiveOsServer({
      connectPostgresClient: async (databaseUrl) => {
        connectedUrls.push(databaseUrl);

        return postgresClient;
      },
      databaseUrl: 'postgres://cognitive-os.local/test',
      port: 0,
      postgresTenantId: 'tenant-acme',
      resourceRepositoryMode: 'postgres',
    });

    const response = await fetch(`http://127.0.0.1:${runtime.port}/api/workspaces/ws-postgres/resources/channels`);
    const body = (await response.json()) as Array<{ id: string; name: string }>;

    expect(response.status).toBe(200);
    expect(body).toEqual([
      expect.objectContaining({
        id: channel.id,
        name: channel.name,
      }),
    ]);
    expect(connectedUrls).toEqual(['postgres://cognitive-os.local/test']);
    expect(postgresClient.calls[0]).toMatchObject({
      params: ['tenant-acme', 'ws-postgres', 'channels'],
    });

    await runtime.close();
    expect(postgresClient.closed).toBe(true);
  });
});

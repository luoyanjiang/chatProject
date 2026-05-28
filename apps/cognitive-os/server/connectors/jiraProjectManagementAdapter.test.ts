import { describe, expect, it } from 'vitest';
import {
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
} from '../../src/domain/selectors';
import type { IdeaRecord, ProjectManagementConnectorRequest } from '../../src/domain/types';
import {
  mapJiraIssueWebhookToProjectManagementStatusCallback,
  mapJiraIssueUpdateToProjectManagementStatusCallback,
  pollJiraProjectManagementStatusCallbacks,
  runJiraProjectManagementAdapter,
  validateJiraProjectManagementAdapterConfig,
} from './jiraProjectManagementAdapter';

const idea: IdeaRecord = {
  id: 'idea-roi',
  title: '行业化 ROI 证明材料',
  status: 'Researched',
  summary: '帮助中型客户 champion 完成内部预算审批。',
  sourceChannelId: 'channel-sales',
  relatedTopicIds: ['topic-roi-proof'],
  evidence: [
    { id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 },
    { id: 'ev-2', label: '历史案例显示 ROI 材料缩短销售周期', strength: 0.7 },
  ],
  assumptions: [
    { id: 'asm-1', label: 'champion 会使用材料推进预算审批', status: 'supported' },
    { id: 'asm-2', label: '销售能稳定记录审批结果', status: 'unverified' },
  ],
  successMetrics: ['预算审批阶段推进率', '销售周期'],
  risks: ['客户不信任 ROI 假设'],
  knowledgeLinks: ['knowledge-budget-approval'],
  productType: '运营实验型',
};

const buildJiraRequest = (): ProjectManagementConnectorRequest => {
  const projectPackage = {
    ...buildProjectInitiationPackage(idea),
    status: 'approved' as const,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'jira');

  return buildProjectManagementConnectorRequest(adapterPayload);
};

describe('Jira project management adapter', () => {
  it('validates Jira Cloud configuration through createmeta with basic auth', async () => {
    const requests: Array<{ url: string; method: string; headers?: HeadersInit }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        method: init?.method ?? 'GET',
        headers: init?.headers,
      });

      return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const validation = await validateJiraProjectManagementAdapterConfig({
      apiToken: 'jira-token',
      authMode: 'api_token',
      baseUrl: 'https://acme.atlassian.net/',
      deploymentKind: 'cloud',
      email: 'ops@example.com',
      fetchFn,
      now: () => '2026-05-25T09:00:00.000Z',
      projectKey: 'COPS',
    });

    expect(validation).toMatchObject({
      checkedAt: '2026-05-25T09:00:00.000Z',
      deploymentKind: 'cloud',
      missingFields: [],
      status: 'ready',
      targetSystem: 'jira',
      validationUrl:
        'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    });
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'GET',
        url: 'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
      }),
    ]);
    expect((requests[0].headers as Record<string, string>).authorization).toBe(
      `Basic ${Buffer.from('ops@example.com:jira-token').toString('base64')}`,
    );
  });

  it('validates Jira Data Center configuration through createmeta with PAT auth', async () => {
    const requests: Array<{ url: string; headers?: HeadersInit }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        headers: init?.headers,
      });

      return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const validation = await validateJiraProjectManagementAdapterConfig({
      authMode: 'pat',
      baseUrl: 'https://jira.internal',
      deploymentKind: 'data_center',
      fetchFn,
      now: () => '2026-05-25T09:05:00.000Z',
      personalAccessToken: 'pat-token',
      projectKey: 'COPS',
    });

    expect(validation).toMatchObject({
      checkedAt: '2026-05-25T09:05:00.000Z',
      deploymentKind: 'data_center',
      status: 'ready',
      validationUrl:
        'https://jira.internal/rest/api/2/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    });
    expect((requests[0].headers as Record<string, string>).authorization).toBe('Bearer pat-token');
  });

  it('validates Jira Cloud OAuth app configuration through the Atlassian cloudId gateway', async () => {
    const requests: Array<{ url: string; headers?: HeadersInit }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        headers: init?.headers,
      });

      return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const validation = await validateJiraProjectManagementAdapterConfig({
      authMode: 'oauth_app',
      bearerToken: 'oauth-token',
      cloudId: 'cloud-123',
      deploymentKind: 'cloud',
      fetchFn,
      now: () => '2026-05-25T09:06:00.000Z',
      projectKey: 'COPS',
    });

    expect(validation).toMatchObject({
      checkedAt: '2026-05-25T09:06:00.000Z',
      deploymentKind: 'cloud',
      status: 'ready',
      validationUrl:
        'https://api.atlassian.com/ex/jira/cloud-123/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    });
    expect((requests[0].headers as Record<string, string>).authorization).toBe('Bearer oauth-token');
  });

  it('fails validation when Jira createmeta does not expose configured custom fields', async () => {
    const validation = await validateJiraProjectManagementAdapterConfig({
      apiToken: 'jira-token',
      authMode: 'api_token',
      baseUrl: 'https://acme.atlassian.net',
      deploymentKind: 'cloud',
      email: 'ops@example.com',
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            projects: [
              {
                key: 'COPS',
                issuetypes: [
                  {
                    name: 'Epic',
                    fields: {
                      description: {},
                      summary: {},
                    },
                  },
                  {
                    name: 'Task',
                    fields: {
                      description: {},
                      summary: {},
                    },
                  },
                ],
              },
            ],
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        ),
      fieldMap: {
        epicName: 'customfield_10011',
        sourceId: 'customfield_10012',
      },
      now: () => '2026-05-25T09:08:00.000Z',
      projectKey: 'COPS',
    });

    expect(validation).toMatchObject({
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      errorMessage: 'Jira createmeta is missing configured fields: customfield_10011, customfield_10012.',
      missingFields: ['customfield_10011', 'customfield_10012'],
      repairActions: [
        '在 Jira 项目字段配置中确认 customfield_10011, customfield_10012 已对 Epic/Task 可见。',
        '更新 Jira fieldMap 或 issueTypeMap 后重新运行 createmeta 校验。',
      ],
      status: 'failed',
    });
  });

  it('creates a Cloud epic, child issues, and document references with ADF descriptions', async () => {
    const request = buildJiraRequest();
    const createdBodies: unknown[] = [];
    let issueIndex = 0;
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input);

      if (url.includes('/createmeta')) {
        return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }

      createdBodies.push(JSON.parse(String(init?.body)));
      issueIndex += 1;

      return new Response(
        JSON.stringify({
          id: `1000${issueIndex}`,
          key: issueIndex === 1 ? 'COPS-1' : `COPS-${issueIndex}`,
        }),
        {
          status: 201,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const receipt = await runJiraProjectManagementAdapter(request, {
      apiToken: 'jira-token',
      authMode: 'api_token',
      baseUrl: 'https://acme.atlassian.net',
      deploymentKind: 'cloud',
      email: 'ops@example.com',
      fetchFn,
      now: () => '2026-05-25T09:10:00.000Z',
      projectKey: 'COPS',
    });

    expect(receipt).toMatchObject({
      status: 'accepted',
      submittedAt: '2026-05-25T09:10:00.000Z',
      externalProjectId: 'COPS-1',
    });
    expect(receipt.externalItemIds).toHaveLength(request.body.items.length);
    expect(receipt.externalDocumentIds).toHaveLength(request.body.documents.length);
    expect(createdBodies[0]).toMatchObject({
      fields: {
        issuetype: { name: 'Epic' },
        project: { key: 'COPS' },
        summary: request.body.project.name,
      },
    });
    expect((createdBodies[0] as { fields: { description: { type: string } } }).fields.description.type).toBe('doc');
    expect(createdBodies[1]).toMatchObject({
      fields: {
        issuetype: { name: 'Task' },
        parent: { key: 'COPS-1' },
        project: { key: 'COPS' },
      },
    });
  });

  it('blocks Jira project creation before POST when createmeta misses configured custom fields', async () => {
    const request = buildJiraRequest();
    const requests: Array<{ url: string; method: string }> = [];
    const receipt = await runJiraProjectManagementAdapter(request, {
      apiToken: 'jira-token',
      authMode: 'api_token',
      baseUrl: 'https://acme.atlassian.net',
      deploymentKind: 'cloud',
      email: 'ops@example.com',
      fetchFn: async (input, init) => {
        requests.push({
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return new Response(
          JSON.stringify({
            projects: [
              {
                key: 'COPS',
                issuetypes: [
                  {
                    name: 'Epic',
                    fields: {
                      summary: {},
                    },
                  },
                ],
              },
            ],
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        );
      },
      fieldMap: {
        sourceId: 'customfield_10012',
      },
      now: () => '2026-05-25T09:12:00.000Z',
      projectKey: 'COPS',
    });

    expect(receipt).toMatchObject({
      status: 'blocked',
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      errorMessage: 'Jira createmeta is missing configured fields: customfield_10012.',
    });
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('GET');
  });

  it('classifies Jira authorization, mapping, rate-limit, and transient failures', async () => {
    const request = buildJiraRequest();
    const makeReceiptForStatus = (status: number, retryAfter?: string) =>
      runJiraProjectManagementAdapter(request, {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn: async () =>
          new Response(JSON.stringify({ errorMessages: [`HTTP ${status}`] }), {
            status,
            headers: {
              'content-type': 'application/json',
              ...(retryAfter ? { 'retry-after': retryAfter } : {}),
            },
          }),
        now: () => '2026-05-25T09:15:00.000Z',
        projectKey: 'COPS',
      });

    await expect(makeReceiptForStatus(400)).resolves.toMatchObject({
      status: 'failed',
      errorCode: 'JIRA_FIELD_MAPPING_ERROR',
      retryAfterSeconds: undefined,
    });
    await expect(makeReceiptForStatus(401)).resolves.toMatchObject({
      status: 'blocked',
      errorCode: 'JIRA_AUTHORIZATION_BLOCKED',
    });
    await expect(makeReceiptForStatus(404)).resolves.toMatchObject({
      status: 'blocked',
      errorCode: 'JIRA_CONFIGURATION_NOT_FOUND',
    });
    await expect(makeReceiptForStatus(429, '90')).resolves.toMatchObject({
      status: 'failed',
      errorCode: 'JIRA_RATE_LIMITED',
      retryAfterSeconds: 90,
    });
    await expect(makeReceiptForStatus(503)).resolves.toMatchObject({
      status: 'failed',
      errorCode: 'JIRA_TRANSIENT_ERROR',
      retryAfterSeconds: 300,
    });
  });

  it('resumes a partial Jira receipt without recreating existing issues', async () => {
    const request = buildJiraRequest();
    const alreadyCreatedItem = request.body.items[0];
    const calls: Array<{ body?: { fields?: { parent?: { key?: string }; summary?: string } }; url: string }> = [];
    let createdIndex = 20;
    const receipt = await runJiraProjectManagementAdapter(request, {
      apiToken: 'jira-token',
      authMode: 'api_token',
      baseUrl: 'https://acme.atlassian.net',
      deploymentKind: 'cloud',
      email: 'ops@example.com',
      fetchFn: async (input, init) => {
        calls.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          url: String(input),
        });

        if (String(input).includes('/createmeta')) {
          return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }

        createdIndex += 1;

        return new Response(JSON.stringify({ id: `jira-${createdIndex}`, key: `COPS-${createdIndex}` }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        });
      },
      now: () => '2026-05-25T09:18:00.000Z',
      projectKey: 'COPS',
      resumeReceipt: {
        adapterPayloadId: request.adapterPayloadId,
        attempt: 1,
        externalDocumentIds: request.body.documents.map((document) => ({
          externalId: `COPS-1:description:${document.externalKey}`,
          externalKey: document.externalKey,
        })),
        externalItemIds: [
          {
            externalId: 'COPS-2',
            externalKey: alreadyCreatedItem.externalKey,
          },
        ],
        externalProjectId: 'COPS-1',
        id: `receipt-${request.id}`,
        idempotencyKey: request.idempotencyKey,
        requestId: request.id,
        status: 'failed',
        submittedAt: '2026-05-25T09:16:00.000Z',
        targetSystem: 'jira',
      },
    });

    const issueCreateCalls = calls.filter((call) => call.url.endsWith('/issue'));

    expect(receipt).toMatchObject({
      externalItemIds: expect.arrayContaining([
        {
          externalId: 'COPS-2',
          externalKey: alreadyCreatedItem.externalKey,
        },
      ]),
      externalProjectId: 'COPS-1',
      status: 'accepted',
    });
    expect(issueCreateCalls).toHaveLength(request.body.items.length - 1);
    expect(issueCreateCalls.map((call) => call.body?.fields?.summary)).not.toContain(alreadyCreatedItem.title);
    expect(issueCreateCalls.every((call) => call.body?.fields?.parent?.key === 'COPS-1')).toBe(true);
  });

  it('maps Jira issue updates into the project management status callback model', () => {
    const callback = mapJiraIssueUpdateToProjectManagementStatusCallback({
      externalProjectId: 'COPS-1',
      issueKey: 'COPS-3',
      projectPackageId: 'pip-idea-roi',
      statusCategory: 'Done',
      targetSystem: 'jira',
      updatedAt: '2026-05-25T09:20:00.000Z',
      workItemExternalKey: 'task-define-roi',
    });

    expect(callback).toEqual({
      id: 'jira-status-COPS-3-2026-05-25T09-20-00-000Z',
      targetSystem: 'jira',
      projectPackageId: 'pip-idea-roi',
      externalProjectId: 'COPS-1',
      status: 'measuring',
      summary: 'Jira issue COPS-3 changed to Done.',
      occurredAt: '2026-05-25T09:20:00.000Z',
      externalItemStatuses: [
        {
          externalKey: 'task-define-roi',
          externalId: 'COPS-3',
          status: 'done',
        },
      ],
    });
  });

  it('maps Jira issue webhook payloads into project management status callbacks', () => {
    const callback = mapJiraIssueWebhookToProjectManagementStatusCallback({
      externalProjectId: 'COPS-1',
      payload: {
        webhookEvent: 'jira:issue_updated',
        timestamp: Date.parse('2026-05-25T10:30:00.000Z'),
        issue: {
          key: 'COPS-5',
          fields: {
            customfield_12000: 'work-order-idea-roi-3',
            status: {
              name: 'Done',
              statusCategory: {
                name: 'Done',
              },
            },
            updated: '2026-05-25T10:29:30.000Z',
          },
        },
      },
      projectPackageId: 'pip-idea-roi',
      sourceIdField: 'customfield_12000',
    });

    expect(callback).toEqual({
      id: 'jira-status-COPS-5-2026-05-25T10-29-30-000Z',
      targetSystem: 'jira',
      projectPackageId: 'pip-idea-roi',
      externalProjectId: 'COPS-1',
      status: 'measuring',
      summary: 'Jira issue COPS-5 changed to Done.',
      occurredAt: '2026-05-25T10:29:30.000Z',
      externalItemStatuses: [
        {
          externalKey: 'work-order-idea-roi-3',
          externalId: 'COPS-5',
          status: 'done',
        },
      ],
    });
  });

  it('polls Jira updated issues into project management status callbacks with JQL fallback', async () => {
    const requests: Array<{ url: string; method: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        method: init?.method ?? 'GET',
        url: String(input),
      });

      return new Response(
        JSON.stringify({
          issues: [
            {
              key: 'COPS-3',
              fields: {
                customfield_12000: 'work-order-idea-roi-1',
                status: {
                  statusCategory: {
                    name: 'Done',
                  },
                },
                updated: '2026-05-25T10:20:00.000Z',
              },
            },
            {
              key: 'COPS-4',
              fields: {
                customfield_12000: 'work-order-idea-roi-2',
                status: {
                  statusCategory: {
                    name: 'In Progress',
                  },
                },
                updated: '2026-05-25T10:25:00.000Z',
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      );
    };

    const callbacks = await pollJiraProjectManagementStatusCallbacks({
      config: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn,
        fieldMap: {
          sourceId: 'customfield_12000',
        },
        projectKey: 'COPS',
      },
      externalProjectId: 'COPS-1',
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      projectPackageId: 'pip-idea-roi',
    });

    expect(decodeURIComponent(requests[0].url)).toContain(
      'jql=project = COPS AND labels in ("cognitive-os") AND updated >= "2026-05-25T09:00:00.000Z"',
    );
    expect(decodeURIComponent(requests[0].url)).toContain('fields=key,updated,status,customfield_12000');
    expect(callbacks).toEqual([
      expect.objectContaining({
        id: 'jira-status-COPS-3-2026-05-25T10-20-00-000Z',
        externalItemStatuses: [
          {
            externalId: 'COPS-3',
            externalKey: 'work-order-idea-roi-1',
            status: 'done',
          },
        ],
        status: 'measuring',
      }),
      expect.objectContaining({
        id: 'jira-status-COPS-4-2026-05-25T10-25-00-000Z',
        externalItemStatuses: [
          {
            externalId: 'COPS-4',
            externalKey: 'work-order-idea-roi-2',
            status: 'in_progress',
          },
        ],
        status: 'in_progress',
      }),
    ]);
  });
});

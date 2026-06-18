import { describe, expect, it } from 'vitest';
import { buildCognitiveOsApiContract } from './apiContract';

describe('api contract generation', () => {
  it('generates a grouped contract for operations, resources, commands, scanner, agent runtime, identity, and review APIs', () => {
    const contract = buildCognitiveOsApiContract('2026-05-21T16:00:00.000Z');

    expect(contract).toMatchObject({
      schemaVersion: 'cognitive-os.api-contract.v1',
      generatedAt: '2026-05-21T16:00:00.000Z',
    });
    expect(contract.endpointGroups.map((group) => group.group)).toEqual(
      expect.arrayContaining([
        'operations',
        'resources',
        'commands',
        'external-scanner',
        'knowledge-platform',
        'agent-runtime',
        'context-agent-contracts',
        'identity',
        'post-launch-review',
      ]),
    );
    expect(contract.endpointGroups.flatMap((group) => group.endpoints.map((endpoint) => endpoint.path))).toEqual(
      expect.arrayContaining([
        '/api/health',
        '/api/readiness',
        '/api/contracts/cognitive-os',
        '/api/workspaces/:workspaceId/channels/:channelId/ideas',
        '/api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
        '/api/workspaces/:workspaceId/channels/:channelId/messages',
        '/api/workspaces/:workspaceId/channels/:channelId/threads',
        '/api/workspaces/:workspaceId/channels/:channelId/discussions',
        '/api/workspaces/:workspaceId/channels/:channelId/pins',
        '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes',
        '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/list-items',
        '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/opportunity-drafts',
        '/api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/from-message',
        '/api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/:itemId',
        '/api/workspaces/:workspaceId/channels/:channelId/canvases/:canvasId/blocks/from-discussion',
        '/api/workspaces/:workspaceId/resources/:tableName/:resourceId',
        '/api/workspaces/:workspaceId/resource-mutations/run-batch',
        '/api/workspaces/:workspaceId/resources/agent_traces',
        '/api/workspaces/:workspaceId/operations/innovation',
        '/api/workspaces/:workspaceId/worker-health',
        '/api/workspaces/:workspaceId/metrics',
        '/api/workspaces/:workspaceId/channels/:channelId/invitations',
        '/api/workspaces/:workspaceId/channels/:channelId/ai-roles',
        '/api/workspaces/:workspaceId/channels/:channelId/invitations/:memberId/decision',
        '/api/workspaces/:workspaceId/channels/:channelId/commands',
        '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId',
        '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/reactions',
        '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/user-flags',
        '/api/workspaces/:workspaceId/channels/:channelId/threads/:threadId/follow',
        '/api/workspaces/:workspaceId/channels/:channelId/threads/:threadId/read',
        '/api/workspaces/:workspaceId/commands/approved-action-idea-promotion',
        '/api/workspaces/:workspaceId/commands/validation-experiment-action-queue',
        '/api/workspaces/:workspaceId/commands/research-playbook-task-action-queue',
        '/api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance',
        '/api/workspaces/:workspaceId/commands/idea-owner-assignment',
        '/api/workspaces/:workspaceId/commands/learning-impact',
        '/api/workspaces/:workspaceId/commands/project-management-status-callback',
        '/api/workspaces/:workspaceId/connector-jobs/:jobId/remediation',
        '/api/workspaces/:workspaceId/knowledge-integration/query',
        '/api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision',
        '/api/workspaces/:workspaceId/commands/project-approve',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-runs',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/checkpoints/:checkpointId/decision',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-evaluations',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/external-receipts/:outboxItemId',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-management-receipts/:outboxItemId',
        '/api/workspaces/:workspaceId/channels/:channelId/workflow-links/:workflowLinkId/runs',
        '/api/workspaces/:workspaceId/channel-workflows/run-scheduled',
        '/api/workspaces/:workspaceId/channel-workflows/run-event',
        '/api/workspaces/:workspaceId/channel-workflows/run-webhook',
        '/api/workspaces/:workspaceId/context/signals',
        '/api/workspaces/:workspaceId/context/snapshots',
        '/api/workspaces/:workspaceId/agents/:agentId/feedback',
        '/api/workspaces/:workspaceId/agents/:agentId/recommendations',
        '/api/workspaces/:workspaceId/personal-agent-drafts',
        '/api/workspaces/:workspaceId/personal-agent-drafts/:draftId/submissions',
        '/api/external-scanner/webhooks/results',
        '/api/webhooks/agenthub',
        '/api/webhooks/github',
        '/api/webhooks/jira',
        '/api/workspaces/:workspaceId/agent-runtime/run',
        '/api/workspaces/:workspaceId/approvals/admin-token',
        '/api/workspaces/:workspaceId/post-launch-reviews/:ideaId',
      ]),
    );
    expect(contract.productionContracts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          capability: 'external-scanner-service',
          status: 'contract_ready',
          docPath: 'docs/production-contracts-external-scanner.md',
        }),
        expect.objectContaining({
          capability: 'jira-project-management-adapter',
          status: 'reference_adapter_ready',
          docPath: 'docs/production-contracts-jira-adapter.md',
        }),
        expect.objectContaining({
          capability: 'postgres-persistence',
          status: 'migration_runner_ready',
          docPath: 'docs/production-persistence-deployment-design.md',
        }),
      ]),
    );
    expect(contract.endpointGroups.flatMap((group) => group.endpoints.map((endpoint) => endpoint.path))).toEqual(
      expect.arrayContaining([
        '/api/connectors/jira/validate',
        '/api/connectors/jira/projects',
        '/api/workspaces/:workspaceId/connectors/jira/status-polling-runs',
      ]),
    );
  });
});

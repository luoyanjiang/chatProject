import { buildBackendApiContract } from '../src/domain/backendResources';

export interface CognitiveOsApiContractEndpoint {
  method: 'DELETE' | 'GET' | 'POST' | 'PUT' | 'PATCH';
  path: string;
  summary: string;
}

export interface CognitiveOsApiContractGroup {
  group: string;
  endpoints: CognitiveOsApiContractEndpoint[];
}

export type ProductionContractStatus =
  | 'contract_ready'
  | 'reference_adapter_ready'
  | 'migration_skeleton_ready'
  | 'migration_runner_ready'
  | 'design_ready';

export interface CognitiveOsProductionContract {
  capability:
    | 'external-scanner-service'
    | 'knowledge-platform-connector'
    | 'jira-project-management-adapter'
    | 'enterprise-rbac-tenancy-audit'
    | 'postgres-persistence';
  status: ProductionContractStatus;
  docPath: string;
  ownerSystem: 'external-service' | 'cognitive-os' | 'knowledge-platform' | 'project-management-platform';
  handoffSummary: string;
}

export interface CognitiveOsApiContract {
  schemaVersion: 'cognitive-os.api-contract.v1';
  generatedAt: string;
  capabilityContracts: ReturnType<typeof buildBackendApiContract>;
  endpointGroups: CognitiveOsApiContractGroup[];
  productionContracts: CognitiveOsProductionContract[];
}

const productionContracts: CognitiveOsProductionContract[] = [
  {
    capability: 'external-scanner-service',
    status: 'contract_ready',
    docPath: 'docs/production-contracts-external-scanner.md',
    ownerSystem: 'external-service',
    handoffSummary: 'External scanner runs independently, reads source/job resources, and posts result packet v2.',
  },
  {
    capability: 'knowledge-platform-connector',
    status: 'contract_ready',
    docPath: 'docs/production-contracts-knowledge-platform.md',
    ownerSystem: 'knowledge-platform',
    handoffSummary: 'Knowledge platform owns ontology and stable knowledge; Cognitive OS stores interactions and callbacks.',
  },
  {
    capability: 'jira-project-management-adapter',
    status: 'reference_adapter_ready',
    docPath: 'docs/production-contracts-jira-adapter.md',
    ownerSystem: 'cognitive-os',
    handoffSummary: 'Jira Cloud/Data Center adapter validates config, creates issue hierarchy, and maps callbacks.',
  },
  {
    capability: 'enterprise-rbac-tenancy-audit',
    status: 'design_ready',
    docPath: 'docs/production-rbac-tenancy-audit-design.md',
    ownerSystem: 'cognitive-os',
    handoffSummary: 'Enterprise roles, scopes, service accounts, permission decisions and audit events are modeled.',
  },
  {
    capability: 'postgres-persistence',
    status: 'migration_runner_ready',
    docPath: 'docs/production-persistence-deployment-design.md',
    ownerSystem: 'cognitive-os',
    handoffSummary: 'Postgres resource row repository, migration runner, and queue claim/dead-letter SQL are defined.',
  },
];

export function buildCognitiveOsApiContract(generatedAt = new Date().toISOString()): CognitiveOsApiContract {
  return {
    schemaVersion: 'cognitive-os.api-contract.v1',
    generatedAt,
    capabilityContracts: buildBackendApiContract(),
    productionContracts,
    endpointGroups: [
      {
        group: 'operations',
        endpoints: [
          { method: 'GET', path: '/api/health', summary: 'Liveness check with backend repository mode and migration catalog.' },
          { method: 'GET', path: '/api/readiness', summary: 'Readiness check for workspace store, resource repository, RBAC, and project-management connector configuration without secret values.' },
          { method: 'GET', path: '/api/contracts/cognitive-os', summary: 'Expose this generated Cognitive OS API and production contract catalog.' },
        ],
      },
      {
        group: 'resources',
        endpoints: [
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels', summary: 'List channels.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels/:channelId/messages', summary: 'List channel messages.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/messages', summary: 'Create an auditable channel message, optionally quoting an existing message or sharing a structured post in the same channel.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels/:channelId/read-receipts/events', summary: 'List channel thread read receipt events for multi-device sync and realtime-ready delivery.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels/:channelId/daily-diffs', summary: 'List channel daily cognitive diffs.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/daily-diffs', summary: 'Create a channel daily cognitive diff.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels/:channelId/ideas', summary: 'List channel ideas.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/:tableName', summary: 'List normalized resource table rows.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/agent_traces', summary: 'List generated AgentTrace read model rows.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/resources/:tableName', summary: 'Create a mutable normalized resource row.' },
          { method: 'PUT', path: '/api/workspaces/:workspaceId/resources/:tableName/:resourceId', summary: 'Replace a mutable normalized resource row.' },
          { method: 'PATCH', path: '/api/workspaces/:workspaceId/resources/:tableName/:resourceId', summary: 'Patch a mutable normalized resource row.' },
          { method: 'DELETE', path: '/api/workspaces/:workspaceId/resources/:tableName/:resourceId', summary: 'Delete a mutable normalized resource row.' },
          {
            method: 'POST',
            path: '/api/workspaces/:workspaceId/resource-mutations/run-batch',
            summary:
              'Run an auditable normalized resource mutation batch and record Canvas/List governance discovery findings for affected work artifacts.',
          },
          { method: 'GET', path: '/api/workspaces/:workspaceId/worker-operations', summary: 'Load worker operation resources plus the computed operations overview.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/operations/innovation', summary: 'Load innovation operations summary and drilldown signals.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/worker-health', summary: 'Expose a compact worker health probe with component status and failure signals.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/metrics', summary: 'Expose Prometheus text metrics for worker, outbox, connector and authorization health.' },
          {
            method: 'GET',
            path: '/api/workspaces/:workspaceId/audit/export',
            summary:
              'Export filtered, paginated audit events through the audit.export permission boundary, including Canvas/List governance and NexaOS AgentHub/OntoCore fan-out filters.',
          },
          {
            method: 'POST',
            path: '/api/workspaces/:workspaceId/search/answer',
            summary:
              'Build a permission-filtered SignalHub search answer with citations, redacted hidden candidate trace, and a search.answer_generated audit event draft.',
          },
        ],
      },
      {
        group: 'commands',
        endpoints: [
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/commands', summary: 'Execute a channel slash workflow command and persist the source message plus derived workflow resources atomically.' },
          { method: 'PATCH', path: '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId', summary: 'Edit an authored channel message with audit and resource persistence.' },
          { method: 'DELETE', path: '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId', summary: 'Delete an authored channel message with audit and resource persistence.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/reactions', summary: 'Toggle and persist an auditable Slack-style channel message reaction.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId/user-flags', summary: 'Toggle and persist a user-scoped channel message saved or later flag.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/notification-preference', summary: 'Persist a user-scoped Slack-style channel notification preference with audit evidence.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/threads/:threadId/follow', summary: 'Toggle and persist a user-scoped channel thread follow state.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/threads/:threadId/read', summary: 'Mark a channel thread read for a user with audit and resource persistence.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/action-decision', summary: 'Approve or reject a governed ActionItem.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/approved-action-idea-promotion', summary: 'Promote an approved Daily Diff action into an Idea candidate.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/validation-experiment-action-queue', summary: 'Queue a validation experiment card as a traceable ActionItem.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/research-playbook-task-action-queue', summary: 'Queue a research playbook task as a traceable ActionItem.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance', summary: 'Accept an Agent research artifact into Idea evidence, risk signals, and audit history.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/idea-owner-assignment', summary: 'Assign a human channel member as Idea owner.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/channel-idea-candidate-review', summary: 'Review an AI-generated channel idea.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/idea-research-complete', summary: 'Complete idea research.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/project-submit', summary: 'Submit a project package.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/project-approve', summary: 'Approve a project package with approval governance.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/work-order-transition', summary: 'Transition production work orders.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/learning-sync', summary: 'Queue a production learning entry for knowledge platform sync.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/learning-impact', summary: 'Apply post-launch review impact back to ideas, opportunities, and signals.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/review-knowledge-intake-sync', summary: 'Queue a review knowledge intake package as an outgoing KnowledgeInteractionRecord and knowledge sync outbox item.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/knowledge-platform-callback', summary: 'Receive knowledge platform callbacks as auditable Signals and KnowledgeInteractionRecords.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/commands/project-management-status-callback', summary: 'Receive project management platform status callbacks for handoff and post-launch review readiness.' },
          { method: 'POST', path: '/api/executions/:executionId/approve', summary: 'Forward a SignalHub human decision for a paused AgentHub execution.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input', summary: 'Forward a workspace-scoped human input decision for a paused AgentHub execution.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/connector-jobs/:jobId/remediation', summary: 'Record connector remediation, resolve it without replay, or resolve and replay a failed connector job with audit history.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/threads', summary: 'Create or replay a channel thread from a root channel message.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/discussions', summary: 'Create a focused channel discussion from selected message, thread, or evidence references.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/pins', summary: 'Pin a channel message, thread, discussion, decision, idea, package, or review artifact.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes', summary: 'Create and persist an auditable Slack-style Huddle note from recent channel conversation.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/list-items', summary: 'Generate and persist channel List items from a Huddle note todo list.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/opportunity-drafts', summary: 'Generate and persist SignalHub opportunity draft projections from a Huddle note.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/from-message', summary: 'Create or replay a channel List item from a channel message into a selected List.' },
          { method: 'PATCH', path: '/api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/:itemId', summary: 'Update a channel List item and trigger idempotent List item updated workflows.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/canvases/:canvasId/blocks/from-discussion', summary: 'Create or replay a channel Canvas block from a selected discussion.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-runs', summary: 'Run a Workflow Builder Agent step through the governed Agent Runtime boundary.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/checkpoints/:checkpointId/decision', summary: 'Record a human checkpoint decision for a Workflow Builder Agent run.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-evaluations', summary: 'Collect SignalHub-local feedback on a Workflow Builder Agent run.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/external-receipts/:outboxItemId', summary: 'Record an external system receipt for a Workflow Builder external action intent.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-runs/:runId/agent-management-receipts/:outboxItemId', summary: 'Record an external Agent management receipt for a Workflow Builder Agent proposal.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/workflow-links/:workflowLinkId/runs', summary: 'Execute an idempotent published Workflow Builder run from a Slack-style shared workflow link click.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channel-workflows/run-scheduled', summary: 'Execute idempotent scheduled Workflow Builder runs for due published time-based workflow drafts.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channel-workflows/run-event', summary: 'Execute idempotent event-triggered Workflow Builder runs for matching published workflow drafts.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channel-workflows/run-webhook', summary: 'Execute idempotent Slack-style webhook Workflow Builder runs from external POST events.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/invitations', summary: 'Invite a human member into a channel.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/ai-roles', summary: 'Add an AI role into a channel.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/channels/:channelId/invitations/:memberId/decision', summary: 'Accept or reject a pending channel invitation.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision', summary: 'Approve or reject queued governance approval requests.' },
        ],
      },
      {
        group: 'external-scanner',
        endpoints: [
          { method: 'GET', path: '/api/workspaces/:workspaceId/channels/:channelId/external-sources', summary: 'List channel information sources.' },
          { method: 'POST', path: '/api/external-scanner/webhooks/results', summary: 'Receive scanner result packets.' },
        ],
      },
      {
        group: 'knowledge-platform',
        endpoints: [
          { method: 'POST', path: '/api/workspaces/:workspaceId/knowledge-integration/query', summary: 'Proxy stable knowledge integration queries through Cognitive OS RBAC and audit before calling the external knowledge platform.' },
        ],
      },
      {
        group: 'agent-runtime',
        endpoints: [
          { method: 'POST', path: '/api/webhooks/agenthub', summary: 'Receive AgentHub execution status and evolution webhooks with HMAC verification and idempotent channel routing.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agent-runtime/run', summary: 'Run a deterministic agent runtime task.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agent-chatgpt/document-draft', summary: 'Generate channel document content through the ChatGPT document role agent proxy.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/agent_model_providers', summary: 'List AI model provider catalog rows.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/agent_model_routes', summary: 'List workload-to-model route rows.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/managed_agents', summary: 'List workspace-managed internal and external AI agents.' },
          { method: 'GET', path: '/api/workspaces/:workspaceId/resources/service_credentials', summary: 'List service credential references without plaintext secrets.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agent-model-routes/:routeId/dry-run', summary: 'Validate an AI model route and credential reference without exposing secrets.' },
        ],
      },
      {
        group: 'context-agent-contracts',
        endpoints: [
          { method: 'POST', path: '/api/workspaces/:workspaceId/context/signals', summary: 'Persist a SignalHub-local context signal projection with source references and audit history.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/context/snapshots', summary: 'Persist a SignalHub-local context snapshot projection without claiming OntoCore semantic truth.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agents/:agentId/feedback', summary: 'Record SignalHub-local Agent output feedback for evaluation and improvement proposals.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/agents/:agentId/recommendations', summary: 'Create a SignalHub-local Agent recommendation proposal for a channel or role scope.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/personal-agent-drafts', summary: 'Save a SignalHub-local personal Agent workflow draft without publishing a production Agent.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/personal-agent-drafts/:draftId/submissions', summary: 'Submit a personal Agent draft proposal to external Agent management and return a local receipt.' },
        ],
      },
      {
        group: 'identity',
        endpoints: [
          { method: 'GET', path: '/api/workspaces/:workspaceId/identity/context', summary: 'Resolve channel access context.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/approvals/admin-token', summary: 'Mint scoped admin approval tokens.' },
        ],
      },
      {
        group: 'connectors',
        endpoints: [
          { method: 'POST', path: '/api/connectors/plane/validate', summary: 'Validate Plane live connector configuration.' },
          { method: 'POST', path: '/api/connectors/jira/validate', summary: 'Validate Jira Cloud or Data Center connector configuration.' },
          { method: 'POST', path: '/api/webhooks/github', summary: 'Receive strong-certainty GitHub events and trigger AgentHub or the local agent facade on the routed SignalHub channel.' },
          { method: 'POST', path: '/api/webhooks/jira', summary: 'Receive strong-certainty Jira events and trigger AgentHub or the local agent facade on the routed SignalHub channel.' },
          { method: 'POST', path: '/api/connectors/generic/projects', summary: 'Submit a direct generic project handoff and return a request-identity-stamped receipt.' },
          { method: 'POST', path: '/api/connectors/plane/projects', summary: 'Submit a direct Plane project handoff and return a request-identity-stamped receipt.' },
          { method: 'POST', path: '/api/connectors/jira/projects', summary: 'Create Jira Epic and child issue hierarchy with a request-identity-stamped receipt.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/connectors/jira/webhooks/issues', summary: 'Relay Jira issue webhook payloads into project status callbacks.' },
          { method: 'POST', path: '/api/workspaces/:workspaceId/connectors/jira/status-polling-runs', summary: 'Record Jira polling worker cursor, callback counts, and relay health as an auditable connector sync fact.' },
          { method: 'POST', path: '/api/connector-jobs/:jobId/run', summary: 'Run a queued connector job and persist a request-identity-stamped receipt.' },
        ],
      },
      {
        group: 'post-launch-review',
        endpoints: [
          { method: 'GET', path: '/api/workspaces/:workspaceId/post-launch-reviews/:ideaId', summary: 'Generate analysis, review session, and knowledge intake package.' },
        ],
      },
    ],
  };
}

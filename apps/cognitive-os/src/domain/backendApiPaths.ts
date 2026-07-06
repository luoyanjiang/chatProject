import type { ProjectManagementTargetSystem } from './types';
import type {
  CognitiveOsBackendResourceTableName,
  CognitiveOsBackendWorkflowCommand,
} from './backendApi';

export const defaultWorkspaceId = 'default';

export const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

export const snapshotPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/snapshot`;

export const commandPath = (baseUrl: string, workspaceId: string, command: CognitiveOsBackendWorkflowCommand) => {
  const endpointByType: Record<CognitiveOsBackendWorkflowCommand['type'], string> = {
    approved_action_idea_promotion: 'approved-action-idea-promotion',
    idea_owner_assignment: 'idea-owner-assignment',
    action_decision: 'action-decision',
    channel_knowledge_packet_review: 'channel-knowledge-packet-review',
    channel_idea_candidate_review: 'channel-idea-candidate-review',
    validation_experiment_action_queue: 'validation-experiment-action-queue',
    research_playbook_task_action_queue: 'research-playbook-task-action-queue',
    agent_research_artifact_acceptance: 'agent-research-artifact-acceptance',
    idea_research_complete: 'idea-research-complete',
    project_submit: 'project-submit',
    project_approve: 'project-approve',
    work_order_transition: 'work-order-transition',
    learning_sync: 'learning-sync',
    learning_impact: 'learning-impact',
    review_knowledge_intake_sync: 'review-knowledge-intake-sync',
    knowledge_platform_callback: 'knowledge-platform-callback',
    project_management_status_callback: 'project-management-status-callback',
  };

  return `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/commands/${
    endpointByType[command.type]
  }`;
};

export const connectorJobRunPath = (baseUrl: string, jobId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/connector-jobs/${encodeURIComponent(jobId)}/run`;

export const workflowOutboxRetryPath = (baseUrl: string, itemId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workflow-outbox/${encodeURIComponent(itemId)}/retry`;

export const workspaceResourcePath = (baseUrl: string, workspaceId: string, resourcePath: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}${resourcePath}`;

export const connectorRemediationPath = (baseUrl: string, workspaceId: string, jobId: string) =>
  workspaceResourcePath(baseUrl, workspaceId, `/connector-jobs/${encodeURIComponent(jobId)}/remediation`);

export const backendWorkerRunCyclePath = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/backend-worker/run-cycle`;

export const genericResourcePath = (
  baseUrl: string,
  workspaceId: string,
  tableName: CognitiveOsBackendResourceTableName,
  resourceId?: string,
) =>
  workspaceResourcePath(
    baseUrl,
    workspaceId,
    `/resources/${encodeURIComponent(tableName)}${resourceId ? `/${encodeURIComponent(resourceId)}` : ''}`,
  );

export const resourceMutationBatchPath = (baseUrl: string, workspaceId: string) =>
  workspaceResourcePath(baseUrl, workspaceId, '/resource-mutations/run-batch');

export const adminApprovalTokenPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/approvals/admin-token`;

export const backendHealthPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/health`;

export const backendReadinessPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/readiness`;

export const apiContractPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/contracts/cognitive-os`;

export const knowledgeIntegrationQueryPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/knowledge-integration/query`;

export const ontoCoreResolvePath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/ontocore/resolve`;

export const signalHubSearchAnswerPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/search/answer`;

export const planeConnectorValidatePath = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/connectors/plane/validate`;

export const jiraConnectorValidatePath = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/connectors/jira/validate`;

export const agentRuntimeRunPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/agent-runtime/run`;

export const documentAgentDraftPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agent-chatgpt/document-draft`;

export const scenarioAdvicePath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agent-chatgpt/scenario-advice`;

export const contextSignalPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/context/signals`;

export const contextSnapshotPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/context/snapshots`;

export const agentFeedbackPath = (baseUrl: string, workspaceId: string, agentId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/agents/${encodeURIComponent(
    agentId,
  )}/feedback`;

export const agentRecommendationPath = (baseUrl: string, workspaceId: string, agentId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/agents/${encodeURIComponent(
    agentId,
  )}/recommendations`;

export const agentHubHumanInputPath = (baseUrl: string, workspaceId: string, executionId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agenthub/executions/${encodeURIComponent(executionId)}/human-input`;

export const personalAgentDraftPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/personal-agent-drafts`;

export const personalAgentDraftSubmissionPath = (baseUrl: string, workspaceId: string, draftId: string) =>
  `${personalAgentDraftPath(baseUrl, workspaceId)}/${encodeURIComponent(draftId)}/submissions`;

export const agentModelRouteDryRunPath = (baseUrl: string, workspaceId: string, routeId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agent-model-routes/${encodeURIComponent(routeId)}/dry-run`;

export const channelInvitationPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/invitations`;

export const channelMessagePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/messages`;

export const channelMessageDetailPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  messageId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/messages/${encodeURIComponent(messageId)}`;

export const channelMessageAgentHubExecutionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  messageId: string,
) => `${channelMessageDetailPath(baseUrl, workspaceId, channelId, messageId)}/agenthub-executions`;

export const channelMessageReactionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  messageId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/messages/${encodeURIComponent(messageId)}/reactions`;

export const channelMessageUserFlagPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  messageId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/messages/${encodeURIComponent(messageId)}/user-flags`;

export const channelNotificationPreferencePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/notification-preference`;

export const channelWorkflowCommandPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/commands`;

export const channelThreadPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/threads`;

export const channelThreadFollowPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  threadId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/threads/${encodeURIComponent(threadId)}/follow`;

export const channelThreadReadPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  threadId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/threads/${encodeURIComponent(threadId)}/read`;

export const channelThreadReadReceiptEventsPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  query: { limit?: number; since?: string } = {},
) => {
  const params = new URLSearchParams();
  if (query.since) {
    params.set('since', query.since);
  }
  if (query.limit !== undefined) {
    params.set('limit', String(query.limit));
  }
  const queryString = params.toString();

  return `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/read-receipts/events${queryString ? `?${queryString}` : ''}`;
};

export const channelDiscussionPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/discussions`;

export const channelPinPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/pins`;

export const channelHuddleNotePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/huddle-notes`;

export const channelWorkflowDraftPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-drafts`;

export const channelWorkflowGenerationPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-generations`;

export const channelWorkflowDraftRunPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  draftId: string,
) => `${channelWorkflowDraftPath(baseUrl, workspaceId, channelId)}/${encodeURIComponent(draftId)}/runs`;

export const channelWorkflowLinkRunPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  workflowLinkId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-links/${encodeURIComponent(workflowLinkId)}/runs`;

export const channelWorkflowRunRetryPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/retry`;

export const channelWorkflowRunFormResponsesPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/form-responses`;

export const channelWorkflowRunAgentRunsPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/agent-runs`;

export const channelWorkflowRunCheckpointDecisionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
  checkpointId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/checkpoints/${encodeURIComponent(checkpointId)}/decision`;

export const channelWorkflowRunAgentEvaluationsPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/agent-evaluations`;

export const channelWorkflowRunAgentManagementReceiptPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
  outboxItemId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/agent-management-receipts/${encodeURIComponent(outboxItemId)}`;

export const channelWorkflowRunExternalReceiptPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  runId: string,
  outboxItemId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/workflow-runs/${encodeURIComponent(runId)}/external-receipts/${encodeURIComponent(outboxItemId)}`;

export const channelHuddleListItemsPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  noteId: string,
) =>
  `${channelHuddleNotePath(baseUrl, workspaceId, channelId)}/${encodeURIComponent(noteId)}/list-items`;

export const channelHuddleOpportunityDraftsPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  noteId: string,
) =>
  `${channelHuddleNotePath(baseUrl, workspaceId, channelId)}/${encodeURIComponent(noteId)}/opportunity-drafts`;

export const channelListItemFromMessagePath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  listId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/lists/${encodeURIComponent(listId)}/items/from-message`;

export const channelCanvasBlockFromDiscussionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  canvasId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/canvases/${encodeURIComponent(canvasId)}/blocks/from-discussion`;

export const dailyCognitiveDiffPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/daily-diffs`;

export const channelAiRolePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/ai-roles`;

export const channelInvitationDecisionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  memberId: string,
) => `${channelInvitationPath(baseUrl, workspaceId, channelId)}/${encodeURIComponent(memberId)}/decision`;

export const channelMemberPath = (baseUrl: string, workspaceId: string, channelId: string, memberId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/members/${encodeURIComponent(memberId)}`;

export const governanceApprovalDecisionPath = (baseUrl: string, workspaceId: string, outboxItemId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/governance-approvals/${encodeURIComponent(outboxItemId)}/decision`;

export const postLaunchReviewPath = (
  baseUrl: string,
  workspaceId: string,
  ideaId: string,
  targetSystem: ProjectManagementTargetSystem,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/post-launch-reviews/${encodeURIComponent(
    ideaId,
  )}?targetSystem=${encodeURIComponent(targetSystem)}`;

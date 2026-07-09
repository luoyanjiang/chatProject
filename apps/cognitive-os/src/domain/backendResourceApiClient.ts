import type { AgentModelDryRunResult } from './agentModelSettings';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import {
  adminApprovalTokenPath,
  agentModelRouteDryRunPath,
  apiContractPath,
  backendHealthPath,
  backendReadinessPath,
  channelThreadReadReceiptEventsPath,
  channelMessagePath,
  dailyCognitiveDiffPath,
  defaultWorkspaceId,
  genericResourcePath,
  jiraConnectorValidatePath,
  knowledgeIntegrationQueryPath,
  ontoCoreResolvePath,
  planeConnectorValidatePath,
  postLaunchReviewPath,
  resourceMutationBatchPath,
  signalHubSearchAnswerPath,
  workspaceResourcePath,
} from './backendApiPaths';
import { readJson, writeJson } from './backendHttp';
import type { AdminApprovalToken } from './identityAccess';
import type { ChannelThreadReadReceiptEvent } from './readReceiptEvents';
import type {
  AgentRuntimeRun,
  AgentTrace,
  Channel,
  ChannelMember,
  ChannelMessage,
  CognitiveDiff,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
} from './types';
import type {
  CognitiveOsApiContract,
  CognitiveOsBackendApiOptions,
  CognitiveOsBackendChannelMessageResponse,
  CognitiveOsBackendDailyCognitiveDiffResponse,
  CognitiveOsBackendHealth,
  CognitiveOsBackendInnovationOperations,
  CognitiveOsBackendKnowledgeIntegrationQueryResponse,
  CognitiveOsOntoCoreResolveResult,
  CognitiveOsBackendPostLaunchReviewBundle,
  CognitiveOsBackendReadiness,
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendResourceRow,
  CognitiveOsBackendResourceTableName,
  CognitiveOsBackendSearchAnswerResponse,
  CognitiveOsBackendWorkerOperations,
  JiraConnectorValidationResult,
  PlaneConnectorValidationResult,
} from './backendApi';

export function createCognitiveOsBackendResourceApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendResourceApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;
  const load = async <T>(resourcePath: string) =>
    readJson<T>(await fetchFn(workspaceResourcePath(options.baseUrl, workspaceId, resourcePath)));
  const mutateResource = async <Row>(
    tableName: CognitiveOsBackendResourceTableName,
    method: 'PATCH' | 'POST' | 'PUT',
    body: unknown,
    resourceId?: string,
  ) => {
    const payload = await readJson<{ resource: Row }>(
      await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId), {
        method,
        ...writeJson(body),
      }),
    );

    return payload.resource;
  };

  return {
    getHealth: async () => readJson<CognitiveOsBackendHealth>(await fetchFn(backendHealthPath(options.baseUrl))),
    getReadiness: async () => readJson<CognitiveOsBackendReadiness>(await fetchFn(backendReadinessPath(options.baseUrl))),
    getApiContract: async () => readJson<CognitiveOsApiContract>(await fetchFn(apiContractPath(options.baseUrl))),
    getChannel: (channelId) => load<Channel>(`/channels/${encodeURIComponent(channelId)}`),
    listChannels: () => load<Channel[]>('/channels'),
    listChannelMembers: (channelId) => load<ChannelMember[]>(`/channels/${encodeURIComponent(channelId)}/members`),
    listAllChannelMessages: () => load<ChannelMessage[]>('/resources/channel_messages'),
    listChannelMessages: (channelId) =>
      load<ChannelMessage[]>(`/channels/${encodeURIComponent(channelId)}/messages`),
    listChannelThreadReadReceiptEvents: async (channelId, query = {}) =>
      readJson<{ events: ChannelThreadReadReceiptEvent[] }>(
        await fetchFn(channelThreadReadReceiptEventsPath(options.baseUrl, workspaceId, channelId, query)),
      ).then((payload) => payload.events),
    createChannelMessage: async (channelId, input) =>
      readJson<CognitiveOsBackendChannelMessageResponse>(
        await fetchFn(channelMessagePath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      ),
    listAllCognitiveDiffs: () => load<CognitiveDiff[]>('/resources/cognitive_diffs'),
    listCognitiveDiffs: (channelId) =>
      load<CognitiveDiff[]>(`/channels/${encodeURIComponent(channelId)}/daily-diffs`),
    createDailyCognitiveDiff: async (channelId, input) =>
      readJson<CognitiveOsBackendDailyCognitiveDiffResponse>(
        await fetchFn(dailyCognitiveDiffPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      ),
    listAllIdeas: () => load<IdeaRecord[]>('/resources/ideas'),
    listIdeas: (channelId) => load<IdeaRecord[]>(`/channels/${encodeURIComponent(channelId)}/ideas`),
    listProjectPackages: (channelId) =>
      load<ProjectInitiationPackage[]>(`/channels/${encodeURIComponent(channelId)}/project-packages`),
    listProjectHandoffs: () => load<ProjectHandoffPayload[]>('/project-handoffs'),
    listExternalInformationSources: () => load<ExternalInformationSource[]>('/resources/external_information_sources'),
    listExternalScannerJobs: () => load<ExternalScannerJob[]>('/resources/external_scanner_jobs'),
    listExternalInformationScanRuns: () =>
      load<ExternalInformationScanRun[]>('/resources/external_information_scan_runs'),
    listAgentRuntimeRuns: () => load<AgentRuntimeRun[]>('/resources/agent_runtime_runs'),
    listAgentTraces: () => load<AgentTrace[]>('/resources/agent_traces'),
    listInnovationOperations: () => load<CognitiveOsBackendInnovationOperations>('/operations/innovation'),
    listWorkerOperations: () => load<CognitiveOsBackendWorkerOperations>('/worker-operations'),
    listResources: async <TableName extends CognitiveOsBackendResourceTableName>(tableName: TableName) =>
      readJson<Array<CognitiveOsBackendResourceRow<TableName>>>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName)),
      ),
    getResource: async <TableName extends CognitiveOsBackendResourceTableName>(tableName: TableName, resourceId: string) =>
      readJson<CognitiveOsBackendResourceRow<TableName>>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId)),
      ),
    upsertResource: <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      row: Row,
      resourceId?: string,
    ) => mutateResource<Row>(tableName, resourceId ? 'PUT' : 'POST', row, resourceId),
    patchResource: <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      resourceId: string,
      patch: Partial<Row>,
    ) => mutateResource<Row>(tableName, 'PATCH', patch, resourceId),
    deleteResource: async <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      resourceId: string,
    ) =>
      readJson<{ resource?: Row }>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId), {
          method: 'DELETE',
        }),
      ).then((payload) => payload.resource),
    runResourceMutationBatch: async (request) =>
      readJson<{ receipt: BackendResourceMutationBatchReceipt; idempotentReplay?: boolean }>(
        await fetchFn(resourceMutationBatchPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ).then((payload) => ({
        ...payload.receipt,
        ...(payload.idempotentReplay === undefined ? {} : { idempotentReplay: payload.idempotentReplay }),
      })),
    mintAdminApprovalToken: async (request) =>
      readJson<AdminApprovalToken>(
        await fetchFn(adminApprovalTokenPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    loadPostLaunchReview: async (ideaId, targetSystem) =>
      readJson<CognitiveOsBackendPostLaunchReviewBundle>(
        await fetchFn(postLaunchReviewPath(options.baseUrl, workspaceId, ideaId, targetSystem)),
      ),
    queryKnowledgeIntegration: async (request) =>
      readJson<CognitiveOsBackendKnowledgeIntegrationQueryResponse>(
        await fetchFn(knowledgeIntegrationQueryPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    resolveOntoCoreRefs: async (rids) =>
      readJson<CognitiveOsOntoCoreResolveResult>(
        await fetchFn(ontoCoreResolvePath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson({ rids }),
        }),
      ),
    querySignalHubSearchAnswer: async (request) =>
      readJson<CognitiveOsBackendSearchAnswerResponse>(
        await fetchFn(signalHubSearchAnswerPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    validatePlaneConnector: async (config) =>
      readJson<PlaneConnectorValidationResult>(
        await fetchFn(planeConnectorValidatePath(options.baseUrl), {
          method: 'POST',
          ...writeJson(config),
        }),
      ),
    validateJiraConnector: async (config) =>
      readJson<JiraConnectorValidationResult>(
        await fetchFn(jiraConnectorValidatePath(options.baseUrl), {
          method: 'POST',
          ...writeJson(config),
        }),
      ),
    dryRunAgentModelRoute: async (request) =>
      readJson<AgentModelDryRunResult>(
        await fetchFn(agentModelRouteDryRunPath(options.baseUrl, workspaceId, request.workload), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
  };
}

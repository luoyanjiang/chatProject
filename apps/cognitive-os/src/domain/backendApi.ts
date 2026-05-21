import {
  createCognitiveOsMockApi,
  createInitialCognitiveOsSnapshot,
  normalizeCognitiveOsSnapshot,
  type CognitiveOsMockApi,
  type CognitiveOsSnapshot,
  type SnapshotStorage,
} from './mockApi';
import type { WorkflowEffect } from './workflowCommands';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import type {
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelMessage,
  IdeaRecord,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementTargetSystem,
  ProductionWorkOrderTransition,
} from './types';

export interface CognitiveOsBackendApiOptions {
  baseUrl: string;
  workspaceId?: string;
  fetchFn?: typeof fetch;
}

export interface CognitiveOsClientApiOptions {
  backendBaseUrl?: string;
  workspaceId?: string;
  storage?: SnapshotStorage;
  now?: () => string;
  fetchFn?: typeof fetch;
}

export type CognitiveOsBackendWorkflowCommand =
  | {
      type: 'action_decision';
      actionId: string;
      decision: 'approve' | 'reject';
      actor?: string;
    }
  | {
      type: 'channel_knowledge_packet_review';
      channelId: string;
      decision: 'approve' | 'reject';
      actor?: string;
    }
  | {
      type: 'channel_idea_candidate_review';
      channelId: string;
      decision: 'accept' | 'reject';
      actor?: string;
    }
  | {
      type: 'idea_research_complete';
      ideaId: string;
      actor?: string;
    }
  | {
      type: 'project_submit';
      ideaId: string;
      actor?: string;
    }
  | {
      type: 'project_approve';
      ideaId: string;
      actor?: string;
      targetSystem?: ProjectManagementTargetSystem;
    }
  | {
      type: 'work_order_transition';
      ideaId: string;
      workOrderId: string;
      transition: ProductionWorkOrderTransition;
      actor?: string;
    }
  | {
      type: 'learning_sync';
      ideaId: string;
      learningEntryId: string;
      actor?: string;
    };

export interface CognitiveOsBackendWorkflowCommandResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  outboxItems: WorkflowOutboxItem[];
}

export interface CognitiveOsBackendConnectorJobRunResponse {
  snapshot: CognitiveOsSnapshot;
  job: ProjectManagementConnectorJob;
  receipt: ProjectManagementConnectorReceipt;
  auditEvent: AuditEvent;
}

export interface CognitiveOsBackendCommandApi {
  runCommand: (command: CognitiveOsBackendWorkflowCommand) => Promise<CognitiveOsBackendWorkflowCommandResponse>;
  runBackendWorkerCycle: (options?: {
    triggeredBy?: string;
    workspaceIds?: string[];
  }) => Promise<BackendWorkerCycleRun>;
  runConnectorJob: (
    jobId: string,
    options?: { actor?: string },
  ) => Promise<CognitiveOsBackendConnectorJobRunResponse>;
}

export interface CognitiveOsBackendWorkerOperations {
  backendWorkerCycles: BackendWorkerCycleRun[];
  connectorJobs: ProjectManagementConnectorJob[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
}

export interface CognitiveOsBackendResourceApi {
  listChannels: () => Promise<Channel[]>;
  listChannelMessages: (channelId: string) => Promise<ChannelMessage[]>;
  listIdeas: (channelId: string) => Promise<IdeaRecord[]>;
  listProjectPackages: (channelId: string) => Promise<ProjectInitiationPackage[]>;
  listProjectHandoffs: () => Promise<ProjectHandoffPayload[]>;
  listWorkerOperations: () => Promise<CognitiveOsBackendWorkerOperations>;
}

export type CognitiveOsApiMode =
  | {
      mode: 'backend';
      backendBaseUrl: string;
      workspaceId: string;
    }
  | {
      mode: 'local';
      workspaceId: string;
    };

const defaultWorkspaceId = 'default';

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const snapshotPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/snapshot`;

const commandPath = (baseUrl: string, workspaceId: string, command: CognitiveOsBackendWorkflowCommand) => {
  const endpointByType: Record<CognitiveOsBackendWorkflowCommand['type'], string> = {
    action_decision: 'action-decision',
    channel_knowledge_packet_review: 'channel-knowledge-packet-review',
    channel_idea_candidate_review: 'channel-idea-candidate-review',
    idea_research_complete: 'idea-research-complete',
    project_submit: 'project-submit',
    project_approve: 'project-approve',
    work_order_transition: 'work-order-transition',
    learning_sync: 'learning-sync',
  };

  return `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/commands/${
    endpointByType[command.type]
  }`;
};

const connectorJobRunPath = (baseUrl: string, jobId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/connector-jobs/${encodeURIComponent(jobId)}/run`;

const backendWorkerRunCyclePath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/backend-worker/run-cycle`;

const workspaceResourcePath = (baseUrl: string, workspaceId: string, resourcePath: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}${resourcePath}`;

const commandBody = (command: CognitiveOsBackendWorkflowCommand) => {
  if (command.type === 'action_decision') {
    return {
      actionId: command.actionId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_knowledge_packet_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_idea_candidate_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'idea_research_complete') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_submit') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_approve') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
      targetSystem: command.targetSystem,
    };
  }

  if (command.type === 'work_order_transition') {
    return {
      ideaId: command.ideaId,
      workOrderId: command.workOrderId,
      transition: command.transition,
      actor: command.actor,
    };
  }

  return {
    ideaId: command.ideaId,
    learningEntryId: command.learningEntryId,
    actor: command.actor,
  };
};

const readJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    throw new Error(`Cognitive OS backend request failed with HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};

const writeJson = (body: unknown): RequestInit => ({
  headers: {
    'content-type': 'application/json',
  },
  body: JSON.stringify(body),
});

export function resolveCognitiveOsApiMode(options: {
  backendBaseUrl?: string;
  workspaceId?: string;
}): CognitiveOsApiMode {
  const workspaceId = options.workspaceId || defaultWorkspaceId;
  const backendBaseUrl = options.backendBaseUrl?.trim();

  if (backendBaseUrl) {
    return {
      mode: 'backend',
      backendBaseUrl: trimTrailingSlash(backendBaseUrl),
      workspaceId,
    };
  }

  return {
    mode: 'local',
    workspaceId,
  };
}

export function createCognitiveOsBackendApi(options: CognitiveOsBackendApiOptions): CognitiveOsMockApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;
  const url = snapshotPath(options.baseUrl, workspaceId);

  const loadSnapshot = async () => normalizeCognitiveOsSnapshot(await readJson<unknown>(await fetchFn(url)));
  const saveSnapshot = async (snapshot: CognitiveOsSnapshot) =>
    normalizeCognitiveOsSnapshot(
      await readJson<unknown>(
        await fetchFn(url, {
          method: 'PUT',
          ...writeJson(snapshot),
        }),
      ),
    );

  return {
    loadSnapshot,
    saveSnapshot,
    patchSnapshot: async (patch) =>
      normalizeCognitiveOsSnapshot(
        await readJson<unknown>(
          await fetchFn(url, {
            method: 'PATCH',
            ...writeJson(patch),
          }),
        ),
      ),
    appendAuditEvent: async (event: AuditEvent, limit = 20) => {
      const current = await loadSnapshot();
      return saveSnapshot({
        ...current,
        auditEvents: [event, ...current.auditEvents.filter((item) => item.id !== event.id)].slice(0, limit),
      });
    },
    clearSnapshot: async () => saveSnapshot(createInitialCognitiveOsSnapshot()),
  };
}

export function createCognitiveOsBackendCommandApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendCommandApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;

  return {
    runCommand: async (command) => {
      const payload = await readJson<Omit<CognitiveOsBackendWorkflowCommandResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(commandPath(options.baseUrl, workspaceId, command), {
          method: 'POST',
          ...writeJson(commandBody(command)),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runConnectorJob: async (jobId, commandOptions = {}) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendConnectorJobRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(connectorJobRunPath(options.baseUrl, jobId), {
          method: 'POST',
          ...writeJson({
            workspaceId,
            actor: commandOptions.actor,
          }),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runBackendWorkerCycle: async (cycleOptions = {}) =>
      readJson<BackendWorkerCycleRun>(
        await fetchFn(backendWorkerRunCyclePath(options.baseUrl), {
          method: 'POST',
          ...writeJson({
            triggeredBy: cycleOptions.triggeredBy,
            workspaceIds: cycleOptions.workspaceIds,
          }),
        }),
      ),
  };
}

export function createCognitiveOsBackendResourceApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendResourceApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;
  const load = async <T>(resourcePath: string) =>
    readJson<T>(await fetchFn(workspaceResourcePath(options.baseUrl, workspaceId, resourcePath)));

  return {
    listChannels: () => load<Channel[]>('/channels'),
    listChannelMessages: (channelId) =>
      load<ChannelMessage[]>(`/channels/${encodeURIComponent(channelId)}/messages`),
    listIdeas: (channelId) => load<IdeaRecord[]>(`/channels/${encodeURIComponent(channelId)}/ideas`),
    listProjectPackages: (channelId) =>
      load<ProjectInitiationPackage[]>(`/channels/${encodeURIComponent(channelId)}/project-packages`),
    listProjectHandoffs: () => load<ProjectHandoffPayload[]>('/project-handoffs'),
    listWorkerOperations: () => load<CognitiveOsBackendWorkerOperations>('/worker-operations'),
  };
}

export function createCognitiveOsClientApi(options: CognitiveOsClientApiOptions = {}): CognitiveOsMockApi {
  const mode = resolveCognitiveOsApiMode({
    backendBaseUrl: options.backendBaseUrl,
    workspaceId: options.workspaceId,
  });

  if (mode.mode === 'backend') {
    return createCognitiveOsBackendApi({
      baseUrl: mode.backendBaseUrl,
      workspaceId: mode.workspaceId,
      fetchFn: options.fetchFn,
    });
  }

  return createCognitiveOsMockApi(options.storage, {
    now: options.now,
  });
}

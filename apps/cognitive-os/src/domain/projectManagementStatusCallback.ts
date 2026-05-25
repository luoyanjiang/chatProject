import type { WorkflowEffect } from './workflowCommands';
import type {
  AuditEvent,
  IdeaRecord,
  ProductionWorkOrder,
  ProductionWorkOrderStatus,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from './types';

export type ProjectManagementStatusCallbackStatus =
  | 'created'
  | 'in_progress'
  | 'launched'
  | 'measuring'
  | 'needs_review'
  | 'blocked'
  | 'failed';

export type ProjectManagementExternalItemStatus = 'todo' | 'in_progress' | 'done' | 'blocked';

export interface ProjectManagementExternalItemStatusUpdate {
  externalKey: string;
  externalId?: string;
  status: ProjectManagementExternalItemStatus;
  blockedReason?: string;
}

export interface ProjectManagementStatusCallback {
  id: string;
  targetSystem: ProjectManagementTargetSystem;
  projectPackageId: string;
  externalProjectId?: string;
  status: ProjectManagementStatusCallbackStatus;
  summary?: string;
  occurredAt: string;
  externalItemStatuses?: ProjectManagementExternalItemStatusUpdate[];
  externalDocumentIds?: Array<{
    externalKey: string;
    externalId: string;
  }>;
}

const projectManagementTargetSystemValues = ['generic', 'plane', 'linear', 'jira', 'feishu'] as const;
const projectManagementStatusCallbackStatusValues = [
  'created',
  'in_progress',
  'launched',
  'measuring',
  'needs_review',
  'blocked',
  'failed',
] as const;
const projectManagementExternalItemStatusValues = ['todo', 'in_progress', 'done', 'blocked'] as const;

export const projectManagementStatusCallbackJsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://cognitive-os.local/contracts/project-management-status-callback.schema.json',
  title: 'Project Management Status Callback',
  type: 'object',
  additionalProperties: false,
  required: ['id', 'targetSystem', 'projectPackageId', 'status', 'occurredAt'],
  properties: {
    id: { type: 'string', minLength: 1 },
    targetSystem: { type: 'string', enum: projectManagementTargetSystemValues },
    projectPackageId: { type: 'string', minLength: 1 },
    externalProjectId: { type: 'string', minLength: 1 },
    status: { type: 'string', enum: projectManagementStatusCallbackStatusValues },
    summary: { type: 'string' },
    occurredAt: { type: 'string', format: 'date-time' },
    externalItemStatuses: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['externalKey', 'status'],
        properties: {
          externalKey: { type: 'string', minLength: 1 },
          externalId: { type: 'string', minLength: 1 },
          status: { type: 'string', enum: projectManagementExternalItemStatusValues },
          blockedReason: { type: 'string' },
        },
      },
    },
    externalDocumentIds: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['externalKey', 'externalId'],
        properties: {
          externalKey: { type: 'string', minLength: 1 },
          externalId: { type: 'string', minLength: 1 },
        },
      },
    },
  },
} as const;

export const projectManagementStatusCallbackExample = {
  id: 'jira-status-pip-idea-roi-2026-05-25',
  targetSystem: 'jira',
  projectPackageId: 'pip-idea-roi',
  externalProjectId: 'COPS-1024',
  status: 'needs_review',
  summary: 'Jira issues are done and the project is ready for post-launch review.',
  occurredAt: '2026-05-25T12:00:00.000Z',
  externalItemStatuses: [
    {
      externalKey: 'work-order-idea-roi-1',
      externalId: 'COPS-1025',
      status: 'done',
    },
    {
      externalKey: 'work-order-idea-roi-2',
      externalId: 'COPS-1026',
      status: 'in_progress',
    },
  ],
  externalDocumentIds: [
    {
      externalKey: 'project-requirements-idea-roi',
      externalId: 'COPS-1024#description',
    },
  ],
} satisfies ProjectManagementStatusCallback;

export interface ProjectManagementStatusCallbackResult {
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  patch: {
    connectorJobs: Record<string, ProjectManagementConnectorJob>;
    handoffStatuses: Record<string, ProjectHandoffPayload['status']>;
    ideaRows: IdeaRecord[];
    workOrderOverrides: Record<string, ProductionWorkOrder>;
  };
}

const receiptStatusByCallbackStatus = (
  status: ProjectManagementStatusCallbackStatus,
): ProjectManagementConnectorReceipt['status'] =>
  status === 'failed' ? 'failed' : status === 'blocked' ? 'blocked' : 'accepted';

const workOrderStatusByExternalStatus: Record<ProjectManagementExternalItemStatus, ProductionWorkOrderStatus> = {
  blocked: 'blocked',
  done: 'completed',
  in_progress: 'running',
  todo: 'ready',
};

const uniqueByExternalKey = <Row extends { externalKey: string }>(rows: Row[]) => {
  const byKey = new Map<string, Row>();

  for (const row of rows) {
    byKey.set(row.externalKey, row);
  }

  return [...byKey.values()];
};

const findConnectorRequestEntry = (
  connectorRequests: Record<string, ProjectManagementConnectorRequest>,
  callback: ProjectManagementStatusCallback,
) =>
  Object.entries(connectorRequests).find(
    ([, request]) =>
      request.targetSystem === callback.targetSystem && request.body.project.key === callback.projectPackageId,
  );

const findConnectorJobEntry = (
  connectorJobs: Record<string, ProjectManagementConnectorJob>,
  connectorRequestEntry: [string, ProjectManagementConnectorRequest] | undefined,
  callback: ProjectManagementStatusCallback,
  projectPackage: ProjectInitiationPackage,
) => {
  if (connectorRequestEntry) {
    const [key, request] = connectorRequestEntry;
    const exactJob = connectorJobs[key];

    if (exactJob) {
      return [key, exactJob] as const;
    }

    const jobByRequest = Object.entries(connectorJobs).find(([, job]) => job.requestId === request.id);
    if (jobByRequest) {
      return jobByRequest;
    }
  }

  const fallbackKey = `${projectPackage.ideaId}:${callback.targetSystem}`;

  return [
    fallbackKey,
    {
      id: `connector-job-status-callback-${callback.id}`,
      requestId: connectorRequestEntry?.[1].id ?? `connector-request-status-callback-${callback.id}`,
      adapterPayloadId: connectorRequestEntry?.[1].adapterPayloadId ?? `adapter-status-callback-${callback.id}`,
      targetSystem: callback.targetSystem,
      status: 'queued',
      attempt: 1,
      maxAttempts: 3,
      idempotencyKey: `project-status:${callback.targetSystem}:${callback.projectPackageId}`,
      queuedAt: callback.occurredAt,
      updatedAt: callback.occurredAt,
      retryable: false,
    },
  ] as const;
};

const buildStatusReceipt = ({
  callback,
  job,
  request,
}: {
  callback: ProjectManagementStatusCallback;
  job: ProjectManagementConnectorJob;
  request?: ProjectManagementConnectorRequest;
}): ProjectManagementConnectorReceipt => {
  const previousReceipt = job.receipt;
  const callbackExternalItemIds =
    callback.externalItemStatuses
      ?.filter((item) => item.externalId)
      .map((item) => ({
        externalKey: item.externalKey,
        externalId: item.externalId!,
      })) ?? [];

  return {
    id: previousReceipt?.id ?? `receipt-${job.requestId}`,
    requestId: job.requestId,
    adapterPayloadId: job.adapterPayloadId,
    targetSystem: callback.targetSystem,
    status: receiptStatusByCallbackStatus(callback.status),
    idempotencyKey: request?.idempotencyKey ?? job.idempotencyKey,
    attempt: job.attempt,
    submittedAt: callback.occurredAt,
    externalProjectId: callback.externalProjectId ?? previousReceipt?.externalProjectId,
    externalItemIds: uniqueByExternalKey([...(previousReceipt?.externalItemIds ?? []), ...callbackExternalItemIds]),
    externalDocumentIds: uniqueByExternalKey([
      ...(previousReceipt?.externalDocumentIds ?? []),
      ...(callback.externalDocumentIds ?? []),
    ]),
    errorCode: callback.status === 'failed' ? 'PROJECT_STATUS_FAILED' : callback.status === 'blocked' ? 'PROJECT_STATUS_BLOCKED' : undefined,
    errorMessage: ['failed', 'blocked'].includes(callback.status)
      ? callback.summary ?? 'Project management status callback reported a blocked or failed project.'
      : undefined,
    retryAfterSeconds: callback.status === 'failed' ? 300 : undefined,
  };
};

const updateWorkOrdersFromCallback = ({
  callback,
  productionWorkOrders,
  workOrderOverrides,
}: {
  callback: ProjectManagementStatusCallback;
  productionWorkOrders: ProductionWorkOrder[];
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}) => {
  const statusByExternalKey = new Map((callback.externalItemStatuses ?? []).map((item) => [item.externalKey, item]));
  const nextOverrides = { ...workOrderOverrides };

  for (const workOrder of productionWorkOrders) {
    const baseWorkOrder = workOrderOverrides[workOrder.id] ?? workOrder;
    const externalStatus = statusByExternalKey.get(workOrder.taskId) ?? statusByExternalKey.get(workOrder.id);

    if (!externalStatus) {
      continue;
    }

    nextOverrides[workOrder.id] = {
      ...baseWorkOrder,
      blockedReason: externalStatus.status === 'blocked' ? externalStatus.blockedReason ?? callback.summary : undefined,
      status: workOrderStatusByExternalStatus[externalStatus.status],
    };
  }

  return nextOverrides;
};

export function applyProjectManagementStatusCallback({
  actor,
  callback,
  connectorJobs,
  connectorRequests,
  handoffStatuses,
  ideaRows,
  productionWorkOrders,
  projectPackage,
  workOrderOverrides,
}: {
  actor: string;
  callback: ProjectManagementStatusCallback;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  handoffStatuses: Record<string, ProjectHandoffPayload['status']>;
  ideaRows: IdeaRecord[];
  productionWorkOrders: ProductionWorkOrder[];
  projectPackage: ProjectInitiationPackage;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}): ProjectManagementStatusCallbackResult {
  const requestEntry = findConnectorRequestEntry(connectorRequests, callback);
  const [jobKey, job] = findConnectorJobEntry(connectorJobs, requestEntry, callback, projectPackage);
  const receipt = buildStatusReceipt({
    callback,
    job,
    request: requestEntry?.[1],
  });
  const accepted = receipt.status === 'accepted';
  const updatedJob: ProjectManagementConnectorJob = {
    ...job,
    lastErrorCode: receipt.errorCode,
    lastErrorMessage: receipt.errorMessage,
    nextRunAt: receipt.status === 'failed' ? new Date(Date.parse(callback.occurredAt) + 300_000).toISOString() : undefined,
    receipt,
    retryable: receipt.status === 'failed' && job.attempt < job.maxAttempts,
    status: accepted ? 'succeeded' : receipt.status === 'blocked' ? 'blocked' : 'failed',
    updatedAt: callback.occurredAt,
  };
  const nextIdeaStatus: IdeaRecord['status'] | undefined = accepted ? 'In Production' : undefined;

  return {
    auditEvent: {
      id: `audit-project-management-status-${callback.id}`,
      action: 'project_management.status_callback_received',
      actor,
      targetId: updatedJob.id,
      targetType: 'ProjectManagementConnectorJob',
      summary: `${actor}接收 ${callback.targetSystem} 项目状态回写：${callback.status}`,
      createdAt: callback.occurredAt,
    },
    effects: [{ type: 'open_view', view: callback.status === 'needs_review' ? 'review' : 'workOrders' }],
    patch: {
      connectorJobs: {
        ...connectorJobs,
        [jobKey]: updatedJob,
      },
      handoffStatuses: accepted
        ? {
            ...handoffStatuses,
            [`${projectPackage.ideaId}:${callback.targetSystem}`]: 'sent',
          }
        : handoffStatuses,
      ideaRows: nextIdeaStatus
        ? ideaRows.map((idea) =>
            idea.id === projectPackage.ideaId
              ? {
                  ...idea,
                  status: nextIdeaStatus,
                }
              : idea,
          )
        : ideaRows,
      workOrderOverrides: updateWorkOrdersFromCallback({
        callback,
        productionWorkOrders,
        workOrderOverrides,
      }),
    },
  };
}

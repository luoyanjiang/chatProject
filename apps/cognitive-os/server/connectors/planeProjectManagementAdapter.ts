import type {
  ProjectManagementAdapterDocument,
  ProjectManagementAdapterItem,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
} from '../../src/domain/types';

export interface PlaneProjectManagementAdapterConfig {
  baseUrl?: string;
  workspaceSlug?: string;
  apiKey?: string;
  fetchFn?: typeof fetch;
  now?: () => string;
}

const defaultRetryAfterSeconds = 300;

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const createBaseReceipt = (
  request: ProjectManagementConnectorRequest,
  now: string,
): ProjectManagementConnectorReceipt => ({
  id: `receipt-${request.id}`,
  requestId: request.id,
  adapterPayloadId: request.adapterPayloadId,
  targetSystem: request.targetSystem,
  status: 'accepted',
  idempotencyKey: request.idempotencyKey,
  attempt: request.attempt,
  submittedAt: now,
  externalItemIds: [],
  externalDocumentIds: [],
});

const extractErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `Plane endpoint returned HTTP ${response.status}.`;

  try {
    const payload = (await response.json()) as { message?: string; error?: string; detail?: string };
    return payload.message ?? payload.error ?? payload.detail ?? fallback;
  } catch {
    return fallback;
  }
};

const readResponsePayload = async (response: Response): Promise<{ id?: string; identifier?: string }> => {
  try {
    return (await response.json()) as { id?: string; identifier?: string };
  } catch {
    return {};
  }
};

const createPlaneHeaders = (request: ProjectManagementConnectorRequest, apiKey: string) => ({
  'content-type': 'application/json',
  'idempotency-key': request.idempotencyKey,
  'x-api-key': apiKey,
});

const createFailedReceipt = async (
  request: ProjectManagementConnectorRequest,
  now: string,
  response: Response,
): Promise<ProjectManagementConnectorReceipt> => ({
  ...createBaseReceipt(request, now),
  status: 'failed',
  errorCode: `PLANE_HTTP_${response.status}`,
  errorMessage: await extractErrorMessage(response),
  retryAfterSeconds: defaultRetryAfterSeconds,
});

const toPlaneWorkItemBody = (item: ProjectManagementAdapterItem) => ({
  name: item.title,
  description_html: item.body,
  priority: 'medium',
  labels: item.labels,
  external_source: 'cognitive-os',
  external_id: item.externalKey,
});

const toPlanePageBody = (document: ProjectManagementAdapterDocument) => ({
  name: document.title,
  description_html: document.body,
  labels: document.labels,
  external_source: 'cognitive-os',
  external_id: document.externalKey,
});

export async function runPlaneProjectManagementAdapter(
  request: ProjectManagementConnectorRequest,
  config: PlaneProjectManagementAdapterConfig,
): Promise<ProjectManagementConnectorReceipt> {
  const now = config.now?.() ?? new Date().toISOString();
  const baseReceipt = createBaseReceipt(request, now);

  if (!config.baseUrl || !config.workspaceSlug || !config.apiKey) {
    return {
      ...baseReceipt,
      status: 'blocked',
      errorCode: 'MISSING_PLANE_CONFIG',
      errorMessage: 'Plane connector requires baseUrl, workspaceSlug, and apiKey.',
    };
  }

  const fetchFn = config.fetchFn ?? fetch;
  const baseUrl = trimTrailingSlash(config.baseUrl);
  const projectUrl = `${baseUrl}/api/v1/workspaces/${config.workspaceSlug}/projects/`;
  const headers = createPlaneHeaders(request, config.apiKey);

  try {
    const projectResponse = await fetchFn(projectUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: request.body.project.name,
        identifier: request.body.project.key,
        description_html: request.body.project.description,
        external_source: 'cognitive-os',
        external_id: request.body.project.key,
      }),
    });

    if (!projectResponse.ok) {
      return createFailedReceipt(request, now, projectResponse);
    }

    const projectPayload = await readResponsePayload(projectResponse);
    const externalProjectId = projectPayload.id ?? `plane-${request.body.project.key}`;
    const itemUrl = `${baseUrl}/api/v1/workspaces/${config.workspaceSlug}/projects/${externalProjectId}/work-items/`;
    const pageUrl = `${baseUrl}/api/v1/workspaces/${config.workspaceSlug}/projects/${externalProjectId}/pages/`;
    const externalItemIds: ProjectManagementConnectorReceipt['externalItemIds'] = [];
    const externalDocumentIds: ProjectManagementConnectorReceipt['externalDocumentIds'] = [];

    for (const item of request.body.items) {
      const response = await fetchFn(itemUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(toPlaneWorkItemBody(item)),
      });

      if (!response.ok) {
        return createFailedReceipt(request, now, response);
      }

      const payload = await readResponsePayload(response);
      externalItemIds.push({
        externalKey: item.externalKey,
        externalId: payload.id ?? `plane-work-item-${item.externalKey}`,
      });
    }

    for (const document of request.body.documents) {
      const response = await fetchFn(pageUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(toPlanePageBody(document)),
      });

      if (!response.ok) {
        return createFailedReceipt(request, now, response);
      }

      const payload = await readResponsePayload(response);
      externalDocumentIds.push({
        externalKey: document.externalKey,
        externalId: payload.id ?? `plane-page-${document.externalKey}`,
      });
    }

    return {
      ...baseReceipt,
      status: 'accepted',
      externalProjectId,
      externalItemIds,
      externalDocumentIds,
    };
  } catch (error) {
    return {
      ...baseReceipt,
      status: 'failed',
      errorCode: 'PLANE_NETWORK_ERROR',
      errorMessage: error instanceof Error ? error.message : 'Plane endpoint is unreachable.',
      retryAfterSeconds: defaultRetryAfterSeconds,
    };
  }
}

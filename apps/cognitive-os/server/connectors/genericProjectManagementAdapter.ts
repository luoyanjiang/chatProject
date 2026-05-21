import type {
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
} from '../../src/domain/types';

export interface GenericProjectManagementAdapterConfig {
  endpointUrl?: string;
  authToken?: string;
  fetchFn?: typeof fetch;
  now?: () => string;
}

const defaultRetryAfterSeconds = 300;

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
  const fallback = `Generic project management endpoint returned HTTP ${response.status}.`;

  try {
    const payload = (await response.json()) as { message?: string; error?: string };
    return payload.message ?? payload.error ?? fallback;
  } catch {
    return fallback;
  }
};

export async function runGenericProjectManagementAdapter(
  request: ProjectManagementConnectorRequest,
  config: GenericProjectManagementAdapterConfig,
): Promise<ProjectManagementConnectorReceipt> {
  const now = config.now?.() ?? new Date().toISOString();
  const baseReceipt = createBaseReceipt(request, now);

  if (!config.endpointUrl) {
    return {
      ...baseReceipt,
      status: 'blocked',
      errorCode: 'MISSING_GENERIC_PM_ENDPOINT',
      errorMessage: 'Generic project management endpoint is not configured.',
    };
  }

  try {
    const response = await (config.fetchFn ?? fetch)(config.endpointUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotency-key': request.idempotencyKey,
        ...(config.authToken ? { authorization: `Bearer ${config.authToken}` } : {}),
      },
      body: JSON.stringify(request.body),
    });

    if (!response.ok) {
      return {
        ...baseReceipt,
        status: 'failed',
        errorCode: `HTTP_${response.status}`,
        errorMessage: await extractErrorMessage(response),
        retryAfterSeconds: defaultRetryAfterSeconds,
      };
    }

    const payload = (await response.json()) as Partial<ProjectManagementConnectorReceipt> & {
      projectId?: string;
      itemIds?: ProjectManagementConnectorReceipt['externalItemIds'];
      documentIds?: ProjectManagementConnectorReceipt['externalDocumentIds'];
    };

    return {
      ...baseReceipt,
      status: 'accepted',
      externalProjectId:
        payload.externalProjectId ?? payload.projectId ?? `${request.targetSystem}-${request.body.project.key}`,
      externalItemIds:
        payload.externalItemIds ??
        payload.itemIds ??
        request.body.items.map((item, index) => ({
          externalKey: item.externalKey,
          externalId: `${request.targetSystem}-item-${index + 1}`,
        })),
      externalDocumentIds:
        payload.externalDocumentIds ??
        payload.documentIds ??
        request.body.documents.map((document, index) => ({
          externalKey: document.externalKey,
          externalId: `${request.targetSystem}-doc-${index + 1}`,
        })),
    };
  } catch (error) {
    return {
      ...baseReceipt,
      status: 'failed',
      errorCode: 'NETWORK_ERROR',
      errorMessage: error instanceof Error ? error.message : 'Generic project management endpoint is unreachable.',
      retryAfterSeconds: defaultRetryAfterSeconds,
    };
  }
}

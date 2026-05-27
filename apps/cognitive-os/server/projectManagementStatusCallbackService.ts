import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';

export interface ProjectManagementStatusCallbackRelayOptions {
  workspaceId: string;
  backendBaseUrl: string;
  callback: ProjectManagementStatusCallback;
  actor?: string;
  fetchFn?: typeof fetch;
  serviceAccountId?: string;
  sharedSecret?: string;
  timestamp?: string;
}

export interface ProjectManagementStatusCallbackRelayResult {
  workspaceId: string;
  callbackId: string;
  callbackUrl: string;
  responseStatus: number;
  responseBody?: unknown;
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const readResponseBody = async (response: Response) => {
  const contentType = response.headers.get('content-type') ?? '';

  if (!contentType.includes('application/json')) {
    return undefined;
  }

  return response.json() as Promise<unknown>;
};

export async function runProjectManagementStatusCallbackRelay({
  actor = 'project-management-webhook',
  backendBaseUrl,
  callback,
  fetchFn = fetch,
  serviceAccountId,
  sharedSecret,
  timestamp = new Date().toISOString(),
  workspaceId,
}: ProjectManagementStatusCallbackRelayOptions): Promise<ProjectManagementStatusCallbackRelayResult> {
  const callbackUrl = `${trimTrailingSlash(backendBaseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/commands/project-management-status-callback`;
  const body = JSON.stringify({
    actor,
    callback,
  });
  const response = await fetchFn(callbackUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(serviceAccountId ? { 'x-cognitive-os-service-account-id': serviceAccountId } : {}),
      ...(sharedSecret
        ? {
            [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
              body,
              secret: sharedSecret,
              timestamp,
            }),
            [knowledgeCallbackTimestampHeader]: timestamp,
          }
        : {}),
    },
    body,
  });

  return {
    workspaceId,
    callbackId: callback.id,
    callbackUrl,
    responseStatus: response.status,
    responseBody: await readResponseBody(response),
  };
}

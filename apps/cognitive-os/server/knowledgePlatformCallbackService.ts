import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';

export interface KnowledgePlatformCallbackRelayOptions {
  workspaceId: string;
  backendBaseUrl: string;
  callback: KnowledgePlatformCallback;
  actor?: string;
  fetchFn?: typeof fetch;
  serviceAccountId?: string;
  sharedSecret?: string;
  timestamp?: string;
}

export interface KnowledgePlatformCallbackRelayResult {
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

export async function runKnowledgePlatformCallbackRelay({
  actor = 'Knowledge OS',
  backendBaseUrl,
  callback,
  fetchFn = fetch,
  serviceAccountId,
  sharedSecret,
  timestamp = new Date().toISOString(),
  workspaceId,
}: KnowledgePlatformCallbackRelayOptions): Promise<KnowledgePlatformCallbackRelayResult> {
  const callbackUrl = `${trimTrailingSlash(backendBaseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/commands/knowledge-platform-callback`;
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

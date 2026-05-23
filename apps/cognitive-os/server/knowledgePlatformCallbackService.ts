import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';

export interface KnowledgePlatformCallbackRelayOptions {
  workspaceId: string;
  backendBaseUrl: string;
  callback: KnowledgePlatformCallback;
  actor?: string;
  fetchFn?: typeof fetch;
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
  workspaceId,
}: KnowledgePlatformCallbackRelayOptions): Promise<KnowledgePlatformCallbackRelayResult> {
  const callbackUrl = `${trimTrailingSlash(backendBaseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/commands/knowledge-platform-callback`;
  const response = await fetchFn(callbackUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      actor,
      callback,
    }),
  });

  return {
    workspaceId,
    callbackId: callback.id,
    callbackUrl,
    responseStatus: response.status,
    responseBody: await readResponseBody(response),
  };
}

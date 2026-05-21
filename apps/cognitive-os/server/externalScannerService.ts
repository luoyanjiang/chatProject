import { buildMockExternalScannerResultPacket } from '../src/domain/channelInsights';
import type { ExternalInformationSource, ExternalScannerResultPacket } from '../src/domain/types';

export interface ExternalScannerServiceRunOptions {
  workspaceId: string;
  source: ExternalInformationSource;
  callbackBaseUrl: string;
  callbackPath: string;
  fetchFn?: typeof fetch;
  now?: () => string;
}

export interface ExternalScannerServiceRunResult {
  workspaceId: string;
  sourceId: string;
  callbackUrl: string;
  responseStatus: number;
  packet: ExternalScannerResultPacket;
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

export async function runExternalScannerServiceOnce({
  callbackBaseUrl,
  callbackPath,
  fetchFn = fetch,
  now,
  source,
  workspaceId,
}: ExternalScannerServiceRunOptions): Promise<ExternalScannerServiceRunResult> {
  const timestamp = now?.() ?? new Date().toISOString();
  const packet = buildMockExternalScannerResultPacket(source, timestamp);
  const callbackUrl = `${trimTrailingSlash(callbackBaseUrl)}${callbackPath.startsWith('/') ? '' : '/'}${callbackPath}`;
  const response = await fetchFn(callbackUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      workspaceId,
      packet,
    }),
  });

  return {
    workspaceId,
    sourceId: source.id,
    callbackUrl,
    responseStatus: response.status,
    packet,
  };
}

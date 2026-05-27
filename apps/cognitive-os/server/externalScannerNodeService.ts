import {
  runExternalScannerServiceCycle,
  type ExternalScannerServiceCycleResult,
} from './externalScannerService';

export interface ExternalScannerNodeServiceConfig {
  backendBaseUrl: string;
  workspaceId: string;
  tenantId?: string;
  serviceAccountId?: string;
}

export interface ExternalScannerNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  now?: () => string;
}

export function readExternalScannerNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): ExternalScannerNodeServiceConfig {
  const serviceAccountId = env.COGNITIVE_OS_SCANNER_SERVICE_ACCOUNT_ID ?? env.COGNITIVE_OS_SERVICE_ACCOUNT_ID;

  return {
    backendBaseUrl: env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180',
    workspaceId: env.COGNITIVE_OS_WORKSPACE_ID ?? 'default',
    ...(env.COGNITIVE_OS_TENANT_ID ? { tenantId: env.COGNITIVE_OS_TENANT_ID } : {}),
    ...(serviceAccountId ? { serviceAccountId } : {}),
  };
}

export async function runExternalScannerNodeService({
  env = process.env,
  fetchFn,
  now,
}: ExternalScannerNodeServiceOptions = {}): Promise<ExternalScannerServiceCycleResult> {
  const config = readExternalScannerNodeServiceConfig(env);

  return runExternalScannerServiceCycle({
    ...config,
    ...(fetchFn ? { fetchFn } : {}),
    ...(now ? { now } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runExternalScannerNodeService();

  console.log(
    JSON.stringify(
      {
        workspaceId: result.workspaceId,
        sourceCount: result.sourceCount,
        enabledSourceCount: result.enabledSourceCount,
        succeededCount: result.succeededCount,
        failedCount: result.failedCount,
      },
      null,
      2,
    ),
  );
}

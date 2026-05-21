import { runExternalScannerServiceCycle } from './externalScannerService';

if (import.meta.url === `file://${process.argv[1]}`) {
  const backendBaseUrl = process.env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180';
  const workspaceId = process.env.COGNITIVE_OS_WORKSPACE_ID ?? 'default';
  const result = await runExternalScannerServiceCycle({
    backendBaseUrl,
    workspaceId,
  });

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

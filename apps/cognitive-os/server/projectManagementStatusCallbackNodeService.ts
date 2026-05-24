import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import { runProjectManagementStatusCallbackRelay } from './projectManagementStatusCallbackService';

const buildDefaultCallback = (): ProjectManagementStatusCallback => {
  const now = new Date().toISOString();
  const targetSystem = process.env.COGNITIVE_OS_PM_TARGET_SYSTEM ?? 'plane';
  const projectPackageId = process.env.COGNITIVE_OS_PM_PROJECT_PACKAGE_ID ?? 'pip-idea-roi';

  if (!['generic', 'plane', 'linear', 'jira', 'feishu'].includes(targetSystem)) {
    throw new Error(`Unsupported project management target system ${targetSystem}.`);
  }

  return {
    id: `pm-status-cli-${targetSystem}-${projectPackageId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    targetSystem: targetSystem as ProjectManagementStatusCallback['targetSystem'],
    projectPackageId,
    externalProjectId: process.env.COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID ?? `${targetSystem}-${projectPackageId}`,
    status: 'needs_review',
    summary: process.env.COGNITIVE_OS_PM_STATUS_SUMMARY ?? '项目管理平台回写：上线任务已完成，等待复盘。',
    occurredAt: now,
  };
};

const parseCallback = (): ProjectManagementStatusCallback => {
  const rawCallback = process.env.COGNITIVE_OS_PM_STATUS_CALLBACK_JSON;

  if (!rawCallback) {
    return buildDefaultCallback();
  }

  return JSON.parse(rawCallback) as ProjectManagementStatusCallback;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const backendBaseUrl = process.env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180';
  const workspaceId = process.env.COGNITIVE_OS_WORKSPACE_ID ?? 'default';
  const actor = process.env.COGNITIVE_OS_PM_ACTOR ?? 'Project Management Webhook';
  const sharedSecret = process.env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET;
  const result = await runProjectManagementStatusCallbackRelay({
    actor,
    backendBaseUrl,
    callback: parseCallback(),
    sharedSecret,
    workspaceId,
  });

  console.log(
    JSON.stringify(
      {
        workspaceId: result.workspaceId,
        callbackId: result.callbackId,
        callbackUrl: result.callbackUrl,
        responseStatus: result.responseStatus,
      },
      null,
      2,
    ),
  );
}

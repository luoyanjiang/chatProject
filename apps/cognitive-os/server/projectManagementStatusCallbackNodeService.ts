import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import {
  runProjectManagementStatusCallbackRelay,
  type ProjectManagementStatusCallbackRelayResult,
} from './projectManagementStatusCallbackService';

export interface ProjectManagementStatusCallbackNodeServiceConfig {
  workspaceId: string;
  backendBaseUrl: string;
  callback: ProjectManagementStatusCallback;
  actor: string;
  serviceAccountId?: string;
  sharedSecret?: string;
}

export interface ProjectManagementStatusCallbackNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  timestamp?: string;
}

const buildDefaultCallback = (env: Record<string, string | undefined>): ProjectManagementStatusCallback => {
  const now = new Date().toISOString();
  const targetSystem = env.COGNITIVE_OS_PM_TARGET_SYSTEM ?? 'plane';
  const projectPackageId = env.COGNITIVE_OS_PM_PROJECT_PACKAGE_ID ?? 'pip-idea-roi';

  if (!['generic', 'plane', 'linear', 'jira', 'feishu'].includes(targetSystem)) {
    throw new Error(`Unsupported project management target system ${targetSystem}.`);
  }

  return {
    id: `pm-status-cli-${targetSystem}-${projectPackageId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    targetSystem: targetSystem as ProjectManagementStatusCallback['targetSystem'],
    projectPackageId,
    externalProjectId: env.COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID ?? `${targetSystem}-${projectPackageId}`,
    status: 'needs_review',
    summary: env.COGNITIVE_OS_PM_STATUS_SUMMARY ?? '项目管理平台回写：上线任务已完成，等待复盘。',
    occurredAt: now,
  };
};

const parseCallback = (env: Record<string, string | undefined>): ProjectManagementStatusCallback => {
  const rawCallback = env.COGNITIVE_OS_PM_STATUS_CALLBACK_JSON;

  if (!rawCallback) {
    return buildDefaultCallback(env);
  }

  return JSON.parse(rawCallback) as ProjectManagementStatusCallback;
};

export function readProjectManagementStatusCallbackNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): ProjectManagementStatusCallbackNodeServiceConfig {
  const serviceAccountId = env.COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID ?? env.COGNITIVE_OS_SERVICE_ACCOUNT_ID;

  return {
    actor: env.COGNITIVE_OS_PM_ACTOR ?? 'Project Management Webhook',
    backendBaseUrl: env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180',
    callback: parseCallback(env),
    workspaceId: env.COGNITIVE_OS_WORKSPACE_ID ?? 'default',
    ...(serviceAccountId ? { serviceAccountId } : {}),
    ...(env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET
      ? { sharedSecret: env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET }
      : {}),
  };
}

export async function runProjectManagementStatusCallbackNodeService({
  env = process.env,
  fetchFn,
  timestamp,
}: ProjectManagementStatusCallbackNodeServiceOptions = {}): Promise<ProjectManagementStatusCallbackRelayResult> {
  return runProjectManagementStatusCallbackRelay({
    ...readProjectManagementStatusCallbackNodeServiceConfig(env),
    ...(fetchFn ? { fetchFn } : {}),
    ...(timestamp ? { timestamp } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runProjectManagementStatusCallbackNodeService();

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

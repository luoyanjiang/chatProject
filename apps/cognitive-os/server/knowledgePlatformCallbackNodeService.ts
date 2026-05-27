import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';
import {
  runKnowledgePlatformCallbackRelay,
  type KnowledgePlatformCallbackRelayResult,
} from './knowledgePlatformCallbackService';

export interface KnowledgePlatformCallbackNodeServiceConfig {
  workspaceId: string;
  backendBaseUrl: string;
  callback: KnowledgePlatformCallback;
  actor: string;
  serviceAccountId?: string;
  sharedSecret?: string;
}

export interface KnowledgePlatformCallbackNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  timestamp?: string;
}

const buildDefaultCallback = (env: Record<string, string | undefined>): KnowledgePlatformCallback => {
  const now = new Date().toISOString();
  const channelId = env.COGNITIVE_OS_KNOWLEDGE_CHANNEL_ID ?? 'channel-sales';
  const opportunityId = env.COGNITIVE_OS_KNOWLEDGE_OPPORTUNITY_ID;

  return {
    id: `callback-cli-${channelId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    kind: 'knowledgeGapConfirmed',
    channelId,
    opportunityId,
    summary: env.COGNITIVE_OS_KNOWLEDGE_CALLBACK_SUMMARY ?? '知识平台确认当前机会仍缺少可靠行业样本。',
    ontologyRefs: (env.COGNITIVE_OS_KNOWLEDGE_ONTOLOGY_REFS ?? 'ontology:roi-proof')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    sourceRefs: opportunityId ? [`opportunity:${opportunityId}`] : [`channel:${channelId}`],
    occurredAt: now,
  };
};

const parseCallback = (env: Record<string, string | undefined>): KnowledgePlatformCallback => {
  const rawCallback = env.COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON;

  if (!rawCallback) {
    return buildDefaultCallback(env);
  }

  return JSON.parse(rawCallback) as KnowledgePlatformCallback;
};

export function readKnowledgePlatformCallbackNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): KnowledgePlatformCallbackNodeServiceConfig {
  const serviceAccountId =
    env.COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_KNOWLEDGE_PLATFORM_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_SERVICE_ACCOUNT_ID;

  return {
    actor: env.COGNITIVE_OS_KNOWLEDGE_ACTOR ?? 'Knowledge OS',
    backendBaseUrl: env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180',
    callback: parseCallback(env),
    workspaceId: env.COGNITIVE_OS_WORKSPACE_ID ?? 'default',
    ...(serviceAccountId ? { serviceAccountId } : {}),
    ...(env.KNOWLEDGE_CALLBACK_SHARED_SECRET ? { sharedSecret: env.KNOWLEDGE_CALLBACK_SHARED_SECRET } : {}),
  };
}

export async function runKnowledgePlatformCallbackNodeService({
  env = process.env,
  fetchFn,
  timestamp,
}: KnowledgePlatformCallbackNodeServiceOptions = {}): Promise<KnowledgePlatformCallbackRelayResult> {
  return runKnowledgePlatformCallbackRelay({
    ...readKnowledgePlatformCallbackNodeServiceConfig(env),
    ...(fetchFn ? { fetchFn } : {}),
    ...(timestamp ? { timestamp } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runKnowledgePlatformCallbackNodeService();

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

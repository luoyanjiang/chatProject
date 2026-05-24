import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';
import { runKnowledgePlatformCallbackRelay } from './knowledgePlatformCallbackService';

const buildDefaultCallback = (): KnowledgePlatformCallback => {
  const now = new Date().toISOString();
  const channelId = process.env.COGNITIVE_OS_KNOWLEDGE_CHANNEL_ID ?? 'channel-sales';
  const opportunityId = process.env.COGNITIVE_OS_KNOWLEDGE_OPPORTUNITY_ID;

  return {
    id: `callback-cli-${channelId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    kind: 'knowledgeGapConfirmed',
    channelId,
    opportunityId,
    summary: process.env.COGNITIVE_OS_KNOWLEDGE_CALLBACK_SUMMARY ?? '知识平台确认当前机会仍缺少可靠行业样本。',
    ontologyRefs: (process.env.COGNITIVE_OS_KNOWLEDGE_ONTOLOGY_REFS ?? 'ontology:roi-proof')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    sourceRefs: opportunityId ? [`opportunity:${opportunityId}`] : [`channel:${channelId}`],
    occurredAt: now,
  };
};

const parseCallback = (): KnowledgePlatformCallback => {
  const rawCallback = process.env.COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON;

  if (!rawCallback) {
    return buildDefaultCallback();
  }

  return JSON.parse(rawCallback) as KnowledgePlatformCallback;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const backendBaseUrl = process.env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180';
  const workspaceId = process.env.COGNITIVE_OS_WORKSPACE_ID ?? 'default';
  const actor = process.env.COGNITIVE_OS_KNOWLEDGE_ACTOR ?? 'Knowledge OS';
  const sharedSecret = process.env.KNOWLEDGE_CALLBACK_SHARED_SECRET;
  const result = await runKnowledgePlatformCallbackRelay({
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

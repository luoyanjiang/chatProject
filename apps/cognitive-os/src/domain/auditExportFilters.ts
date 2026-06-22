import type { AuditEvent } from './types';

export type AuditExportIntegrationFilter = 'all' | 'agenthub' | 'ontocore' | 'slack_fanout' | 'jira_fanout';

const metadataText = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return typeof value === 'string' ? value : undefined;
};

const metadataSourceRefs = (metadata: Record<string, unknown> | undefined) => {
  const value = metadata?.sourceRefs;

  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
};

const eventRefs = (event: AuditEvent) => [...(event.sourceRefs ?? []), ...metadataSourceRefs(event.metadata)];

const eventSearchText = (event: AuditEvent) =>
  [
    event.action,
    event.actor,
    event.targetId,
    event.targetType,
    event.summary,
    metadataText(event.metadata, 'fanoutTarget'),
    metadataText(event.metadata, 'callbackKind'),
    metadataText(event.metadata, 'targetSystem'),
    metadataText(event.metadata, 'externalSystem'),
    ...eventRefs(event),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

const hasAgentHubEvidence = (event: AuditEvent) => eventSearchText(event).includes('agenthub');

const hasOntoCoreEvidence = (event: AuditEvent) => {
  const text = eventSearchText(event);

  return (
    event.action === 'knowledge.callback_received' ||
    event.action.startsWith('knowledge.callback_fanout_') ||
    event.targetType === 'KnowledgeInteractionRecord' ||
    metadataText(event.metadata, 'callbackKind') === 'ontologyChangeTaskCreated' ||
    text.includes('knowledge-callback:') ||
    text.includes('ontology')
  );
};

const fanoutTarget = (event: AuditEvent) => metadataText(event.metadata, 'fanoutTarget')?.toLowerCase();

export const isNexaosIntegrationAuditEvent = (
  event: AuditEvent,
  integration: Exclude<AuditExportIntegrationFilter, 'all'>,
) => {
  if (integration === 'agenthub') {
    return hasAgentHubEvidence(event);
  }

  if (integration === 'ontocore') {
    return hasOntoCoreEvidence(event);
  }

  if (integration === 'slack_fanout') {
    return event.action.startsWith('knowledge.callback_fanout_') && fanoutTarget(event) === 'slack';
  }

  return event.action.startsWith('knowledge.callback_fanout_') && fanoutTarget(event) === 'jira';
};

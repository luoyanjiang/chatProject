import type { CognitiveOsBackendWorkerOperations } from './backendApi';
import type { CognitiveOsSnapshot } from './mockApi';
import type { Channel, ChannelMessage, IdeaRecord } from './types';

export interface BackendResourceHydrationInput {
  channels?: Channel[];
  channelMessages?: ChannelMessage[];
  ideas?: IdeaRecord[];
  workerOperations?: CognitiveOsBackendWorkerOperations;
}

export function hydrateSnapshotWithBackendResources(
  snapshot: CognitiveOsSnapshot,
  resources: BackendResourceHydrationInput,
): CognitiveOsSnapshot {
  return {
    ...snapshot,
    channels: resources.channels ?? snapshot.channels,
    channelMessages: resources.channelMessages ?? snapshot.channelMessages,
    ideas: resources.ideas ?? snapshot.ideas,
    backendWorkerCycles: resources.workerOperations?.backendWorkerCycles ?? snapshot.backendWorkerCycles,
    connectorJobs: resources.workerOperations?.connectorJobs
      ? Object.fromEntries(resources.workerOperations.connectorJobs.map((job) => [job.id, job]))
      : snapshot.connectorJobs,
    workflowOutboxItems: resources.workerOperations?.workflowOutboxItems ?? snapshot.workflowOutboxItems,
    workflowOutboxWorkerRuns:
      resources.workerOperations?.workflowOutboxWorkerRuns ?? snapshot.workflowOutboxWorkerRuns,
  };
}

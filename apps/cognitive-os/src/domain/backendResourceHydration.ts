import type { CognitiveOsBackendWorkerOperations } from './backendApi';
import type { CognitiveOsSnapshot } from './mockApi';
import type {
  Channel,
  ChannelMessage,
  AgentRuntimeRun,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
} from './types';

export interface BackendResourceHydrationInput {
  channels?: Channel[];
  channelMessages?: ChannelMessage[];
  externalInformationScanRuns?: ExternalInformationScanRun[];
  externalInformationSources?: ExternalInformationSource[];
  externalScannerJobs?: ExternalScannerJob[];
  ideas?: IdeaRecord[];
  agentRuntimeRuns?: AgentRuntimeRun[];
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
    externalInformationScanRuns: resources.externalInformationScanRuns ?? snapshot.externalInformationScanRuns,
    externalInformationSources: resources.externalInformationSources ?? snapshot.externalInformationSources,
    externalScannerJobs: resources.externalScannerJobs ?? snapshot.externalScannerJobs,
    ideas: resources.ideas ?? snapshot.ideas,
    agentRuntimeRuns:
      resources.agentRuntimeRuns ?? resources.workerOperations?.agentRuntimeRuns ?? snapshot.agentRuntimeRuns,
    backendWorkerCycles: resources.workerOperations?.backendWorkerCycles ?? snapshot.backendWorkerCycles,
    connectorJobs: resources.workerOperations?.connectorJobs
      ? Object.fromEntries(resources.workerOperations.connectorJobs.map((job) => [job.id, job]))
      : snapshot.connectorJobs,
    workflowOutboxItems: resources.workerOperations?.workflowOutboxItems ?? snapshot.workflowOutboxItems,
    workflowOutboxWorkerRuns:
      resources.workerOperations?.workflowOutboxWorkerRuns ?? snapshot.workflowOutboxWorkerRuns,
  };
}

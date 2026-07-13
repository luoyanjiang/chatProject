import {
  useCallback,
  useEffect,
  useState,
} from 'react';
import type { SignalHubInboxFilterKey } from '../components/SignalHubInboxView';
import {
  type CognitiveOsApiContract,
  type CognitiveOsBackendHealth,
  type CognitiveOsBackendPostLaunchReviewBundle,
  type CognitiveOsBackendReadiness,
  type JiraConnectorValidationResult,
  type PlaneConnectorValidationResult,
} from '../domain/backendApi';
import {
  type BackendResourceMutationBatchReceipt,
} from '../domain/backendResourceMutations';
import {
  defaultChannelTreeExpansion,
  resolveChannelNavigationGroup,
  type ChannelNavigationGroupKey,
  type ChannelTreeExpansionState,
} from '../domain/channelNavigation';
import {
  type EnterpriseRoleBinding,
} from '../domain/enterpriseAccess';
import type { AdminApprovalToken } from '../domain/identityAccess';
import type { AppNavigationThemeKey } from '../domain/appNavThemeModel';
import type { ChannelCanvasDocumentWidthKey } from '../domain/channelCanvasDocumentWidthModel';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  type AgentModelDryRunResult,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type { PersonalAgentWorkflowDraft } from '../domain/channelWorkflowDrafts';
import type { SignalHubSearchSubscription } from '../domain/signalHubSearchSubscriptions';
import type {
  ActionItem,
  AgentFeedbackRecord,
  AgentMemoryRecord,
  AgentRecommendationProposal,
  AgentRuntimeRun,
  AgentSkillDefinition,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelMember,
  ChannelMessage,
  ChannelSmartLinkKey,
  CognitiveDiff,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ContextSignalProjection,
  ContextSnapshotProjection,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  ManagedAgentDefinition,
  Opportunity,
  PersonalAgentWorkflowDraftSubmissionReceipt,
  ProductionWorkOrder,
  ProductionWorkOrderStatus,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  RiskLevel,
  Signal,
  Topic,
  WorkOrderLearningEntry,
} from '../domain/types';
import {
  type InnovationOperationsReadModel,
  type WorkerOperationsOverview,
} from '../domain/workerOperations';
import {
  createAllOrganizationScope,
  isChannelWorkspaceView,
  resolveChannelLifecycleStageFromTab,
  resolveChannelTabFromSmartLink,
  resolveChannelTabFromView,
  resolveWorkspaceViewForChannelTab,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
  type UserChannelPreference,
} from '../domain/workspaceNavigation';
import {
  type IdeaCandidateFeedbackCounts,
} from '../domain/channelInsights';
import {
  type WorkflowOutboxItem,
  type WorkflowOutboxWorkerRun,
} from '../domain/workflowOutbox';
import type { ViewKey } from './appNavigationModel';
import {
  loadAppSnapshotHydration,
  persistAppSnapshot,
} from './appSnapshotHydration';
import {
  initialSnapshot,
} from './appRuntime';

export function useAppSnapshotState() {
  const [activeView, setActiveView] = useState<ViewKey>(initialSnapshot.uiState.activeView);
  const [channelRows, setChannelRows] = useState<Channel[]>(initialSnapshot.channels);
  const [channelSections, setChannelSections] = useState<CognitiveOsSnapshot['channelSections']>(
    initialSnapshot.channelSections,
  );
  const [channelThreads, setChannelThreads] = useState<CognitiveOsSnapshot['channelThreads']>(
    initialSnapshot.channelThreads,
  );
  const [channelDiscussions, setChannelDiscussions] = useState<CognitiveOsSnapshot['channelDiscussions']>(
    initialSnapshot.channelDiscussions,
  );
  const [channelPinnedItems, setChannelPinnedItems] = useState<CognitiveOsSnapshot['channelPinnedItems']>(
    initialSnapshot.channelPinnedItems,
  );
  const [channelCanvases, setChannelCanvases] = useState<CognitiveOsSnapshot['channelCanvases']>(
    initialSnapshot.channelCanvases,
  );
  const [channelCanvasBlocks, setChannelCanvasBlocks] = useState<CognitiveOsSnapshot['channelCanvasBlocks']>(
    initialSnapshot.channelCanvasBlocks,
  );
  const [channelLists, setChannelLists] = useState<CognitiveOsSnapshot['channelLists']>(initialSnapshot.channelLists);
  const [channelListItems, setChannelListItems] = useState<CognitiveOsSnapshot['channelListItems']>(
    initialSnapshot.channelListItems,
  );
  const [channelHuddleNotes, setChannelHuddleNotes] = useState<CognitiveOsSnapshot['channelHuddleNotes']>(
    initialSnapshot.channelHuddleNotes,
  );
  const [channelWorkflowDrafts, setChannelWorkflowDrafts] = useState<CognitiveOsSnapshot['channelWorkflowDrafts']>(
    initialSnapshot.channelWorkflowDrafts,
  );
  const [channelWorkflowRuns, setChannelWorkflowRuns] = useState<CognitiveOsSnapshot['channelWorkflowRuns']>(
    initialSnapshot.channelWorkflowRuns,
  );
  const [workflowReliabilityRecords, setWorkflowReliabilityRecords] = useState<
    CognitiveOsSnapshot['workflowReliabilityRecords']
  >(initialSnapshot.workflowReliabilityRecords);
  const [pendingChannelListFocusItemId, setPendingChannelListFocusItemId] = useState<string | undefined>();
  const [pendingChannelListFocusListId, setPendingChannelListFocusListId] = useState<string | undefined>();
  const [pendingChannelCanvasFocusCanvasId, setPendingChannelCanvasFocusCanvasId] = useState<string | undefined>();
  const [pendingChannelCanvasFocusBlockId, setPendingChannelCanvasFocusBlockId] = useState<string | undefined>();
  const [channelMemberRows, setChannelMemberRows] = useState<ChannelMember[]>(initialSnapshot.channelMembers);
  const [topicRows, setTopicRows] = useState<Topic[]>(initialSnapshot.topics);
  const [cognitiveDiffRows, setCognitiveDiffRows] = useState<CognitiveDiff[]>(initialSnapshot.cognitiveDiffs);
  const [externalInformationSourceRows, setExternalInformationSourceRows] = useState<ExternalInformationSource[]>(
    initialSnapshot.externalInformationSources,
  );
  const [externalScannerJobRows, setExternalScannerJobRows] = useState<ExternalScannerJob[]>(
    initialSnapshot.externalScannerJobs,
  );
  const [externalInformationScanRunRows, setExternalInformationScanRunRows] = useState<ExternalInformationScanRun[]>(
    initialSnapshot.externalInformationScanRuns,
  );
  const [selectedChannelId, setSelectedChannelId] = useState(initialSnapshot.uiState.selectedChannelId);
  const [activeChannelSmartLink, setActiveChannelSmartLink] = useState<ChannelSmartLinkKey>(
    initialSnapshot.uiState.activeChannelSmartLink,
  );
  const [activeChannelTab, setActiveChannelTab] = useState<ChannelWorkspaceTabKey>(
    initialSnapshot.uiState.activeChannelTab,
  );
  const [activeChannelLifecycleStage, setActiveChannelLifecycleStage] = useState<ChannelLifecycleStageKey>(
    resolveChannelLifecycleStageFromTab(
      initialSnapshot.uiState.activeChannelLifecycleStage,
      resolveChannelLifecycleStageFromTab(initialSnapshot.uiState.activeChannelTab),
    ),
  );
  const [activeChannelNavigationGroup, setActiveChannelNavigationGroup] = useState<ChannelNavigationGroupKey>(
    initialSnapshot.uiState.activeView === 'channelManagement'
      ? 'management'
      : resolveChannelNavigationGroup(
          initialSnapshot.channels.find((channel) => channel.id === initialSnapshot.uiState.selectedChannelId) ??
            initialSnapshot.channels[0],
        ),
  );
  const [channelTreeExpansion, setChannelTreeExpansion] = useState<ChannelTreeExpansionState>(
    defaultChannelTreeExpansion,
  );
  const [organizationScope, setOrganizationScope] = useState<OrganizationScope>(createAllOrganizationScope());
  const [ideaRows, setIdeaRows] = useState<IdeaRecord[]>(initialSnapshot.ideas);
  const [selectedIdeaId, setSelectedIdeaId] = useState(initialSnapshot.uiState.selectedIdeaId);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskLevel>('L0');
  const [signalHubInboxFilter, setSignalHubInboxFilter] = useState<SignalHubInboxFilterKey>('all');
  const [handledSignalHubInboxItemIds, setHandledSignalHubInboxItemIds] = useState<string[]>([]);
  const [savedSearchSubscriptions, setSavedSearchSubscriptions] = useState<SignalHubSearchSubscription[]>(
    initialSnapshot.savedSearchSubscriptions,
  );
  const [actions, setActions] = useState<ActionItem[]>(initialSnapshot.actions);
  const [signalRows, setSignalRows] = useState<Signal[]>(initialSnapshot.signals);
  const [opportunityRows, setOpportunityRows] = useState<Opportunity[]>(initialSnapshot.opportunities);
  const [knowledgeCandidates, setKnowledgeCandidates] = useState<KnowledgeCandidate[]>(
    initialSnapshot.knowledgeCandidates,
  );
  const [knowledgeInteractionRecords, setKnowledgeInteractionRecords] = useState<KnowledgeInteractionRecord[]>(
    initialSnapshot.knowledgeInteractionRecords,
  );
  const [userChannelPreferences, setUserChannelPreferences] = useState<Record<string, UserChannelPreference>>(
    initialSnapshot.userChannelPreferences,
  );
  const [projectStatuses, setProjectStatuses] =
    useState<Record<string, ProjectInitiationPackage['status']>>(initialSnapshot.projectStatuses);
  const [handoffStatuses, setHandoffStatuses] =
    useState<Record<string, ProjectHandoffPayload['status']>>(initialSnapshot.handoffStatuses);
  const [handoffTargetSystem, setHandoffTargetSystem] = useState<ProjectManagementTargetSystem>(
    initialSnapshot.uiState.handoffTargetSystem,
  );
  const [navigationTheme, setNavigationTheme] = useState<AppNavigationThemeKey>(
    initialSnapshot.uiState.navigationTheme,
  );
  const [documentCanvasWidth, setDocumentCanvasWidth] = useState<ChannelCanvasDocumentWidthKey>(
    initialSnapshot.uiState.documentCanvasWidth,
  );
  const [workOrderStatusFilter, setWorkOrderStatusFilter] = useState<ProductionWorkOrderStatus | 'all'>('all');
  const [workOrderOverrides, setWorkOrderOverrides] =
    useState<Record<string, ProductionWorkOrder>>(initialSnapshot.workOrderOverrides);
  const [projectDashboardOverrides, setProjectDashboardOverrides] = useState<
    CognitiveOsSnapshot['projectDashboardOverrides']
  >(initialSnapshot.projectDashboardOverrides);
  const [learningEntryOverrides, setLearningEntryOverrides] =
    useState<Record<string, WorkOrderLearningEntry>>(initialSnapshot.learningEntryOverrides);
  const [promotedReviewActionIds, setPromotedReviewActionIds] =
    useState<Record<string, boolean>>(initialSnapshot.promotedReviewActionIds);
  const [channelKnowledgePacketStatuses, setChannelKnowledgePacketStatuses] = useState<
    Record<string, ChannelKnowledgePacket['reviewStatus']>
  >(initialSnapshot.channelKnowledgePacketStatuses);
  const [channelIdeaCandidateStatuses, setChannelIdeaCandidateStatuses] = useState<
    Record<string, ChannelIdeaCandidate['reviewStatus']>
  >(initialSnapshot.channelIdeaCandidateStatuses);
  const [channelIdeaCandidateFeedbackCounts, setChannelIdeaCandidateFeedbackCounts] = useState<
    Record<string, IdeaCandidateFeedbackCounts>
  >(initialSnapshot.channelIdeaCandidateFeedbackCounts);
  const [ideaResearchDossierStatuses, setIdeaResearchDossierStatuses] = useState<
    Record<string, IdeaResearchDossier['status']>
  >(initialSnapshot.ideaResearchDossierStatuses);
  const [connectorJobStatusFilter, setConnectorJobStatusFilter] = useState<ProjectManagementConnectorJobStatus | 'all'>(
    'all',
  );
  const [connectorConfigs, setConnectorConfigs] =
    useState<Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>>(initialSnapshot.connectorConfigs);
  const [connectorJobs, setConnectorJobs] =
    useState<Record<string, ProjectManagementConnectorJob>>(initialSnapshot.connectorJobs);
  const [connectorRequests, setConnectorRequests] =
    useState<Record<string, ProjectManagementConnectorRequest>>(initialSnapshot.connectorRequests);
  const [connectorRemediationRecords, setConnectorRemediationRecords] = useState<ConnectorRemediationRecord[]>(
    initialSnapshot.connectorRemediationRecords,
  );
  const [agentModelProviders, setAgentModelProviders] = useState<AgentModelProviderCatalogItem[]>(
    initialSnapshot.agentModelProviders,
  );
  const [agentModelRoutes, setAgentModelRoutes] = useState<AgentModelRoute[]>(initialSnapshot.agentModelRoutes);
  const [managedAgents, setManagedAgents] = useState<ManagedAgentDefinition[]>(initialSnapshot.managedAgents);
  const [contextSignals, setContextSignals] = useState<ContextSignalProjection[]>(initialSnapshot.contextSignals);
  const [contextSnapshots, setContextSnapshots] = useState<ContextSnapshotProjection[]>(initialSnapshot.contextSnapshots);
  const [agentFeedbackRecords, setAgentFeedbackRecords] = useState<AgentFeedbackRecord[]>(
    initialSnapshot.agentFeedbackRecords,
  );
  const [agentRecommendationProposals, setAgentRecommendationProposals] = useState<AgentRecommendationProposal[]>(
    initialSnapshot.agentRecommendationProposals,
  );
  const [personalAgentWorkflowDrafts, setPersonalAgentWorkflowDrafts] = useState<PersonalAgentWorkflowDraft[]>(
    initialSnapshot.personalAgentWorkflowDrafts,
  );
  const [personalAgentSubmissionReceipts, setPersonalAgentSubmissionReceipts] = useState<
    PersonalAgentWorkflowDraftSubmissionReceipt[]
  >(initialSnapshot.personalAgentSubmissionReceipts);
  const [agentSkills, setAgentSkills] = useState<AgentSkillDefinition[]>(initialSnapshot.agentSkills);
  const [agentMemories, setAgentMemories] = useState<AgentMemoryRecord[]>(initialSnapshot.agentMemories);
  const [serviceCredentials, setServiceCredentials] = useState<AgentModelServiceCredential[]>(
    initialSnapshot.serviceCredentials,
  );
  const [roleBindings, setRoleBindings] = useState<EnterpriseRoleBinding[]>(initialSnapshot.roleBindings);
  const [agentModelDryRunResults, setAgentModelDryRunResults] = useState<Record<string, AgentModelDryRunResult>>({});
  const [backendWorkerCycles, setBackendWorkerCycles] = useState<BackendWorkerCycleRun[]>(
    initialSnapshot.backendWorkerCycles,
  );
  const [backendResourceMutationReceipts, setBackendResourceMutationReceipts] = useState<
    BackendResourceMutationBatchReceipt[]
  >(initialSnapshot.backendResourceMutationReceipts);
  const [notificationDeliveryIntents, setNotificationDeliveryIntents] = useState<
    CognitiveOsSnapshot['notificationDeliveryIntents']
  >(initialSnapshot.notificationDeliveryIntents);
  const [notificationDeliveryReceipts, setNotificationDeliveryReceipts] = useState<
    CognitiveOsSnapshot['notificationDeliveryReceipts']
  >(initialSnapshot.notificationDeliveryReceipts);
  const [agentRuntimeRuns, setAgentRuntimeRuns] = useState<AgentRuntimeRun[]>(initialSnapshot.agentRuntimeRuns);
  const [workflowOutboxItems, setWorkflowOutboxItems] = useState<WorkflowOutboxItem[]>(
    initialSnapshot.workflowOutboxItems,
  );
  const [workflowOutboxWorkerRuns, setWorkflowOutboxWorkerRuns] = useState<WorkflowOutboxWorkerRun[]>(
    initialSnapshot.workflowOutboxWorkerRuns,
  );
  const [connectorWorkerRuns, setConnectorWorkerRuns] = useState<ConnectorWorkerRun[]>(
    initialSnapshot.connectorWorkerRuns,
  );
  const [channelMessageRows, setChannelMessageRows] = useState<ChannelMessage[]>(initialSnapshot.channelMessages);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(initialSnapshot.auditEvents);
  // 立项评审池快照：并入快照持久化层（刷新/离线不丢）。
  const [projectInitiationSnapshots, setProjectInitiationSnapshots] = useState<
    CognitiveOsSnapshot['projectInitiationSnapshots']
  >(initialSnapshot.projectInitiationSnapshots);
  // 私信消息（Phase 2a）：并入快照持久化层（刷新不丢）。
  const [directMessageRows, setDirectMessageRows] = useState<CognitiveOsSnapshot['directMessages']>(
    initialSnapshot.directMessages,
  );
  const [auditExportStatus, setAuditExportStatus] = useState<string>();
  const [isSnapshotLoaded, setIsSnapshotLoaded] = useState(false);
  const [isAiEventPanelOpen, setIsAiEventPanelOpen] = useState(false);
  const [isAiEventPanelDismissed, setIsAiEventPanelDismissed] = useState(false);
  const [planeValidationResult, setPlaneValidationResult] = useState<PlaneConnectorValidationResult | undefined>();
  const [jiraValidationResult, setJiraValidationResult] = useState<JiraConnectorValidationResult | undefined>();
  const [backendHealth, setBackendHealth] = useState<CognitiveOsBackendHealth | undefined>();
  const [backendReadiness, setBackendReadiness] = useState<CognitiveOsBackendReadiness | undefined>();
  const [backendApiContract, setBackendApiContract] = useState<CognitiveOsApiContract | undefined>();
  const [isBackendOfflineFallback, setIsBackendOfflineFallback] = useState(false);
  const [backendInnovationOperations, setBackendInnovationOperations] = useState<
    InnovationOperationsReadModel | undefined
  >();
  const [backendWorkerOperationsOverview, setBackendWorkerOperationsOverview] = useState<
    WorkerOperationsOverview | undefined
  >();
  const [projectApprovalGrants, setProjectApprovalGrants] = useState<Record<string, AdminApprovalToken>>({});
  const [projectApprovalGrantMessages, setProjectApprovalGrantMessages] = useState<Record<string, string>>({});
  const [backendPostLaunchReviewBundles, setBackendPostLaunchReviewBundles] = useState<
    Record<string, CognitiveOsBackendPostLaunchReviewBundle>
  >({});
  const [postLaunchReviewRefreshMessages, setPostLaunchReviewRefreshMessages] = useState<Record<string, string>>({});
  const [learningLoopImpactMessages, setLearningLoopImpactMessages] = useState<Record<string, string>>({});

  const buildCurrentSnapshot = useCallback((): CognitiveOsSnapshot => ({
    schemaVersion: initialSnapshot.schemaVersion,
    persistedAt: new Date().toISOString(),
    uiState: {
      activeView,
      selectedChannelId,
      selectedIdeaId,
      activeChannelTab,
      activeChannelLifecycleStage,
      activeChannelSmartLink,
      handoffTargetSystem,
      navigationTheme,
      documentCanvasWidth,
    },
    channels: channelRows,
    channelSections,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
    channelWorkflowDrafts,
    channelWorkflowRuns,
    workflowReliabilityRecords,
    channelMembers: channelMemberRows,
    channelMessages: channelMessageRows,
    topics: topicRows,
    cognitiveDiffs: cognitiveDiffRows,
    externalInformationSources: externalInformationSourceRows,
    externalScannerJobs: externalScannerJobRows,
    externalInformationScanRuns: externalInformationScanRunRows,
    actions,
    signals: signalRows,
    opportunities: opportunityRows,
    ideas: ideaRows,
    knowledgeInteractionRecords,
    knowledgeCandidates,
    userChannelPreferences,
    projectStatuses,
    handoffStatuses,
    workOrderOverrides,
    projectDashboardOverrides,
    learningEntryOverrides,
    promotedReviewActionIds,
    channelKnowledgePacketStatuses,
    channelIdeaCandidateStatuses,
    channelIdeaCandidateFeedbackCounts,
    ideaResearchDossierStatuses,
    connectorConfigs,
    connectorJobs,
    connectorRequests,
    connectorRemediationRecords,
    agentModelProviders,
    agentModelRoutes,
    managedAgents,
    contextSignals,
    contextSnapshots,
    agentFeedbackRecords,
    agentRecommendationProposals,
    personalAgentWorkflowDrafts,
    personalAgentSubmissionReceipts,
    agentSkills,
    agentMemories,
    serviceCredentials,
    roleBindings,
    backendWorkerCycles,
    backendResourceMutationReceipts,
    notificationDeliveryIntents,
    notificationDeliveryReceipts,
    savedSearchSubscriptions,
    agentRuntimeRuns,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
    connectorWorkerRuns,
    auditEvents,
    projectInitiationSnapshots,
    directMessages: directMessageRows,
  }), [
    actions,
    activeChannelLifecycleStage,
    activeChannelSmartLink,
    activeChannelTab,
    activeView,
    agentFeedbackRecords,
    agentMemories,
    agentModelProviders,
    agentModelRoutes,
    agentRecommendationProposals,
    agentRuntimeRuns,
    agentSkills,
    auditEvents,
    projectInitiationSnapshots,
    directMessageRows,
    backendResourceMutationReceipts,
    backendWorkerCycles,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelWorkflowDrafts,
    channelWorkflowRuns,
    workflowReliabilityRecords,
    channelIdeaCandidateFeedbackCounts,
    channelIdeaCandidateStatuses,
    channelKnowledgePacketStatuses,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelPinnedItems,
    channelRows,
    channelSections,
    channelThreads,
    cognitiveDiffRows,
    connectorConfigs,
    connectorJobs,
    connectorRemediationRecords,
    connectorRequests,
    connectorWorkerRuns,
    contextSignals,
    contextSnapshots,
    documentCanvasWidth,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    managedAgents,
    navigationTheme,
    notificationDeliveryIntents,
    notificationDeliveryReceipts,
    savedSearchSubscriptions,
    opportunityRows,
    personalAgentSubmissionReceipts,
    personalAgentWorkflowDrafts,
    projectDashboardOverrides,
    projectStatuses,
    promotedReviewActionIds,
    roleBindings,
    selectedChannelId,
    selectedIdeaId,
    serviceCredentials,
    signalRows,
    topicRows,
    userChannelPreferences,
    workOrderOverrides,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
  ]);

  const applySnapshotToState = useCallback(
    (snapshot: CognitiveOsSnapshot, options: { initialLoad?: boolean } = {}) => {
      setChannelRows(snapshot.channels);
      setChannelSections(snapshot.channelSections);
      setChannelThreads(snapshot.channelThreads);
      setChannelDiscussions(snapshot.channelDiscussions);
      setChannelPinnedItems(snapshot.channelPinnedItems);
      setChannelCanvases(snapshot.channelCanvases);
      setChannelCanvasBlocks(snapshot.channelCanvasBlocks);
      setChannelLists(snapshot.channelLists);
      setChannelListItems(snapshot.channelListItems);
      setChannelHuddleNotes(snapshot.channelHuddleNotes);
      setChannelWorkflowDrafts(snapshot.channelWorkflowDrafts);
      setChannelWorkflowRuns(snapshot.channelWorkflowRuns);
      setWorkflowReliabilityRecords(snapshot.workflowReliabilityRecords);
      setChannelMemberRows(snapshot.channelMembers);
      setTopicRows(snapshot.topics);
      setCognitiveDiffRows(snapshot.cognitiveDiffs);
      setExternalInformationSourceRows(snapshot.externalInformationSources);
      setExternalScannerJobRows(snapshot.externalScannerJobs);
      setExternalInformationScanRunRows(snapshot.externalInformationScanRuns);
      setActions(snapshot.actions);
      setSignalRows(snapshot.signals);
      setOpportunityRows(snapshot.opportunities);
      setSelectedOpportunityId((current) =>
        snapshot.opportunities.some((opportunity) => opportunity.id === current) ? current : '',
      );
      setIdeaRows(snapshot.ideas);
      setKnowledgeInteractionRecords(snapshot.knowledgeInteractionRecords);
      setKnowledgeCandidates(snapshot.knowledgeCandidates);
      setUserChannelPreferences(snapshot.userChannelPreferences);
      setProjectStatuses(snapshot.projectStatuses);
      setHandoffStatuses(snapshot.handoffStatuses);
      setWorkOrderOverrides(snapshot.workOrderOverrides);
      setProjectDashboardOverrides(snapshot.projectDashboardOverrides);
      setLearningEntryOverrides(snapshot.learningEntryOverrides);
      setPromotedReviewActionIds(snapshot.promotedReviewActionIds);
      setChannelKnowledgePacketStatuses(snapshot.channelKnowledgePacketStatuses);
      setChannelIdeaCandidateStatuses(snapshot.channelIdeaCandidateStatuses);
      setChannelIdeaCandidateFeedbackCounts(snapshot.channelIdeaCandidateFeedbackCounts);
      setIdeaResearchDossierStatuses(snapshot.ideaResearchDossierStatuses);
      setConnectorConfigs(snapshot.connectorConfigs);
      setConnectorJobs(snapshot.connectorJobs);
      setConnectorRequests(snapshot.connectorRequests);
      setConnectorRemediationRecords(snapshot.connectorRemediationRecords);
      setAgentModelProviders(snapshot.agentModelProviders);
      setAgentModelRoutes(snapshot.agentModelRoutes);
      setManagedAgents(snapshot.managedAgents);
      setContextSignals(snapshot.contextSignals);
      setContextSnapshots(snapshot.contextSnapshots);
      setAgentFeedbackRecords(snapshot.agentFeedbackRecords);
      setAgentRecommendationProposals(snapshot.agentRecommendationProposals);
      setPersonalAgentWorkflowDrafts(snapshot.personalAgentWorkflowDrafts);
      setPersonalAgentSubmissionReceipts(snapshot.personalAgentSubmissionReceipts);
      setAgentSkills(snapshot.agentSkills);
      setAgentMemories(snapshot.agentMemories);
      setServiceCredentials(snapshot.serviceCredentials);
      setRoleBindings(snapshot.roleBindings);
      setBackendWorkerCycles(snapshot.backendWorkerCycles);
      setBackendResourceMutationReceipts(snapshot.backendResourceMutationReceipts);
      setNotificationDeliveryIntents(snapshot.notificationDeliveryIntents);
      setNotificationDeliveryReceipts(snapshot.notificationDeliveryReceipts);
      setSavedSearchSubscriptions(snapshot.savedSearchSubscriptions);
      setAgentRuntimeRuns(snapshot.agentRuntimeRuns);
      setWorkflowOutboxItems(snapshot.workflowOutboxItems);
      setWorkflowOutboxWorkerRuns(snapshot.workflowOutboxWorkerRuns);
      setConnectorWorkerRuns(snapshot.connectorWorkerRuns);
      setChannelMessageRows(snapshot.channelMessages);
      setAuditEvents(snapshot.auditEvents);
      setProjectInitiationSnapshots(snapshot.projectInitiationSnapshots);
      setDirectMessageRows(snapshot.directMessages);
      setActiveView(isChannelWorkspaceView(snapshot.uiState.activeView) ? 'channels' : snapshot.uiState.activeView);
      const nextActiveChannelTab =
        snapshot.uiState.activeView === 'channels'
          ? resolveWorkspaceViewForChannelTab(snapshot.uiState.activeChannelTab) === 'channels'
            ? snapshot.uiState.activeChannelTab
            : resolveChannelTabFromSmartLink(snapshot.uiState.activeChannelSmartLink)
          : resolveChannelTabFromView(snapshot.uiState.activeView, snapshot.uiState.activeChannelTab);
      setActiveChannelTab(nextActiveChannelTab);
      setActiveChannelLifecycleStage(
        resolveChannelLifecycleStageFromTab(
          snapshot.uiState.activeChannelLifecycleStage,
          resolveChannelLifecycleStageFromTab(nextActiveChannelTab),
        ),
      );
      setActiveChannelSmartLink(snapshot.uiState.activeChannelSmartLink);
      setHandoffTargetSystem(snapshot.uiState.handoffTargetSystem);
      setNavigationTheme(snapshot.uiState.navigationTheme);
      setDocumentCanvasWidth(snapshot.uiState.documentCanvasWidth);
      setSelectedChannelId((current) =>
        snapshot.channels.some((channel) => channel.id === snapshot.uiState.selectedChannelId)
          ? snapshot.uiState.selectedChannelId
          : snapshot.channels.some((channel) => channel.id === current)
            ? current
            : snapshot.channels[0]?.id ?? current,
      );
      setSelectedIdeaId((current) =>
        snapshot.ideas.some((idea) => idea.id === snapshot.uiState.selectedIdeaId)
          ? snapshot.uiState.selectedIdeaId
          : snapshot.ideas.some((idea) => idea.id === current)
            ? current
            : snapshot.ideas[0]?.id ?? current,
      );
      setActiveChannelNavigationGroup(
        snapshot.uiState.activeView === 'channelManagement'
          ? 'management'
          : resolveChannelNavigationGroup(
              snapshot.channels.find((channel) => channel.id === snapshot.uiState.selectedChannelId) ??
                snapshot.channels[0] ??
                initialSnapshot.channels[0],
            ),
      );

      if (options.initialLoad) {
        setIsAiEventPanelDismissed(snapshot.auditEvents.length > 0);
      }
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;

    void loadAppSnapshotHydration().then((hydration) => {
      if (!isMounted) {
        return;
      }

      setBackendInnovationOperations(hydration.backendInnovationOperations);
      setBackendWorkerOperationsOverview(hydration.backendWorkerOperationsOverview);
      setBackendHealth(hydration.backendHealth);
      setBackendReadiness(hydration.backendReadiness);
      setBackendApiContract(hydration.backendApiContract);
      setIsBackendOfflineFallback(hydration.isBackendOfflineFallback);
      applySnapshotToState(hydration.snapshot, { initialLoad: true });
      setIsSnapshotLoaded(true);
    });

    return () => {
      isMounted = false;
    };
  }, [applySnapshotToState]);

  useEffect(() => {
    if (!isSnapshotLoaded) {
      return;
    }

    void persistAppSnapshot(buildCurrentSnapshot(), {
      preferOfflineOnly: isBackendOfflineFallback,
    });
  }, [buildCurrentSnapshot, isBackendOfflineFallback, isSnapshotLoaded]);

  return {
    actions,
    activeChannelLifecycleStage,
    activeChannelNavigationGroup,
    activeChannelSmartLink,
    activeChannelTab,
    activeView,
    agentModelDryRunResults,
    agentMemories,
    agentModelProviders,
    agentModelRoutes,
    agentRecommendationProposals,
    agentRuntimeRuns,
    agentSkills,
    applySnapshotToState,
    auditEvents,
    projectInitiationSnapshots,
    setProjectInitiationSnapshots,
    directMessages: directMessageRows,
    setDirectMessages: setDirectMessageRows,
    auditExportStatus,
    backendApiContract,
    backendHealth,
    backendInnovationOperations,
    backendPostLaunchReviewBundles,
    backendReadiness,
    backendResourceMutationReceipts,
    backendWorkerCycles,
    backendWorkerOperationsOverview,
    isBackendOfflineFallback,
    buildCurrentSnapshot,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelWorkflowDrafts,
    channelWorkflowRuns,
    channelIdeaCandidateFeedbackCounts,
    channelIdeaCandidateStatuses,
    channelKnowledgePacketStatuses,
    channelListItems,
    channelLists,
    channelMemberRows,
    channelMessageRows,
    channelPinnedItems,
    channelRows,
    channelSections,
    channelThreads,
    channelTreeExpansion,
    cognitiveDiffRows,
    connectorConfigs,
    connectorJobStatusFilter,
    connectorJobs,
    connectorRemediationRecords,
    connectorRequests,
    connectorWorkerRuns,
    contextSignals,
    contextSnapshots,
    documentCanvasWidth,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    externalScannerJobRows,
    handledSignalHubInboxItemIds,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    isAiEventPanelDismissed,
    isAiEventPanelOpen,
    jiraValidationResult,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    learningEntryOverrides,
    learningLoopImpactMessages,
    managedAgents,
    navigationTheme,
    notificationDeliveryIntents,
    notificationDeliveryReceipts,
    opportunityRows,
    organizationScope,
    personalAgentSubmissionReceipts,
    personalAgentWorkflowDrafts,
    pendingChannelCanvasFocusBlockId,
    pendingChannelCanvasFocusCanvasId,
    pendingChannelListFocusItemId,
    pendingChannelListFocusListId,
    planeValidationResult,
    postLaunchReviewRefreshMessages,
    projectApprovalGrantMessages,
    projectApprovalGrants,
    projectStatuses,
    promotedReviewActionIds,
    riskFilter,
    roleBindings,
    savedSearchSubscriptions,
    selectedChannelId,
    selectedIdeaId,
    selectedOpportunityId,
    serviceCredentials,
    setActions,
    setActiveChannelLifecycleStage,
    setActiveChannelNavigationGroup,
    setActiveChannelSmartLink,
    setActiveChannelTab,
    setActiveView,
    setAgentModelDryRunResults,
    setAgentFeedbackRecords,
    setAgentMemories,
    setAgentModelProviders,
    setAgentModelRoutes,
    setAgentRecommendationProposals,
    setAgentRuntimeRuns,
    setAgentSkills,
    setAuditEvents,
    setAuditExportStatus,
    setBackendInnovationOperations,
    setBackendPostLaunchReviewBundles,
    setBackendResourceMutationReceipts,
    setBackendWorkerCycles,
    setBackendWorkerOperationsOverview,
    setChannelCanvasBlocks,
    setChannelCanvases,
    setChannelDiscussions,
    setChannelHuddleNotes,
    setChannelWorkflowDrafts,
    setChannelWorkflowRuns,
    setChannelIdeaCandidateFeedbackCounts,
    setChannelIdeaCandidateStatuses,
    setChannelKnowledgePacketStatuses,
    setChannelListItems,
    setChannelLists,
    setChannelMemberRows,
    setChannelMessageRows,
    setChannelPinnedItems,
    setChannelRows,
    setChannelSections,
    setChannelThreads,
    setChannelTreeExpansion,
    setCognitiveDiffRows,
    setConnectorConfigs,
    setConnectorJobStatusFilter,
    setConnectorJobs,
    setConnectorRemediationRecords,
    setConnectorRequests,
    setConnectorWorkerRuns,
    setDocumentCanvasWidth,
    setExternalInformationScanRunRows,
    setExternalInformationSourceRows,
    setExternalScannerJobRows,
    setHandledSignalHubInboxItemIds,
    setHandoffStatuses,
    setHandoffTargetSystem,
    setIdeaResearchDossierStatuses,
    setIdeaRows,
    setIsAiEventPanelDismissed,
    setIsAiEventPanelOpen,
    setJiraValidationResult,
    setKnowledgeCandidates,
    setKnowledgeInteractionRecords,
    setLearningEntryOverrides,
    setLearningLoopImpactMessages,
    setManagedAgents,
    setNavigationTheme,
    setNotificationDeliveryIntents,
    setNotificationDeliveryReceipts,
    setOpportunityRows,
    setOrganizationScope,
    setPendingChannelCanvasFocusBlockId,
    setPendingChannelCanvasFocusCanvasId,
    setPendingChannelListFocusItemId,
    setPendingChannelListFocusListId,
    setPlaneValidationResult,
    setPostLaunchReviewRefreshMessages,
    setProjectApprovalGrantMessages,
    setProjectApprovalGrants,
    setProjectStatuses,
    setPromotedReviewActionIds,
    setRiskFilter,
    setRoleBindings,
    setSavedSearchSubscriptions,
    setSelectedChannelId,
    setSelectedIdeaId,
    setSelectedOpportunityId,
    setServiceCredentials,
    setSignalHubInboxFilter,
    setSignalRows,
    setTopicRows,
    setUserChannelPreferences,
    setWorkflowOutboxItems,
    setWorkflowOutboxWorkerRuns,
    setWorkflowReliabilityRecords,
    setWorkOrderOverrides,
    setWorkOrderStatusFilter,
    signalHubInboxFilter,
    signalRows,
    topicRows,
    userChannelPreferences,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
    workflowReliabilityRecords,
    workOrderOverrides,
    workOrderStatusFilter,
    isSnapshotLoaded,
    projectDashboardOverrides,
    setProjectDashboardOverrides,
  };
}

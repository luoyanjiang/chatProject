import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendWorkflowCommand,
} from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import { persistActionPromotionResources } from '../domain/backendResourceMutations';
import { buildLocalIdeaResearchArtifact } from '../domain/localAgentResearchArtifacts';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type { ResearchPlaybookTask } from '../domain/researchPlaybooks';
import type {
  ActionItem,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  AuditEvent,
  ChannelMember,
  IdeaRecord,
  IdeaResearchDossier,
} from '../domain/types';
import type { ExperimentCard } from '../domain/validationLab';
import {
  applyAgentResearchArtifactAcceptance,
  applyAgentResearchArtifactRemediationActionQueue,
  applyIdeaOwnerAssignment,
  applyIdeaResearchCompletion,
  applyResearchPlaybookTaskActionQueue,
  applyValidationExperimentActionQueue,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateIdeaResearchActionsOptions {
  actions: ActionItem[];
  activeWorkflowIdea: IdeaRecord;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  channelMemberRows: ChannelMember[];
  commandApi?: CognitiveOsBackendCommandApi;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  ideaResearchDossier: IdeaResearchDossier;
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  ideaRows: IdeaRecord[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  setActions: StateSetter<ActionItem[]>;
  setAgentRuntimeRuns: StateSetter<AgentRuntimeRun[]>;
  setIdeaResearchDossierStatuses: StateSetter<Record<string, IdeaResearchDossier['status']>>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

export function createIdeaResearchActions({
  actions,
  activeWorkflowIdea,
  addAuditEvent,
  applySnapshotToState,
  applyWorkflowEffects,
  channelMemberRows,
  commandApi,
  enqueueOutboxItems,
  ideaResearchDossier,
  ideaResearchDossierStatuses,
  ideaRows,
  persistBackendResourceMutation,
  runBackendWorkflowCommand,
  setActions,
  setAgentRuntimeRuns,
  setIdeaResearchDossierStatuses,
  setIdeaRows,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateIdeaResearchActionsOptions) {
  const resolveIdeaOwnerActor = () => activeWorkflowIdea.ownerName ?? '产品负责人';

  const handleCompleteIdeaResearch = () => {
    if (
      runBackendWorkflowCommand({
        type: 'idea_research_complete',
        ideaId: activeWorkflowIdea.id,
        actor: '产品负责人',
      })
    ) {
      return;
    }

    const result = applyIdeaResearchCompletion({
      actor: '产品负责人',
      dossier: ideaResearchDossier,
      idea: activeWorkflowIdea,
      ideaResearchDossierStatuses,
      ideaRows,
    });

    setIdeaResearchDossierStatuses(result.patch.ideaResearchDossierStatuses);
    setIdeaRows(result.patch.ideaRows);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleAcceptAgentResearchArtifact = (runId: string, artifact: AgentRuntimeResearchArtifact) => {
    const actor = resolveIdeaOwnerActor();

    if (commandApi) {
      void commandApi
        .runCommand({
          type: 'agent_research_artifact_acceptance',
          actor,
          artifact,
          ideaId: activeWorkflowIdea.id,
          runId,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyAgentResearchArtifactAcceptance({
      actor,
      artifact,
      idea: activeWorkflowIdea,
      ideaRows,
      runId,
    });

    setIdeaRows(result.patch.ideaRows);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });
  };

  const handleQueueAgentArtifactQualityRemediation = (runId: string, artifact: AgentRuntimeResearchArtifact) => {
    const actor = resolveIdeaOwnerActor();
    const result = applyAgentResearchArtifactRemediationActionQueue({
      actions,
      actor,
      artifact,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
      runId,
    });
    const action = result.patch.actions.find(
      (item) =>
        item.origin?.type === 'AgentArtifactQualityGate' &&
        item.origin.ideaId === activeWorkflowIdea.id &&
        item.origin.artifactId === artifact.id &&
        item.origin.runId === runId,
    );

    applyWorkflowEffects(result.effects);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '生成 Agent 调研补证行动',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleQueueValidationExperimentAction = (card: ExperimentCard) => {
    const actor = resolveIdeaOwnerActor();

    if (commandApi) {
      void commandApi
        .runCommand({
          type: 'validation_experiment_action_queue',
          actor,
          card,
          ideaId: activeWorkflowIdea.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyValidationExperimentActionQueue({
      actions,
      actor,
      card,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
    });
    const action = result.patch.actions.find((item) => item.id === `action-${card.id}`);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '推进验证实验到行动队列',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleQueueResearchPlaybookTaskAction = (task: ResearchPlaybookTask) => {
    const actor = task.ownerRole;

    if (commandApi) {
      void commandApi
        .runCommand({
          type: 'research_playbook_task_action_queue',
          actor,
          ideaId: activeWorkflowIdea.id,
          task,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyResearchPlaybookTaskActionQueue({
      actions,
      actor,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
      task,
    });
    const action = result.patch.actions.find((item) => item.id === `action-${task.id}`);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '推进 Playbook 调研任务到行动队列',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleRunIdeaAgentResearch = () => {
    if (commandApi) {
      void commandApi
        .runAgentRuntimeTask({
          actor: 'AI 调研员',
          ideaId: activeWorkflowIdea.id,
          kind: 'idea_research',
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => undefined);
      return;
    }

    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const researchArtifact = buildLocalIdeaResearchArtifact({
      dossier: ideaResearchDossier,
      idea: activeWorkflowIdea,
      now,
    });
    const localAgentRun: AgentRuntimeRun = {
      id: `agent-run-idea-research-${activeWorkflowIdea.id}-${compactNow}`,
      actor: 'AI 调研员',
      approvalStatus: 'not_required',
      channelId: activeWorkflowIdea.sourceChannelId,
      completedAt: now,
      ideaId: activeWorkflowIdea.id,
      inputRefs: [
        `idea:${activeWorkflowIdea.id}`,
        ...(ideaResearchDossier.researchPlaybook ? [`research-playbook:${ideaResearchDossier.researchPlaybook.id}`] : []),
        ...activeWorkflowIdea.evidence.map((evidence) => `evidence:${evidence.id}`),
        ...activeWorkflowIdea.knowledgeLinks.map((knowledgeLink) => `knowledge:${knowledgeLink}`),
      ],
      outputRefs: [`idea-research-dossier:${ideaResearchDossier.id}`],
      outputSummary: researchArtifact.summary,
      researchArtifacts: [researchArtifact],
      riskLevel: 'L1',
      startedAt: now,
      status: 'succeeded',
      taskKind: 'idea_research',
    };
    setAgentRuntimeRuns((current) =>
      current.some((run) => run.id === localAgentRun.id) ? current : [localAgentRun, ...current],
    );

    handleCompleteIdeaResearch();
  };

  const handleAssignIdeaOwner = (ownerMemberId: string) => {
    const sourceChannelMembers = channelMemberRows.filter(
      (member) => member.channelId === activeWorkflowIdea.sourceChannelId,
    );
    const actor = sourceChannelMembers.find((member) => member.kind === 'human' && member.isAdmin);
    const owner = sourceChannelMembers.find((member) => member.id === ownerMemberId);

    if (!actor || !owner) {
      return;
    }

    if (
      runBackendWorkflowCommand({
        type: 'idea_owner_assignment',
        actor: actor.name,
        ideaId: activeWorkflowIdea.id,
        ownerMemberId,
      })
    ) {
      return;
    }

    try {
      const result = applyIdeaOwnerAssignment({
        actor: actor.name,
        channelMembers: channelMemberRows,
        idea: activeWorkflowIdea,
        ideaRows,
        ownerMemberId,
      });

      setIdeaRows(result.patch.ideaRows);
      applyWorkflowEffects(result.effects);
      addAuditEvent(result.auditEvent, { openPanel: false });
    } catch {
      return;
    }
  };

  return {
    handleAcceptAgentResearchArtifact,
    handleAssignIdeaOwner,
    handleCompleteIdeaResearch,
    handleQueueAgentArtifactQualityRemediation,
    handleQueueResearchPlaybookTaskAction,
    handleQueueValidationExperimentAction,
    handleRunIdeaAgentResearch,
  };
}

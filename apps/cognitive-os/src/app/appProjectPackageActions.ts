import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendWorkflowCommand,
} from '../domain/backendApi';
import type { AdminApprovalToken } from '../domain/identityAccess';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import { buildProjectApprovalGrantRequest } from '../domain/projectApprovalFlow';
import {
  applyProjectPackageApproval,
  applyProjectPackageSubmission,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type {
  AuditEvent,
  ChannelMember,
  IdeaRecord,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProjectQualityGate,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateProjectPackageActionsOptions {
  activeWorkflowIdea: IdeaRecord;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  channelMemberRows: ChannelMember[];
  commandApi?: CognitiveOsBackendCommandApi;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaRows: IdeaRecord[];
  isBackendMode: boolean;
  projectApprovalGrant?: AdminApprovalToken;
  projectApprovalGrantKey: string;
  projectPackage: ProjectInitiationPackage;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  qualityGate: ProjectQualityGate;
  resourceApi?: CognitiveOsBackendResourceApi;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
  setProjectApprovalGrantMessages: StateSetter<Record<string, string>>;
  setProjectApprovalGrants: StateSetter<Record<string, AdminApprovalToken>>;
  setProjectStatuses: StateSetter<Record<string, ProjectInitiationPackage['status']>>;
  workspaceId: string;
}

export function createProjectPackageActions({
  activeWorkflowIdea,
  addAuditEvent,
  applySnapshotToState,
  applyWorkflowEffects,
  channelMemberRows,
  commandApi,
  enqueueOutboxItems,
  handoffTargetSystem,
  ideaRows,
  isBackendMode,
  projectApprovalGrant,
  projectApprovalGrantKey,
  projectPackage,
  projectStatuses,
  qualityGate,
  resourceApi,
  runBackendWorkflowCommand,
  setIdeaRows,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
  setProjectApprovalGrantMessages,
  setProjectApprovalGrants,
  setProjectStatuses,
  workspaceId,
}: CreateProjectPackageActionsOptions) {
  const setActiveIdeaLifecycleStatus = (status: IdeaRecord['status']) => {
    setIdeaRows((current) =>
      current.map((idea) => (idea.id === activeWorkflowIdea.id ? { ...idea, status } : idea)),
    );
  };

  const handleSubmitProject = () => {
    if (
      runBackendWorkflowCommand({
        type: 'project_submit',
        ideaId: activeWorkflowIdea.id,
        actor: 'project-owner',
      })
    ) {
      return;
    }

    const result = applyProjectPackageSubmission({
      actor: 'project-owner',
      idea: activeWorkflowIdea,
      ideaRows,
      projectPackage,
      projectStatuses,
      qualityGate,
    });

    setProjectStatuses(result.patch.projectStatuses);
    setIdeaRows(result.patch.ideaRows);
    if (result.patch.projectStatuses[activeWorkflowIdea.id] === 'pending_approval') {
      setActiveIdeaLifecycleStatus('Project Draft Created');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleMintProjectApprovalToken = () => {
    const grantRequest = buildProjectApprovalGrantRequest({
      channelMembers: channelMemberRows,
      idea: activeWorkflowIdea,
      operation: 'project_approve',
      ttlMinutes: 30,
      workspaceId,
    });

    if (!grantRequest) {
      setProjectApprovalGrantMessages((current) => ({
        ...current,
        [projectApprovalGrantKey]: '当前频道没有可授权的频道管理员。',
      }));
      return;
    }

    if (!resourceApi) {
      setProjectApprovalGrantMessages((current) => ({
        ...current,
        [projectApprovalGrantKey]: `本地模式使用模拟审批；正式后端会由 ${grantRequest.userId} 签发授权 token。`,
      }));
      return;
    }

    setProjectApprovalGrantMessages((current) => ({
      ...current,
      [projectApprovalGrantKey]: '正在请求频道管理员授权...',
    }));
    void resourceApi
      .mintAdminApprovalToken(grantRequest)
      .then((grant) => {
        setProjectApprovalGrants((current) => ({
          ...current,
          [projectApprovalGrantKey]: grant,
        }));
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: `${grant.actorId} 已授权 ${grant.operation}，有效至 ${grant.expiresAt}。`,
        }));
      })
      .catch(() => {
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: '授权失败：请确认当前用户是频道管理员，或后端 identity 服务可用。',
        }));
      });
  };

  const handleApproveProject = () => {
    if (commandApi && isBackendMode) {
      if (!projectApprovalGrant) {
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: '请先获取频道管理员授权，再批准立项。',
        }));
        return;
      }

      void commandApi
        .runCommand({
          type: 'project_approve',
          ideaId: activeWorkflowIdea.id,
          actor: projectApprovalGrant.actorId,
          approvalToken: projectApprovalGrant.token,
          targetSystem: handoffTargetSystem,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setProjectApprovalGrantMessages((current) => ({
            ...current,
            [projectApprovalGrantKey]: '已使用频道管理员授权批准立项。',
          }));
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => {
          setProjectApprovalGrantMessages((current) => ({
            ...current,
            [projectApprovalGrantKey]: '审批失败：授权 token 可能过期或权限范围不匹配。',
          }));
        });
      return;
    }

    const result = applyProjectPackageApproval({
      actor: 'project-admin',
      idea: activeWorkflowIdea,
      ideaRows,
      projectPackage,
      projectStatuses,
      targetSystem: handoffTargetSystem,
    });

    setProjectStatuses(result.patch.projectStatuses);
    setIdeaRows(result.patch.ideaRows);
    if (result.patch.projectStatuses[activeWorkflowIdea.id] === 'approved') {
      setActiveIdeaLifecycleStatus('Approved Project');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  return {
    handleApproveProject,
    handleMintProjectApprovalToken,
    handleSubmitProject,
  };
}

import type {
  CognitiveOsBackendPostLaunchReviewBundle,
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendWorkflowCommand,
} from '../domain/backendApi';
import {
  promoteLearningReviewAction,
} from '../domain/selectors';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  IdeaRecord,
  KnowledgeInteractionRecord,
  LearningLoopReview,
  Opportunity,
  ProjectManagementTargetSystem,
  ReviewKnowledgeIntakePackage,
  Signal,
  WorkOrderLearningEntry,
} from '../domain/types';
import {
  applyLearningLoopImpact,
  applyReviewKnowledgeIntakeSync,
  applyWorkOrderLearningSync,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateLearningLoopActionsOptions {
  activeWorkflowIdea: IdeaRecord;
  activeWorkflowOpportunity?: Opportunity;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  effectiveLearningLoopReview: LearningLoopReview;
  effectiveReviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaRows: IdeaRecord[];
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
  learningLoopReview: LearningLoopReview;
  opportunityRows: Opportunity[];
  postLaunchReviewBundleKey: string;
  promotedReviewActionIds: Record<string, boolean>;
  resourceApi?: CognitiveOsBackendResourceApi;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  selectedChannel: Channel;
  setActions: StateSetter<ActionItem[]>;
  setBackendPostLaunchReviewBundles: StateSetter<Record<string, CognitiveOsBackendPostLaunchReviewBundle>>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setKnowledgeInteractionRecords: StateSetter<KnowledgeInteractionRecord[]>;
  setLearningEntryOverrides: StateSetter<Record<string, WorkOrderLearningEntry>>;
  setLearningLoopImpactMessages: StateSetter<Record<string, string>>;
  setOpportunityRows: StateSetter<Opportunity[]>;
  setPostLaunchReviewRefreshMessages: StateSetter<Record<string, string>>;
  setPromotedReviewActionIds: StateSetter<Record<string, boolean>>;
  setSelectedOpportunityId: (opportunityId: string) => void;
  setSignalRows: StateSetter<Signal[]>;
  signalRows: Signal[];
  workOrderLearningEntries: WorkOrderLearningEntry[];
}

export function createLearningLoopActions({
  activeWorkflowIdea,
  activeWorkflowOpportunity,
  addAuditEvent,
  applyWorkflowEffects,
  effectiveLearningLoopReview,
  effectiveReviewKnowledgeIntakePackage,
  enqueueOutboxItems,
  handoffTargetSystem,
  ideaRows,
  knowledgeInteractionRecords,
  learningEntryOverrides,
  learningLoopReview,
  opportunityRows,
  postLaunchReviewBundleKey,
  promotedReviewActionIds,
  resourceApi,
  runBackendWorkflowCommand,
  selectedChannel,
  setActions,
  setBackendPostLaunchReviewBundles,
  setIdeaRows,
  setKnowledgeInteractionRecords,
  setLearningEntryOverrides,
  setLearningLoopImpactMessages,
  setOpportunityRows,
  setPostLaunchReviewRefreshMessages,
  setPromotedReviewActionIds,
  setSelectedOpportunityId,
  setSignalRows,
  signalRows,
  workOrderLearningEntries,
}: CreateLearningLoopActionsOptions) {
  const setActiveIdeaLifecycleStatus = (status: IdeaRecord['status']) => {
    setIdeaRows((current) =>
      current.map((idea) => (idea.id === activeWorkflowIdea.id ? { ...idea, status } : idea)),
    );
  };

  const handleLearningSync = (entryId: string) => {
    if (
      runBackendWorkflowCommand({
        type: 'learning_sync',
        ideaId: activeWorkflowIdea.id,
        learningEntryId: entryId,
        actor: 'knowledge-admin',
      })
    ) {
      return;
    }

    const learningEntry = workOrderLearningEntries.find((entry) => entry.id === entryId);
    if (!learningEntry) {
      return;
    }

    const result = applyWorkOrderLearningSync({
      actor: 'knowledge-admin',
      learningEntry,
      learningEntryOverrides,
    });
    const nextLearningEntries = workOrderLearningEntries.map((entry) => result.patch.learningEntryOverrides[entry.id] ?? entry);

    setLearningEntryOverrides(result.patch.learningEntryOverrides);
    if (nextLearningEntries.length > 0 && nextLearningEntries.every((entry) => entry.syncStatus === 'synced')) {
      setActiveIdeaLifecycleStatus('Completed');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handlePromoteReviewAction = (actionId: string) => {
    const action = learningLoopReview.suggestedActions.find((item) => item.id === actionId);
    if (!action || promotedReviewActionIds[actionId]) {
      return;
    }

    const result = promoteLearningReviewAction(action, 'review-admin');
    setPromotedReviewActionIds((current) => ({ ...current, [actionId]: true }));
    setActions((current) =>
      current.some((item) => item.id === result.item.id) ? current : [result.item, ...current],
    );
    addAuditEvent(result.auditEvent);
  };

  const handleRefreshPostLaunchReview = () => {
    if (!resourceApi) {
      setPostLaunchReviewRefreshMessages((current) => ({
        ...current,
        [postLaunchReviewBundleKey]: '本地模式使用当前页面投影；连接后端后可刷新真实复盘 bundle。',
      }));
      return;
    }

    setPostLaunchReviewRefreshMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: '正在从后端生成复盘分析模型...',
    }));
    void resourceApi
      .loadPostLaunchReview(activeWorkflowIdea.id, handoffTargetSystem)
      .then((bundle) => {
        setBackendPostLaunchReviewBundles((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: bundle,
        }));
        setPostLaunchReviewRefreshMessages((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: `已刷新后端复盘 bundle：${bundle.reviewSession.title}`,
        }));
      })
      .catch(() => {
        setPostLaunchReviewRefreshMessages((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: '刷新失败：后端复盘服务未返回该 Idea 的上线分析。',
        }));
      });
  };

  const handleApplyLearningLoopImpact = () => {
    if (
      runBackendWorkflowCommand({
        type: 'learning_impact',
        ideaId: activeWorkflowIdea.id,
        actor: 'review-admin',
        targetSystem: handoffTargetSystem,
      })
    ) {
      setLearningLoopImpactMessages((current) => ({
        ...current,
        [postLaunchReviewBundleKey]: '已提交后端复盘影响命令，等待资源刷新。',
      }));
      return;
    }

    const result = applyLearningLoopImpact({
      actor: 'review-admin',
      idea: activeWorkflowIdea,
      ideaRows,
      opportunity: activeWorkflowOpportunity,
      opportunityRows,
      review: effectiveLearningLoopReview,
      signalRows,
    });
    const updatedSignalCount = result.patch.signalRows.filter(
      (signal) => signal.sourceRef.id === effectiveLearningLoopReview.id,
    ).length;

    setIdeaRows(result.patch.ideaRows);
    setOpportunityRows(result.patch.opportunityRows);
    if (activeWorkflowOpportunity) {
      setSelectedOpportunityId(activeWorkflowOpportunity.id);
    }
    setSignalRows(result.patch.signalRows);
    setLearningLoopImpactMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: `已应用复盘影响：更新 Idea / Opportunity，并新增或更新 ${updatedSignalCount} 条机会扫描信号。`,
    }));
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleReviewKnowledgeIntakeSync = () => {
    if (
      runBackendWorkflowCommand({
        type: 'review_knowledge_intake_sync',
        actor: 'review-admin',
        ideaId: activeWorkflowIdea.id,
        targetSystem: handoffTargetSystem,
      })
    ) {
      return;
    }

    const now = new Date().toISOString();
    const result = applyReviewKnowledgeIntakeSync({
      actor: 'review-admin',
      channelId: selectedChannel.id,
      knowledgeIntakePackage: effectiveReviewKnowledgeIntakePackage,
      knowledgeInteractionRecords,
      now,
      opportunityId: activeWorkflowOpportunity?.id,
    });

    setKnowledgeInteractionRecords(result.patch.knowledgeInteractionRecords);
    enqueueOutboxItems(result.outboxItems);
    setLearningLoopImpactMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: result.idempotentReplay
        ? '复盘知识包同步请求已存在，已跳转到知识素材网关。'
        : `已提交复盘知识包同步请求：${effectiveReviewKnowledgeIntakePackage.id}`,
    }));
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });
  };

  return {
    handleApplyLearningLoopImpact,
    handleLearningSync,
    handlePromoteReviewAction,
    handleRefreshPostLaunchReview,
    handleReviewKnowledgeIntakeSync,
  };
}

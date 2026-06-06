import { BrainCircuit, CircleAlert, DatabaseZap, FileText, Gauge, ListChecks, RefreshCw } from 'lucide-react';

import { OrganizationScopeBar } from './OpportunityRadarView';
import { ReviewActionRow } from './ReviewActionRow';
import { Badge, PanelHeader, StructuredList } from './commonUi';
import type { KnowledgeInteractionInboxRow } from '../domain/knowledgeInteractionInbox';
import type { OrganizationScope, UserChannelPreference } from '../domain/workspaceNavigation';
import type {
  Channel,
  KnowledgeCandidate,
  LearningLoopReview,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionSystemStatusRecord,
  ReviewKnowledgeIntakePackage,
  WorkOrderLearningEntry,
  WorkOrderLearningSummary,
} from '../domain/types';

export function KnowledgeSyncView({
  candidates,
  channels,
  demoToolsEnabled,
  knowledgeInteractions,
  learningEntries,
  learningSummary,
  organizationScope,
  organizationScopeLabel,
  userChannelPreferences,
  onJoinChannel,
  onLearningSync,
  onOrganizationScopeChange,
  onReview,
  onSimulateKnowledgeCallback,
  onToggleFollowChannel,
  onTogglePinChannel,
}: {
  candidates: KnowledgeCandidate[];
  channels: Channel[];
  demoToolsEnabled: boolean;
  knowledgeInteractions: KnowledgeInteractionInboxRow[];
  learningEntries: WorkOrderLearningEntry[];
  learningSummary: WorkOrderLearningSummary;
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  onJoinChannel: (channelId: string) => void;
  onLearningSync: (entryId: string) => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onReview: (candidateId: string, decision: 'approve' | 'reject') => void;
  onSimulateKnowledgeCallback: () => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
}) {
  const temporaryCount = candidates.filter((candidate) => candidate.targetZone === '临时区').length;
  const candidateCount = candidates.filter((candidate) => candidate.targetZone === '候选区').length;
  const pendingCallbackApprovalCount = knowledgeInteractions.filter((interaction) => interaction.pendingApproval).length;
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));

  return (
    <section className="content-grid two-column">
      <div className="wide">
        <OrganizationScopeBar
          channels={channels}
          entityCount={candidates.length}
          entityLabel="知识候选"
          organizationScope={organizationScope}
          organizationScopeLabel={organizationScopeLabel}
          userChannelPreferences={userChannelPreferences}
          onJoinChannel={onJoinChannel}
          onOrganizationScopeChange={onOrganizationScopeChange}
          onToggleFollowChannel={onToggleFollowChannel}
          onTogglePinChannel={onTogglePinChannel}
        />
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="知识素材网关" detail="对接外部知识库" />
        <div className="knowledge-gateway-summary">
          <div>
            <span>临时区</span>
            <strong>{temporaryCount}</strong>
          </div>
          <div>
            <span>候选区</span>
            <strong>{candidateCount}</strong>
          </div>
          <div>
            <span>待回流</span>
            <strong>{learningSummary.readyToSync}</strong>
          </div>
          <div>
            <span>已同步</span>
            <strong>{learningSummary.synced}</strong>
          </div>
          <div>
            <span>回调审批</span>
            <strong>{pendingCallbackApprovalCount}</strong>
          </div>
        </div>
        <p className="body-copy">
          低风险认知变化自动同步到临时区；Idea、模式、假设和执行经验进入候选区或专题知识区，等待管理员确认。
        </p>
        {demoToolsEnabled && (
          <div className="workflow-actions">
            <button className="secondary-action" onClick={onSimulateKnowledgeCallback} type="button">
              接收示例回调
            </button>
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="知识平台回调收件箱" detail={`${knowledgeInteractions.length} 条`} />
        {knowledgeInteractions.length === 0 && (
          <p className="notice-text">知识管理/本体平台回传知识缺口、相似案例或本体冲突后，会在这里形成可审计记录。</p>
        )}
        <div className="learning-list">
          {knowledgeInteractions.map((interaction) => (
            <article className="learning-row" key={interaction.id}>
              <div>
                <div className="candidate-meta">
                  <Badge
                    tone={
                      interaction.severity === 'critical'
                        ? 'warn'
                        : interaction.severity === 'positive'
                          ? 'positive'
                          : interaction.severity === 'attention'
                            ? 'accent'
                            : 'neutral'
                    }
                  >
                    {interaction.callbackKind}
                  </Badge>
                  <Badge>{interaction.status}</Badge>
                  <Badge>{interaction.channelLabel}</Badge>
                  {interaction.pendingApproval && <Badge tone="warn">待审批</Badge>}
                </div>
                <h3>{interaction.summary}</h3>
                <div className="learning-meta">
                  <span>机会 {interaction.opportunityLabel}</span>
                  <span>信号 {interaction.signalCount}</span>
                  <span>本体 {interaction.ontologyRefs.length}</span>
                  <span>来源 {interaction.sourceRefs.length}</span>
                  <span>{interaction.knowledgeBaseLabel}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={FileText} title="候选知识对象" detail={`${candidates.length} 条`} />
        <div className="candidate-list">
          {candidates.map((candidate) => (
            <article className="candidate-row" key={candidate.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone={candidate.targetZone === '候选区' ? 'accent' : 'neutral'}>{candidate.targetZone}</Badge>
                  <Badge>{candidate.type}</Badge>
                  <Badge>{channelNameById.get(candidate.sourceChannelId) ?? candidate.sourceChannelId}</Badge>
                </div>
                <h3>{candidate.title}</h3>
                <p>{candidate.summary}</p>
              </div>
              <div className="confidence">
                <strong>{Math.round(candidate.confidence * 100)}%</strong>
                <span>{candidate.reviewStatus}</span>
              </div>
              {candidate.reviewStatus !== 'approved' && candidate.reviewStatus !== 'rejected' && (
                <div className="workflow-actions">
                  <button className="secondary-action" onClick={() => onReview(candidate.id, 'approve')} type="button">
                    确认
                  </button>
                  <button className="ghost-action" onClick={() => onReview(candidate.id, 'reject')} type="button">
                    驳回
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={BrainCircuit} title="执行学习回流" detail={`${learningSummary.total} 条`} />
        {learningEntries.length === 0 && (
          <p className="notice-text">完成生产工单后，系统会自动生成可写回知识库的经验、证据、风险和指标条目。</p>
        )}
        <div className="learning-list">
          {learningEntries.map((entry) => (
            <article className="learning-row" key={entry.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="accent">{entry.targetKnowledgeZone}</Badge>
                  <Badge>{entry.type}</Badge>
                  <Badge tone={entry.syncStatus === 'synced' ? 'positive' : 'neutral'}>{entry.syncStatus}</Badge>
                </div>
                <h3>{entry.title}</h3>
                <p>{entry.summary}</p>
                <div className="learning-meta">
                  <span>制品 {entry.sourceArtifactIds.length}</span>
                  <span>置信度 {Math.round(entry.confidence * 100)}%</span>
                  <span>假设 {entry.traceability.assumptionIds.length}</span>
                  <span>风险 {entry.traceability.riskIds.length}</span>
                  <span>知识 {entry.traceability.knowledgeIds.length}</span>
                  <span>指标 {entry.traceability.successMetric ?? '无'}</span>
                </div>
                <p className="notice-text">{entry.recommendedNextAction}</p>
              </div>
              <button
                className="secondary-action"
                disabled={entry.syncStatus === 'synced'}
                onClick={() => onLearningSync(entry.id)}
                type="button"
              >
                {entry.syncStatus === 'synced' ? '已同步' : '同步知识库'}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LearningLoopView({
  analysisModel,
  knowledgeIntakePackage,
  promotedActionIds,
  productionStatusRecord,
  review,
  reviewBundleSource,
  reviewBundleStatus,
  reviewImpactStatus,
  reviewSession,
  onApplyLearningLoopImpact,
  onOpenKnowledge,
  onOpenWorkOrders,
  onPromoteAction,
  onRefreshPostLaunchReview,
  onSyncKnowledgeIntake,
}: {
  analysisModel: PostLaunchAnalysisModel;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  promotedActionIds: Record<string, boolean>;
  productionStatusRecord: ProductionSystemStatusRecord;
  review: LearningLoopReview;
  reviewBundleSource: 'backend' | 'local';
  reviewBundleStatus?: string;
  reviewImpactStatus?: string;
  reviewSession: PostLaunchReviewSession;
  onApplyLearningLoopImpact: () => void;
  onOpenKnowledge: () => void;
  onOpenWorkOrders: () => void;
  onPromoteAction: (actionId: string) => void;
  onRefreshPostLaunchReview: () => void;
  onSyncKnowledgeIntake: () => void;
}) {
  const metricTrackingCount = review.metricSignals.filter((signal) => signal.status === 'tracking').length;
  const statusTone: Record<LearningLoopReview['status'], 'neutral' | 'accent' | 'positive' | 'warn'> = {
    collecting: 'warn',
    ready_for_review: 'accent',
    closed_loop: 'positive',
  };

  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={RefreshCw} title="复盘学习" detail={review.status} />
        <div className="review-summary">
          <div>
            <span>闭环状态</span>
            <strong>{review.status}</strong>
          </div>
          <div>
            <span>健康度</span>
            <strong>{review.healthScore}</strong>
          </div>
          <div>
            <span>学习同步</span>
            <strong>{review.syncedLearningEntries}/{review.totalLearningEntries}</strong>
          </div>
          <div>
            <span>指标追踪</span>
            <strong>{metricTrackingCount}/{review.metricSignals.length}</strong>
          </div>
        </div>
        <div className="review-health">
          <meter value={review.healthScore} min={0} max={100} />
          <Badge tone={statusTone[review.status]}>{review.status}</Badge>
        </div>
        <p className="body-copy">{review.narrative}</p>
        <div className="workflow-actions">
          <button className="primary-action" onClick={onRefreshPostLaunchReview} type="button">
            刷新后端复盘模型
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <button className="secondary-action" onClick={onApplyLearningLoopImpact} type="button">
            应用复盘影响
          </button>
          <button className="secondary-action" onClick={onOpenWorkOrders} type="button">
            查看生产工单
          </button>
          <button className="secondary-action" onClick={onOpenKnowledge} type="button">
            查看知识素材
          </button>
          <button className="secondary-action" onClick={onSyncKnowledgeIntake} type="button">
            同步复盘知识包
          </button>
        </div>
        <p className="notice-text">
          复盘来源：{reviewBundleSource === 'backend' ? '后端 post-launch review bundle' : '本地实时投影'}
          {reviewBundleStatus ? ` · ${reviewBundleStatus}` : ''}
          {reviewImpactStatus ? ` · ${reviewImpactStatus}` : ''}
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Gauge} title="上线效果分析" detail={analysisModel.status} />
        <div className="review-summary">
          <div>
            <span>生产状态</span>
            <strong>{productionStatusRecord.status}</strong>
          </div>
          <div>
            <span>外部项目</span>
            <strong>{productionStatusRecord.externalProjectId ?? '待回写'}</strong>
          </div>
          <div>
            <span>任务完成</span>
            <strong>{productionStatusRecord.taskCompletionRate}%</strong>
          </div>
          <div>
            <span>指标达成</span>
            <strong>{analysisModel.overallAchievementRate}%</strong>
          </div>
        </div>
        <p className="body-copy">{analysisModel.summary}</p>
      </div>

      <div className="panel">
        <PanelHeader icon={DatabaseZap} title="知识库 Intake" detail={knowledgeIntakePackage.status} />
        <StructuredList
          items={[
            ['复盘会', reviewSession.title],
            ['参与者', `${reviewSession.participants.length} 位`],
            ['素材', `${knowledgeIntakePackage.artifacts.length} 条`],
            ['同步状态', review.knowledgeSync.status],
            ['目标库', review.knowledgeSync.targetZones.join('、') || '待生成'],
            ['本体更新', knowledgeIntakePackage.ontologyUpdates.join('；')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={CircleAlert} title="失败模式" detail={`${review.failurePatterns.length} 条`} />
        {review.failurePatterns.length === 0 && <p className="notice-text">当前没有发现未达成指标或失败模式。</p>}
        <div className="review-signal-list">
          {review.failurePatterns.map((pattern) => (
            <article className="review-signal-row" key={pattern.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="warn">{pattern.severity}</Badge>
                  <Badge>{pattern.sourceRefs.length} refs</Badge>
                </div>
                <h3>{pattern.title}</h3>
                <p>{pattern.recommendedAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={DatabaseZap} title="可复用模式" detail={`${review.reusablePatterns.length} 条`} />
        {review.reusablePatterns.length === 0 && <p className="notice-text">同步学习条目后，这里会沉淀可复用模式。</p>}
        <div className="review-signal-list">
          {review.reusablePatterns.map((pattern) => (
            <article className="review-signal-row" key={pattern.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="positive">{pattern.targetKnowledgeZone}</Badge>
                  <Badge>{Math.round(pattern.confidence * 100)}%</Badge>
                </div>
                <h3>{pattern.title}</h3>
                <p>{pattern.recommendedAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="指标信号" detail={`${review.metricSignals.length} 项`} />
        <div className="review-signal-list">
          {review.metricSignals.map((signal) => (
            <article className="review-signal-row" key={signal.id}>
              <div>
                <h3>{signal.label}</h3>
                <span>置信度 {Math.round(signal.confidence * 100)}%</span>
              </div>
              <Badge tone={signal.status === 'tracking' ? 'positive' : 'warn'}>{signal.status}</Badge>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={BrainCircuit} title="学习信号" detail={`${review.signals.length} 条`} />
        {review.signals.length === 0 && <p className="notice-text">同步执行学习后，这里会出现可复盘的信号。</p>}
        <div className="review-signal-list">
          {review.signals.map((signal) => (
            <article className="review-signal-row" key={signal.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="accent">{signal.targetKnowledgeZone}</Badge>
                  <Badge>{Math.round(signal.confidence * 100)}%</Badge>
                </div>
                <h3>{signal.title}</h3>
                <p>{signal.recommendedNextAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="复盘行动建议" detail={`${review.suggestedActions.length} 条`} />
        {review.suggestedActions.length === 0 && (
          <p className="notice-text">当前还没有可推进的行动建议；先完成工单并同步学习条目。</p>
        )}
        <div className="review-action-list">
          {review.suggestedActions.map((action) => (
            <ReviewActionRow
              action={action}
              isPromoted={Boolean(promotedActionIds[action.id])}
              key={action.id}
              onPromoteAction={onPromoteAction}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { ArrowRight, DatabaseZap, FileText, Gauge, Lightbulb, ListChecks, Network, ShieldCheck } from 'lucide-react';

import { ChannelMessageBubble } from './ChannelMessageBubble';
import {
  ResearchPlaybookPanel,
  ResearchTaskQueuePanel,
  ValidationSection,
} from './ChannelInsightPanels';
import { Badge, PanelHeader, StructuredList } from './commonUi';
import { HandoffOperationTimeline } from './HandoffOperationTimeline';
import { IdeaDiscussionComposer } from './IdeaDiscussionComposer';
import { IdeaEvidenceSignalSummary } from './IdeaEvidenceSignalSummary';
import { IdeaOwnerAssignmentControl } from './IdeaOwnerAssignmentControl';
import {
  ideaDiscussionExtractionLabelByKind,
  resolveIdeaDiscussionExtractionState,
  type IdeaDiscussionExtractionKind,
} from './ideaDiscussionExtractionModel';
import { MetricBars } from './MetricBars';
import { OrganizationScopeBar } from './OpportunityRadarView';
import { handoffTargetOptions } from './projectExecutionModel';
import { ideaWorkspaceTabs, resolveIdeaLifecycleStage, type IdeaWorkspaceTabKey } from '../domain/ideaWorkspace';
import type { IdeaDetailViewModel } from '../domain/ideaDetailView';
import type { ProjectHandoffOperationTimeline } from '../domain/handoffOperations';
import {
  buildResearchArtifactQualityScorecard,
  buildResearchPlaybookExecutionPlan,
  type ResearchPlaybookTask,
} from '../domain/researchPlaybooks';
import type { calculateReadinessScore } from '../domain/selectors';
import { buildValidationDossier, type ExperimentCard } from '../domain/validationLab';
import type { OrganizationScope, UserChannelPreference } from '../domain/workspaceNavigation';
import type {
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  Channel,
  ChannelMember,
  ChannelMessage,
  IdeaRecord,
  IdeaResearchDossier,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionSystemStatusRecord,
  ProjectHandoffPayload,
  ProjectManagementConnectorReceipt,
  ProjectManagementTargetSystem,
  ReviewKnowledgeIntakePackage,
} from '../domain/types';

export function IdeaCenterView({
  agentRuntimeRuns,
  channels,
  ideas,
  organizationScope,
  organizationScopeLabel,
  connectorReceipt,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  ideaDetail,
  postLaunchAnalysis,
  productionStatusRecord,
  researchDossier,
  readiness,
  reviewKnowledgeIntakePackage,
  reviewSession,
  selectedIdea,
  selectedIdeaId,
  userChannelPreferences,
  ownerCandidates,
  onAcceptResearchArtifact,
  onAssignOwner,
  onCompleteResearch,
  onExtractIdeaMessage,
  onJoinChannel,
  onOpenPackage,
  onOrganizationScopeChange,
  onQueueArtifactQualityRemediation,
  onQueueExperimentAction,
  onQueueResearchTaskAction,
  onRunAiResearch,
  onSendIdeaMessage,
  onToggleFollowChannel,
  onTogglePinChannel,
  setSelectedIdeaId,
  showScopeBar = true,
}: {
  agentRuntimeRuns: AgentRuntimeRun[];
  channels: Channel[];
  ideas: IdeaRecord[];
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaDetail: IdeaDetailViewModel;
  postLaunchAnalysis: PostLaunchAnalysisModel;
  productionStatusRecord: ProductionSystemStatusRecord;
  researchDossier: IdeaResearchDossier;
  readiness: ReturnType<typeof calculateReadinessScore>;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
  selectedIdea: IdeaRecord;
  selectedIdeaId: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  ownerCandidates: ChannelMember[];
  onAcceptResearchArtifact: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onAssignOwner: (ownerMemberId: string) => void;
  onCompleteResearch: () => void;
  onExtractIdeaMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
  onJoinChannel: (channelId: string) => void;
  onOpenPackage: () => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onQueueArtifactQualityRemediation: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onQueueExperimentAction: (card: ExperimentCard) => void;
  onQueueResearchTaskAction: (task: ResearchPlaybookTask) => void;
  onRunAiResearch: () => void;
  onSendIdeaMessage: (content: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
  setSelectedIdeaId: (ideaId: string) => void;
  showScopeBar?: boolean;
}) {
  const canCompleteResearch = researchDossier.status === 'ready_for_human_review';
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));
  const [activeIdeaTab, setActiveIdeaTab] = useState<IdeaWorkspaceTabKey>('overview');

  return (
    <section className="content-grid two-column">
      {showScopeBar && (
        <div className="wide">
          <OrganizationScopeBar
            channels={channels}
            entityCount={ideas.length}
            entityLabel="Ideas"
            organizationScope={organizationScope}
            organizationScopeLabel={organizationScopeLabel}
            userChannelPreferences={userChannelPreferences}
            onJoinChannel={onJoinChannel}
            onOrganizationScopeChange={onOrganizationScopeChange}
            onToggleFollowChannel={onToggleFollowChannel}
            onTogglePinChannel={onTogglePinChannel}
          />
        </div>
      )}

      <div className="panel">
        <PanelHeader icon={Lightbulb} title="Idea 池" detail="可论证、可评分、可转立项" />
        {ideas.length === 0 && <p className="notice-text">当前范围下还没有 Idea。可以切回全部频道或从频道讨论中确认候选。</p>}
        <div className="idea-tabs">
          {ideas.map((idea) => (
            <button
              className={selectedIdeaId === idea.id ? 'idea-tab active' : 'idea-tab'}
              key={idea.id}
              onClick={() => setSelectedIdeaId(idea.id)}
              type="button"
            >
              <span>{idea.title}</span>
              <small>{channelNameById.get(idea.sourceChannelId) ?? idea.sourceChannelId} · {idea.status}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="立项准备度" detail={readiness.recommendation} />
        <div className="score-block">
          <strong>{readiness.overall}</strong>
          <span>/100</span>
        </div>
        <MetricBars dimensions={readiness.dimensions} />
        <div className="package-actions">
          <button
            className="primary-action"
            disabled={!researchDossier.projectPackageIntent.canCreateDraft}
            onClick={onOpenPackage}
            type="button"
          >
            转入立项包
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <IdeaWorkspacePanel
        activeTab={activeIdeaTab}
        agentRuntimeRuns={agentRuntimeRuns}
        canCompleteResearch={canCompleteResearch}
        channelName={channelNameById.get(selectedIdea.sourceChannelId) ?? selectedIdea.sourceChannelId}
        idea={selectedIdea}
        ideaDetail={ideaDetail}
        connectorReceipt={connectorReceipt}
        handoffOperationTimeline={handoffOperationTimeline}
        handoffPayload={handoffPayload}
        handoffTargetSystem={handoffTargetSystem}
        postLaunchAnalysis={postLaunchAnalysis}
        productionStatusRecord={productionStatusRecord}
        ownerCandidates={ownerCandidates}
        onAcceptResearchArtifact={onAcceptResearchArtifact}
        onAssignOwner={onAssignOwner}
        onCompleteResearch={onCompleteResearch}
        onExtractIdeaMessage={onExtractIdeaMessage}
        onOpenPackage={onOpenPackage}
        onQueueArtifactQualityRemediation={onQueueArtifactQualityRemediation}
        onQueueExperimentAction={onQueueExperimentAction}
        onQueueResearchTaskAction={onQueueResearchTaskAction}
        onRunAiResearch={onRunAiResearch}
        onSendIdeaMessage={onSendIdeaMessage}
        onSelectTab={setActiveIdeaTab}
        researchDossier={researchDossier}
        reviewKnowledgeIntakePackage={reviewKnowledgeIntakePackage}
        reviewSession={reviewSession}
      />
    </section>
  );
}

function IdeaDiscussionMessageCard({
  idea,
  message,
  onExtractMessage,
}: {
  idea: IdeaRecord;
  message: ChannelMessage;
  onExtractMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
}) {
  const extractionState = resolveIdeaDiscussionExtractionState(idea, message);
  const renderExtractionButton = (extractionKind: IdeaDiscussionExtractionKind) => {
    const label = ideaDiscussionExtractionLabelByKind[extractionKind];
    const isExtracted = extractionState[extractionKind];

    return (
      <button
        className={isExtracted ? 'ghost-action extracted' : 'ghost-action'}
        disabled={isExtracted}
        onClick={() => onExtractMessage(message, extractionKind)}
        type="button"
      >
        {isExtracted ? `已提取${label}` : `提取为${label}`}
      </button>
    );
  };

  return (
    <div className="idea-discussion-message-row" role="group" aria-label={`讨论消息：${message.content}`}>
      <ChannelMessageBubble message={message} onOpenSummary={() => undefined} />
      <div className="message-actions idea-extraction-actions" aria-label="提取讨论信号">
        {renderExtractionButton('evidence')}
        {renderExtractionButton('assumption')}
        {renderExtractionButton('counter_evidence')}
        {renderExtractionButton('risk')}
      </div>
    </div>
  );
}

function IdeaWorkspacePanel({
  activeTab,
  agentRuntimeRuns,
  canCompleteResearch,
  channelName,
  idea,
  ideaDetail,
  connectorReceipt,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  postLaunchAnalysis,
  productionStatusRecord,
  ownerCandidates,
  onAcceptResearchArtifact,
  onAssignOwner,
  onCompleteResearch,
  onExtractIdeaMessage,
  onOpenPackage,
  onQueueArtifactQualityRemediation,
  onQueueExperimentAction,
  onQueueResearchTaskAction,
  onRunAiResearch,
  onSendIdeaMessage,
  onSelectTab,
  researchDossier,
  reviewKnowledgeIntakePackage,
  reviewSession,
}: {
  activeTab: IdeaWorkspaceTabKey;
  agentRuntimeRuns: AgentRuntimeRun[];
  canCompleteResearch: boolean;
  channelName: string;
  idea: IdeaRecord;
  ideaDetail: IdeaDetailViewModel;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  postLaunchAnalysis: PostLaunchAnalysisModel;
  productionStatusRecord: ProductionSystemStatusRecord;
  ownerCandidates: ChannelMember[];
  onAcceptResearchArtifact: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onAssignOwner: (ownerMemberId: string) => void;
  onCompleteResearch: () => void;
  onExtractIdeaMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
  onOpenPackage: () => void;
  onQueueArtifactQualityRemediation: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onQueueExperimentAction: (card: ExperimentCard) => void;
  onQueueResearchTaskAction: (task: ResearchPlaybookTask) => void;
  onRunAiResearch: () => void;
  onSendIdeaMessage: (content: string) => void;
  onSelectTab: (tab: IdeaWorkspaceTabKey) => void;
  researchDossier: IdeaResearchDossier;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
}) {
  const lifecycleStage = resolveIdeaLifecycleStage(idea.status);
  const ownerName = ideaDetail.header.ownerName;
  const persistedOwnerCandidate = ownerCandidates.find((candidate) => candidate.name === idea.ownerName);
  const currentOwnerMemberId = persistedOwnerCandidate?.id ?? '';
  const defaultDraftOwnerMemberId = persistedOwnerCandidate?.id ?? ownerCandidates[0]?.id ?? '';
  const externalDocumentIdsByKey = new Map(
    connectorReceipt?.externalDocumentIds?.map((document) => [document.externalKey, document.externalId]) ?? [],
  );
  const handoffTargetLabel =
    handoffTargetOptions.find((option) => option.key === handoffTargetSystem)?.label ?? handoffTargetSystem;
  const validationDossier = buildValidationDossier({
    idea,
    ideaDetail,
    researchDossier,
  });
  const researchExecutionPlan = buildResearchPlaybookExecutionPlan({
    dossier: researchDossier,
    idea,
  });
  const researchArtifactRows = agentRuntimeRuns
    .filter((run) => run.ideaId === idea.id)
    .flatMap((run) =>
      (run.researchArtifacts ?? []).map((artifact) => ({
        artifact,
        run,
      })),
    );

  return (
    <div className="panel wide">
      <PanelHeader icon={FileText} title={idea.title} detail={`${lifecycleStage} · ${ownerName}`} />
      <div className="segmented idea-workspace-tabs" role="group" aria-label="Idea 详情标签">
        {ideaWorkspaceTabs.map((tab) => (
          <button
            className={activeTab === tab.key ? 'segment active' : 'segment'}
            key={tab.key}
            onClick={() => onSelectTab(tab.key)}
            title={tab.description}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="idea-workspace-body">
          <p className="body-copy">{idea.summary}</p>
          <StructuredList
            items={[
              ['Owner', ownerName],
              ['来源频道', channelName],
              ['生命周期', lifecycleStage],
              ['产品类型', idea.productType],
              ['成功指标', idea.successMetrics.join('、')],
              ['下一步', researchDossier.feasibility.rationale],
              ['讨论消息', `${ideaDetail.discussion.messages.length} 条`],
              ['知识素材', `${ideaDetail.review.knowledgeArtifactCount} 条待沉淀`],
            ]}
          />
          <div className="package-actions">
            <IdeaOwnerAssignmentControl
              currentOwnerMemberId={currentOwnerMemberId}
              defaultOwnerMemberId={defaultDraftOwnerMemberId}
              key={`${idea.id}:${defaultDraftOwnerMemberId}`}
              ownerCandidates={ownerCandidates}
              onAssignOwner={onAssignOwner}
            />
            <button className="secondary-action" disabled={!ideaDetail.research.canRunAiResearch} onClick={onRunAiResearch} type="button">
              AI 辅助调研
            </button>
          </div>
        </div>
      )}

      {activeTab === 'discussion' && (
        <div className="idea-discussion-workspace">
          <div className="message-stream im-stream compact-list">
            {ideaDetail.discussion.messages.map((message) => (
              <IdeaDiscussionMessageCard
                idea={idea}
                key={message.id}
                message={message}
                onExtractMessage={onExtractIdeaMessage}
              />
            ))}
            <article className="message">
              <div className="avatar">{ownerName.slice(0, 1)}</div>
              <div className="message-body">
                <div className="message-meta">
                  <strong>{ownerName}</strong>
                  <span>Idea Owner · 待确认</span>
                </div>
                <p>围绕“{idea.title}”补齐业务判断、反例和推进约束。</p>
              </div>
            </article>
            <article className="message ai">
              <div className="avatar ai-avatar">A</div>
              <div className="message-body">
                <div className="message-meta">
                  <strong>AI 调研员</strong>
                  <span>可行性辅助 · {researchDossier.status}</span>
                </div>
                <p>{researchDossier.researchQuestions[0] ?? '等待补充研究问题。'}</p>
              </div>
            </article>
          </div>
          <IdeaDiscussionComposer onSendMessage={onSendIdeaMessage} />
        </div>
      )}

      {activeTab === 'evidence' && (
        <div className="idea-evidence-workspace">
          <IdeaEvidenceSignalSummary idea={idea} />

          <section>
            <div className="channel-card-header compact">
              <Gauge size={17} aria-hidden="true" />
              <h3>成熟度解释</h3>
              <span>{ideaDetail.maturity.overall}/100</span>
            </div>
            <div className="idea-maturity-grid">
              {ideaDetail.maturity.dimensions.map((dimension) => (
                <article className="maturity-card" key={dimension.key}>
                  <div>
                    <strong>{dimension.label}</strong>
                    <span>{dimension.score}/100</span>
                  </div>
                  <p>{dimension.rationale}</p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="channel-card-header compact">
              <ListChecks size={17} aria-hidden="true" />
              <h3>假设台账</h3>
              <span>
                {ideaDetail.hypothesisLedger.supportedCount} 支持 · {ideaDetail.hypothesisLedger.unresolvedCount} 待证
              </span>
            </div>
            <div className="hypothesis-list">
              {ideaDetail.hypothesisLedger.hypotheses.map((hypothesis) => (
                <article className="hypothesis-row" key={hypothesis.id}>
                  <div>
                    <strong>{hypothesis.statement}</strong>
                    <span>{hypothesis.status} · 证据 {hypothesis.evidenceRefs.length} · 反证 {hypothesis.counterEvidenceRefs.length}</span>
                  </div>
                  <div className="reaction-strip compact">
                    <span>赞 {hypothesis.reactionSummary.support}</span>
                    <span>疑问 {hypothesis.reactionSummary.questions}</span>
                    <span>反例 {hypothesis.reactionSummary.counterEvidence}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="channel-card-header compact">
              <Network size={17} aria-hidden="true" />
              <h3>证据图谱</h3>
              <span>{ideaDetail.evidenceGraph.links.length} 关系</span>
            </div>
            <div className="evidence-graph-list">
              {ideaDetail.evidenceGraph.nodes.slice(0, 8).map((node) => (
                <article className={`evidence-node ${node.type}`} key={node.id}>
                  <strong>{node.label}</strong>
                  <span>{node.type}</span>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'research' && (
        <>
          {researchDossier.researchPlaybook && <ResearchPlaybookPanel playbook={researchDossier.researchPlaybook} />}
          <ResearchTaskQueuePanel plan={researchExecutionPlan} onQueueResearchTaskAction={onQueueResearchTaskAction} />
          {researchArtifactRows.length > 0 && (
            <section className="research-task-panel" role="group" aria-label="Agent 调研产物">
              <div className="channel-card-header compact">
                <DatabaseZap size={17} aria-hidden="true" />
                <h3>Agent 调研产物</h3>
                <span>{researchArtifactRows.length} 个产物</span>
              </div>
              <div className="research-task-grid">
                {researchArtifactRows.map(({ artifact, run }) => {
                  const isAccepted = idea.evidence.some(
                    (evidence) => evidence.id === `ev-agent-artifact-${artifact.id}`,
                  );
                  const scorecard = buildResearchArtifactQualityScorecard(artifact);
                  const isQualityBlocked = scorecard.gate !== 'ready_for_human_review';
                  const gateTone = scorecard.gate === 'ready_for_human_review' ? 'positive' : 'warn';
                  const acceptanceButtonLabel = isAccepted
                    ? '已采纳'
                    : isQualityBlocked
                      ? scorecard.gateLabel
                      : '采纳为判断材料';

                  return (
                    <article className="research-task-card" key={`${run.id}:${artifact.id}`}>
                      <div className="research-task-card-main">
                        <div>
                          <strong>{artifact.title}</strong>
                          <span>
                            {run.actor} · 置信度 {Math.round(artifact.confidence * 100)}%
                          </span>
                        </div>
                        <div className="package-actions compact">
                          <Badge tone={run.status === 'succeeded' ? 'positive' : run.status === 'failed' ? 'warn' : 'accent'}>
                            {run.status}
                          </Badge>
                          <button
                            className="secondary-action compact"
                            disabled={isAccepted || isQualityBlocked}
                            onClick={isAccepted || isQualityBlocked ? undefined : () => onAcceptResearchArtifact(run.id, artifact)}
                            type="button"
                          >
                            {acceptanceButtonLabel}
                          </button>
                          {isQualityBlocked && !isAccepted && (
                            <button
                              className="secondary-action compact"
                              onClick={() => onQueueArtifactQualityRemediation(run.id, artifact)}
                              type="button"
                            >
                              生成补证行动
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="research-artifact-quality">
                        <div>
                          <strong>质量 {scorecard.overall}/100</strong>
                          <span>{scorecard.reviewNotes[0]}</span>
                        </div>
                        <Badge tone={gateTone}>{scorecard.gateLabel}</Badge>
                      </div>
                      <div className="research-artifact-dimensions" aria-label={`${artifact.title}质量维度`}>
                        {scorecard.dimensions.map((dimension) => (
                          <span className={dimension.status} key={`${artifact.id}:quality:${dimension.key}`}>
                            {dimension.label} {dimension.score}
                          </span>
                        ))}
                      </div>
                      <p>{artifact.summary}</p>
                      <div className="research-playbook-tags" aria-label={`${artifact.title}证据引用`}>
                        {artifact.evidenceRefs.slice(0, 5).map((ref) => (
                          <span key={`${artifact.id}:evidence:${ref}`}>证据 {ref}</span>
                        ))}
                      </div>
                      <div className="research-playbook-tags" aria-label={`${artifact.title}风险与建议`}>
                        {artifact.riskSignals.slice(0, 3).map((risk) => (
                          <span key={`${artifact.id}:risk:${risk}`}>风险 {risk}</span>
                        ))}
                        {artifact.nextActions.slice(0, 3).map((action) => (
                          <span key={`${artifact.id}:next:${action}`}>建议 {action}</span>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          <div className="validation-dossier">
            <div className="channel-card-header compact">
              <ShieldCheck size={17} aria-hidden="true" />
              <h3>验证档案</h3>
              <span>{validationDossier.status}</span>
            </div>
            <div className="validation-section-grid" role="group" aria-label="验证档案分区">
              <ValidationSection title="事实" items={validationDossier.facts} sources={validationDossier.sectionSources.facts} />
              <ValidationSection
                title="证据主张"
                items={validationDossier.evidenceBackedClaims}
                sources={validationDossier.sectionSources.evidenceBackedClaims}
              />
              <ValidationSection title="AI 推断" items={validationDossier.aiInferences} sources={validationDossier.sectionSources.aiInferences} />
              <ValidationSection title="未知问题" items={validationDossier.openQuestions} sources={validationDossier.sectionSources.openQuestions} />
              <ValidationSection title="反证" items={validationDossier.counterEvidence} sources={validationDossier.sectionSources.counterEvidence} />
              <ValidationSection title="风险" items={validationDossier.risks} sources={validationDossier.sectionSources.risks} />
              <ValidationSection
                title="建议"
                items={[validationDossier.recommendation.rationale]}
                sources={validationDossier.sectionSources.recommendation}
              />
            </div>
            <div className="experiment-card-list">
              {validationDossier.experimentCards.map((card) => (
                <article className="experiment-card" key={card.id}>
                  <div>
                    <strong>{card.title}</strong>
                    <span>{card.status} · {card.successMetric}</span>
                  </div>
                  <button className="secondary-action compact" onClick={() => onQueueExperimentAction(card)} type="button">
                    加入行动队列
                  </button>
                  <p>{card.method}</p>
                </article>
              ))}
            </div>
          </div>
          <div className="research-summary">
            <div>
              <span>可行性</span>
              <strong>{researchDossier.feasibility.score}/100</strong>
            </div>
            <div>
              <span>系统建议</span>
              <strong>{researchDossier.feasibility.recommendation}</strong>
            </div>
            <div>
              <span>立项包</span>
              <strong>{researchDossier.targetProjectPackageId}</strong>
            </div>
          </div>
          <p className="body-copy">{researchDossier.feasibility.rationale}</p>
          <StructuredList
            items={[
              ['关键发现', researchDossier.keyFindings.join('；')],
              ['待证问题', researchDossier.researchQuestions.join('；')],
              ['实验建议', researchDossier.suggestedExperiments.join('；')],
            ]}
          />
          <div className="research-signal-grid">
            <section>
              <h3>内部信号</h3>
              {researchDossier.internalSignals.slice(0, 3).map((signal) => (
                <article className="smart-mini-row" key={signal.id}>
                  <strong>{signal.label}</strong>
                  <span>{signal.sourceType} · {Math.round(signal.strength * 100)}%</span>
                </article>
              ))}
            </section>
            <section>
              <h3>外部/变化信号</h3>
              {researchDossier.externalSignals.slice(0, 3).map((signal) => (
                <article className="smart-mini-row" key={signal.id}>
                  <strong>{signal.label}</strong>
                  <span>{signal.sourceType} · {Math.round(signal.strength * 100)}%</span>
                </article>
              ))}
            </section>
          </div>
          <div className="package-actions">
            <button className="secondary-action" disabled={!canCompleteResearch} onClick={onCompleteResearch} type="button">
              {canCompleteResearch ? '确认验证档案' : '验证档案已确认'}
            </button>
            <button className="secondary-action" disabled={!ideaDetail.research.canRunAiResearch} onClick={onRunAiResearch} type="button">
              运行 Agent Runtime
            </button>
          </div>
        </>
      )}

      {activeTab === 'package' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['目标立项包', researchDossier.targetProjectPackageId],
              ['是否可创建', researchDossier.projectPackageIntent.canCreateDraft ? '可以创建草案' : '仍有阻塞'],
              ['阻塞项', researchDossier.projectPackageIntent.blockers.join('；') || '无'],
            ]}
          />
          <div className="package-actions">
            <button
              className="primary-action"
              disabled={!researchDossier.projectPackageIntent.canCreateDraft}
              onClick={onOpenPackage}
              type="button"
            >
              查看立项包
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'handoff' && (
        <div className="idea-workspace-body">
          <HandoffOperationTimeline timeline={handoffOperationTimeline} compact />
          <StructuredList
            items={[
              ['目标系统', handoffTargetLabel],
              ['交接状态', connectorReceipt?.status ?? handoffPayload.status],
              ['外部项目 ID', connectorReceipt?.externalProjectId ?? '待生成'],
              ['外部任务', `${handoffPayload.workItems.length} 个`],
              ['外部文档', `${handoffPayload.documents.length} 份：Pages / 需求文档 / 设计文档`],
              [
                '当前状态',
                researchDossier.projectPackageIntent.canCreateDraft ? '等待立项审批后推送' : '等待补齐立项条件',
              ],
            ]}
          />
          <div className="handoff-preview">
            {handoffPayload.documents.map((document) => (
              <article className="handoff-row" key={document.externalKey}>
                <div>
                  <strong>{document.title}</strong>
                  <span>
                    {document.kind} · {externalDocumentIdsByKey.get(document.externalKey) ?? '外部链接待生成'}
                  </span>
                </div>
                <Badge tone={externalDocumentIdsByKey.has(document.externalKey) ? 'positive' : 'accent'}>
                  {document.labels.at(-1) ?? 'document'}
                </Badge>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'analysis' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['上线状态', productionStatusRecord.status],
              ['外部项目', productionStatusRecord.externalProjectId ?? '等待生产系统回写'],
              ['任务完成', `${productionStatusRecord.taskCompletionRate}%`],
              ['文档完成', `${productionStatusRecord.documentCompletionRate}%`],
              ['达成率', `${postLaunchAnalysis.overallAchievementRate}%`],
              ['分析结论', postLaunchAnalysis.summary],
            ]}
          />
          <div className="review-signal-list">
            {postLaunchAnalysis.metricModels.map((metric) => (
              <article className="review-signal-row" key={metric.id}>
                <div>
                  <div className="candidate-meta">
                    <Badge tone={metric.achieved ? 'positive' : 'warn'}>
                      {metric.achieved ? '已达成' : '待复盘'}
                    </Badge>
                    <Badge>{metric.eventName}</Badge>
                  </div>
                  <h3>{metric.metric}</h3>
                  <p>{metric.interpretation}</p>
                  <span>{metric.databaseTable}.{metric.databaseField}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'review' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['复盘会', reviewSession.title],
              ['复盘状态', reviewSession.status],
              ['参与者', reviewSession.participants.map((participant) => `${participant.name}(${participant.type})`).join('、')],
              ['知识包', reviewSession.knowledgeIntakePackageId],
              ['知识素材', `${reviewKnowledgeIntakePackage.artifacts.length} 条`],
              ['知识去向', reviewKnowledgeIntakePackage.targetKnowledgeBase],
            ]}
          />
          <div className="review-signal-list">
            {reviewSession.agenda.map((agenda) => (
              <article className="review-signal-row" key={agenda}>
                <div>
                  <h3>{agenda}</h3>
                  <span>{reviewSession.decisions.join('；')}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


import {
  Activity,
  DatabaseZap,
  FileText,
  Lightbulb,
  ListChecks,
  Network,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ideaCandidateFeedbackOptions,
  summarizeIdeaCandidateFeedback,
  type IdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackKind,
} from '../domain/channelInsights';
import type { ResearchPlaybookExecutionPlan, ResearchPlaybookTask } from '../domain/researchPlaybooks';
import type {
  ActionItem,
  Channel,
  ChannelDailyInsight,
  ChannelGovernancePolicy,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelSmartLinkKey,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  CognitiveDiff,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  IdeaResearchPlaybookSnapshot,
  KnowledgeCandidate,
  LearningLoopReview,
  RiskLevel,
  Topic,
} from '../domain/types';
import type { ValidationDossierSectionSource } from '../domain/validationLab';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import { Badge, PanelHeader, StructuredList } from './commonUi';

const riskLevels: RiskLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'];

export function ChannelSmartPanel({
  activeTab,
  activeSmartLink,
  actions,
  dailyInsight,
  diffs,
  externalScannerJobs,
  externalSources,
  governancePolicy,
  ideaCandidate,
  ideaCandidateFeedbackCounts,
  knowledgeCandidates,
  knowledgePacket,
  learningReview,
  onCreateExternalSource,
  onCreateDailyDiff,
  onQueueExternalScanJob,
  onPromoteApprovedActionToIdea,
  onPromoteDailyDiffAction,
  onReviewIdeaCandidate,
  onReviewKnowledgePacket,
  onRecordIdeaCandidateFeedback,
  summary,
  topics: relatedTopics,
  workspace,
}: {
  activeTab: ChannelWorkspaceTabKey;
  activeSmartLink: ChannelSmartLinkKey;
  actions: ActionItem[];
  dailyInsight: ChannelDailyInsight;
  diffs: CognitiveDiff[];
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  governancePolicy: ChannelGovernancePolicy;
  ideaCandidate: ChannelIdeaCandidate;
  ideaCandidateFeedbackCounts: IdeaCandidateFeedbackCounts;
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgePacket: ChannelKnowledgePacket;
  learningReview: LearningLoopReview;
  onCreateExternalSource: () => void;
  onCreateDailyDiff: () => void;
  onQueueExternalScanJob: (sourceId?: string) => void;
  onPromoteApprovedActionToIdea: (actionId: string) => void;
  onPromoteDailyDiffAction: (diffId: string) => void;
  onReviewIdeaCandidate: (decision: 'accept' | 'reject') => void;
  onReviewKnowledgePacket: (decision: 'approve' | 'reject') => void;
  onRecordIdeaCandidateFeedback: (reaction: IdeaCandidateFeedbackKind) => void;
  summary: ChannelSummarySnapshot;
  topics: Topic[];
  workspace: ChannelWorkspace;
}) {
  const diffIds = new Set(diffs.map((diff) => diff.id));

  if (activeTab === 'canvas') {
    return (
      <>
        <div className="channel-card-header compact">
          <FileText size={17} aria-hidden="true" />
          <h3>文档</h3>
          <span>{workspace.canvases.length}</span>
        </div>
        <StructuredList
          items={[
            ['文档', `${workspace.canvases.length} 个`],
            ['内容块', `${workspace.canvasBlocks.length} 个`],
            ['来源引用', `${workspace.canvases.flatMap((canvas) => canvas.sourceRefs).length} 条`],
            ['权限边界', '继承频道读写治理'],
          ]}
        />
      </>
    );
  }

  if (activeTab === 'lists') {
    return (
      <>
        <div className="channel-card-header compact">
          <ListChecks size={17} aria-hidden="true" />
          <h3>Lists</h3>
          <span>{workspace.lists.length}</span>
        </div>
        <StructuredList
          items={[
            ['工作表', `${workspace.lists.length} 张`],
            ['字段', `${workspace.lists.flatMap((list) => list.fields).length} 个`],
            ['条目', `${workspace.listItems.length} 条`],
            ['交接边界', '外部执行仍走项目管理系统'],
          ]}
        />
      </>
    );
  }

  if (activeTab === 'ideas') {
    return (
      <>
        <div className="channel-card-header compact">
          <Lightbulb size={17} aria-hidden="true" />
          <h3>Idea 候选</h3>
          <span>{ideaCandidate.reviewStatus}</span>
        </div>
        <IdeaCandidatePreview
          candidate={ideaCandidate}
          feedbackCounts={ideaCandidateFeedbackCounts}
          onReact={onRecordIdeaCandidateFeedback}
          onReview={onReviewIdeaCandidate}
        />
      </>
    );
  }

  if (activeSmartLink === 'diff') {
    return (
      <>
        <div className="channel-card-header compact">
          <Activity size={17} aria-hidden="true" />
          <h3>Daily Diff</h3>
          <span>{diffs.length}</span>
        </div>
        <div className="workflow-actions source-actions">
          <button className="secondary-action" onClick={onCreateDailyDiff} type="button">
            生成 Daily Diff
            <Activity size={15} aria-hidden="true" />
          </button>
        </div>
        <DiffRows
          diffs={diffs}
          compact
          promotedActionIds={new Set(actions.map((action) => action.id))}
          onPromoteAction={onPromoteDailyDiffAction}
        />
      </>
    );
  }

  if (activeSmartLink === 'radar') {
    return (
      <>
        <div className="channel-card-header compact">
          <Network size={17} aria-hidden="true" />
          <h3>主题雷达</h3>
          <span>{relatedTopics.length}</span>
        </div>
        <TopicRows topics={relatedTopics} compact />
      </>
    );
  }

  if (activeSmartLink === 'actions') {
    return (
      <>
        <div className="channel-card-header compact">
          <ListChecks size={17} aria-hidden="true" />
          <h3>行动建议</h3>
          <span>{actions.length}</span>
        </div>
        <div className="smart-mini-list">
          {actions.slice(0, 4).map((action) => (
            <article className="smart-mini-row" key={action.id}>
              <strong>{action.title}</strong>
              <span>{action.status} · {action.priority} · {action.riskLevel}</span>
              <ActionOriginTrace compact origin={action.origin} />
              {action.status === 'Approved' && diffIds.has(action.id.replace(/^action-/, '')) && (
                <button className="primary-action compact" onClick={() => onPromoteApprovedActionToIdea(action.id)} type="button">
                  转为 Idea
                </button>
              )}
            </article>
          ))}
        </div>
      </>
    );
  }

  if (activeSmartLink === 'knowledge') {
    return (
      <>
        <div className="channel-card-header compact">
          <DatabaseZap size={17} aria-hidden="true" />
          <h3>知识素材</h3>
          <span>{knowledgeCandidates.length}</span>
        </div>
        <KnowledgePacketPreview packet={knowledgePacket} onReview={onReviewKnowledgePacket} />
        <div className="smart-mini-list">
          {knowledgeCandidates.slice(0, 4).map((candidate) => (
            <article className="smart-mini-row" key={candidate.id}>
              <strong>{candidate.title}</strong>
              <span>{candidate.targetZone} · {candidate.reviewStatus}</span>
            </article>
          ))}
        </div>
      </>
    );
  }

  if (activeSmartLink === 'review') {
    return (
      <>
        <div className="channel-card-header compact">
          <RefreshCw size={17} aria-hidden="true" />
          <h3>复盘学习</h3>
          <span>{learningReview.status}</span>
        </div>
        <StructuredList
          items={[
            ['健康度', String(learningReview.healthScore)],
            ['学习同步', `${learningReview.syncedLearningEntries}/${learningReview.totalLearningEntries}`],
            ['指标追踪', `${learningReview.metricSignals.filter((signal) => signal.status === 'tracking').length}/${learningReview.metricSignals.length}`],
            ['建议动作', `${learningReview.suggestedActions.length} 条`],
          ]}
        />
      </>
    );
  }

  if (activeSmartLink === 'governance') {
    return <ChannelGovernancePanel policy={governancePolicy} />;
  }

  return (
    <>
      <div className="channel-card-header compact">
        <FileText size={17} aria-hidden="true" />
        <h3>每日洞察</h3>
        <span>{dailyInsight.generatedAt.slice(0, 10)}</span>
      </div>
      <ChannelDailyInsightPanel
        externalScannerJobs={externalScannerJobs}
        externalSources={externalSources}
        insight={dailyInsight}
        summary={summary}
        workspace={workspace}
        onCreateDailyDiff={onCreateDailyDiff}
        onCreateExternalSource={onCreateExternalSource}
        onQueueExternalScanJob={onQueueExternalScanJob}
      />
      <KnowledgePacketPreview packet={knowledgePacket} onReview={onReviewKnowledgePacket} compact />
      <IdeaCandidatePreview
        candidate={ideaCandidate}
        feedbackCounts={ideaCandidateFeedbackCounts}
        onReact={onRecordIdeaCandidateFeedback}
        onReview={onReviewIdeaCandidate}
        compact
      />
    </>
  );
}

export function ChannelIdeaPicker({
  ideas,
  moduleLabel,
  selectedIdeaId,
  onSelectIdea,
}: {
  ideas: IdeaRecord[];
  moduleLabel: string;
  selectedIdeaId: string;
  onSelectIdea: (ideaId: string) => void;
}) {
  return (
    <section className="channel-object-switcher" aria-label={`${moduleLabel}对象选择`}>
      <div>
        <span>当前模块</span>
        <strong>{moduleLabel}</strong>
      </div>
      <div className="channel-object-list">
        {ideas.length === 0 && <p className="notice-text">当前频道还没有可推进的 Idea。</p>}
        {ideas.map((idea) => (
          <button
            className={selectedIdeaId === idea.id ? 'channel-object-pill active' : 'channel-object-pill'}
            key={idea.id}
            onClick={() => onSelectIdea(idea.id)}
            type="button"
          >
            <span>{idea.title}</span>
            <small>{idea.status}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function EmptyChannelIdeaState({ channel, moduleLabel }: { channel: Channel; moduleLabel: string }) {
  return (
    <section className="panel wide empty-channel-state">
      <PanelHeader icon={Lightbulb} title={moduleLabel} detail={channel.name} />
      <p className="body-copy">
        当前频道还没有进入机会生命周期的 Idea。可以先回到讨论或每日洞察，把有价值的知识素材确认为 Idea 候选。
      </p>
    </section>
  );
}

export function ResearchPlaybookPanel({ playbook }: { playbook: IdeaResearchPlaybookSnapshot }) {
  return (
    <section className="research-playbook" role="group" aria-label="研究 Playbook">
      <div className="channel-card-header compact">
        <Search size={17} aria-hidden="true" />
        <h3>研究 Playbook</h3>
        <span>{playbook.skillSnapshots.length} 个技能</span>
      </div>
      <div className="research-playbook-overview">
        <div>
          <span>推荐路径</span>
          <strong>{playbook.title}</strong>
          <p>{playbook.summary}</p>
        </div>
        <div className="research-playbook-tags" aria-label="评估标准">
          {playbook.evaluationCriteria.slice(0, 8).map((criterion) => (
            <span key={criterion}>{criterion}</span>
          ))}
        </div>
      </div>
      <div className="research-skill-grid" aria-label="研究技能">
        {playbook.skillSnapshots.map((skill) => (
          <article className="research-skill-card" key={skill.id}>
            <div>
              <strong>{skill.name}</strong>
              <span>{skill.category} · {skill.riskLevel}</span>
            </div>
            <p>{skill.description}</p>
          </article>
        ))}
      </div>
      <div className="research-source-line">
        <span>来源</span>
        <strong>{playbook.sourceRefs.slice(0, 4).join(' · ')}</strong>
      </div>
    </section>
  );
}

export function ResearchTaskQueuePanel({
  plan,
  onQueueResearchTaskAction,
}: {
  plan: ResearchPlaybookExecutionPlan;
  onQueueResearchTaskAction: (task: ResearchPlaybookTask) => void;
}) {
  return (
    <section className="research-task-panel" role="group" aria-label="Playbook 调研任务">
      <div className="channel-card-header compact">
        <ListChecks size={17} aria-hidden="true" />
        <h3>Playbook 调研任务</h3>
        <span>{plan.tasks.length} 个任务 · {plan.humanApprovalRequired ? '含人工确认' : '自动低风险'}</span>
      </div>
      <div className="research-task-grid">
        {plan.tasks.map((task) => (
          <article className="research-task-card" key={task.id}>
            <div className="research-task-card-main">
              <div>
                <strong>{task.title}</strong>
                <span>{task.ownerRole} · {task.priority} · {task.riskLevel}</span>
              </div>
              <button className="secondary-action compact" onClick={() => onQueueResearchTaskAction(task)} type="button">
                加入调研队列
              </button>
            </div>
            <p>{task.summary}</p>
            <div className="research-playbook-tags" aria-label={`${task.title}来源路由`}>
              {task.sourceRoutes.map((route) => (
                <span key={`${task.id}:${route.kind}:${route.inputRef}`}>
                  {route.label}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ValidationSection({
  items,
  sources = [],
  title,
}: {
  items: string[];
  sources?: ValidationDossierSectionSource[];
  title: string;
}) {
  const sourceRefsByLabel = new Map(sources.map((source) => [source.label, source.sourceRefs]));

  return (
    <section className="validation-section">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p>暂无</p>
      ) : (
        <ul>
          {items.slice(0, 4).map((item) => {
            const sourceRefs = sourceRefsByLabel.get(item) ?? [];

            return (
              <li key={item}>
                <span>{item}</span>
                {sourceRefs.length > 0 && <small>来源 {sourceRefs.join(' · ')}</small>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ChannelDailyInsightPanel({
  externalScannerJobs,
  externalSources,
  insight,
  summary,
  workspace,
  onCreateExternalSource,
  onCreateDailyDiff,
  onQueueExternalScanJob,
}: {
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  insight: ChannelDailyInsight;
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
  onCreateDailyDiff: () => void;
  onCreateExternalSource: () => void;
  onQueueExternalScanJob: (sourceId?: string) => void;
}) {
  const latestExternalJobBySourceId = externalScannerJobs
    .filter((job) => job.channelId === workspace.channel.id)
    .sort((first, second) => second.requestedAt.localeCompare(first.requestedAt))
    .reduce<Map<string, ExternalScannerJob>>((entries, job) => {
      if (!entries.has(job.sourceId)) {
        entries.set(job.sourceId, job);
      }

      return entries;
    }, new Map());

  return (
    <div className="daily-insight">
      <StructuredList
        items={[
          ['频道管理员', workspace.admins.map((member) => member.name).join('、') || '待指定'],
          ['AI 角色', workspace.aiParticipants.map((member) => `${member.name}(${member.role})`).join('、') || '未加入'],
          ['外部服务', 'External Scanner Service · webhook 回写'],
          [
            '外部扫描',
            insight.externalSourceCoverage
              ? `${insight.externalSourceCoverage.healthySourceCount}/${insight.externalSourceCoverage.enabledSourceCount} 健康 · 共 ${insight.externalSourceCoverage.sourceCount} 源`
              : '未配置',
          ],
          ['最近扫描', insight.externalSourceCoverage?.latestRunAt ?? '暂无'],
          ['关系结构', summary.relationships.join('；')],
          ['默会模式', summary.tacitPatterns.join('；')],
          ['场景', summary.scenarios.join('；')],
        ]}
      />
      <section className="daily-source-governance">
        <div className="source-governance-heading">
          <h4>外部信息源</h4>
          <div className="workflow-actions source-actions">
            <button className="secondary-action" onClick={onCreateDailyDiff} type="button">
              生成 Daily Diff
              <Activity size={15} aria-hidden="true" />
            </button>
            <button className="secondary-action" onClick={onCreateExternalSource} type="button">
              新增外部信息源
              <Search size={15} aria-hidden="true" />
            </button>
            <button
              className="ghost-action"
              disabled={externalSources.length === 0}
              onClick={() => onQueueExternalScanJob()}
              type="button"
            >
              创建扫描任务
              <RefreshCw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="smart-mini-list">
          {externalSources.length === 0 && <p className="notice-text">暂无外部信息源。</p>}
          {externalSources.map((source) => {
            const latestJob = latestExternalJobBySourceId.get(source.id);

            return (
              <article className="smart-mini-row source-row" key={source.id}>
                <div>
                  <strong>{source.name}</strong>
                  <span>
                    {source.type} · {source.cadence} · {source.trustLevel} · {source.enabled ? '启用' : '停用'} · job{' '}
                    {latestJob?.status ?? '未排队'}
                  </span>
                </div>
                <button
                  className="ghost-action compact-action"
                  disabled={!source.enabled}
                  onClick={() => onQueueExternalScanJob(source.id)}
                  type="button"
                >
                  扫描
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <div className="daily-insight-grid">
        <section>
          <h4>频道内摘要</h4>
          <div className="smart-mini-list">
            {insight.internalSummary.map((item) => (
              <article className="smart-mini-row" key={item}>
                <strong>{item}</strong>
                <span>internal</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>外部信号</h4>
          <div className="smart-mini-list">
            {insight.externalSignals.map((signal) => (
              <article className="smart-mini-row" key={signal.id}>
                <strong>{signal.title}</strong>
                <span>
                  {signal.source} · {Math.round(signal.confidence * 100)}% · {signal.url ?? '无链接'} · {signal.summary}
                </span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>候选 Idea</h4>
          <div className="smart-mini-list">
            {insight.candidateIdeas.map((idea) => (
              <article className="smart-mini-row" key={idea.id}>
                <strong>{idea.title}</strong>
                <span>{Math.round(idea.confidence * 100)}% · {idea.feedbackPriority}</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>变化</h4>
          <div className="smart-mini-list">
            {insight.changes.map((change) => (
              <article className="smart-mini-row" key={change.id}>
                <strong>{change.title}</strong>
                <span>{change.type} · {change.evidenceCount} 证据 · {Math.round(change.confidence * 100)}%</span>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h4>推荐动作</h4>
          <div className="smart-mini-list">
            {insight.recommendedActions.map((action) => (
              <article className="smart-mini-row" key={action}>
                <strong>{action}</strong>
                <span>等待频道管理员确认</span>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function ChannelGovernancePanel({ policy }: { policy: ChannelGovernancePolicy }) {
  const permissionLabels = [
    ['邀请', 'canInviteMembers'],
    ['AI 角色', 'canManageAiRoles'],
    ['知识确认', 'canApproveKnowledge'],
    ['高风险', 'canApproveHighRiskActions'],
    ['提议知识', 'canProposeKnowledge'],
    ['跨频道推荐', 'canRecommendCrossChannelContent'],
  ] as const;

  return (
    <>
      <div className="channel-card-header compact">
        <ShieldCheck size={17} aria-hidden="true" />
        <h3>治理与权限</h3>
        <span>{policy.aiParticipation.mode}</span>
      </div>
      <div className="governance-grid">
        <section className="governance-section">
          <h4>AI 参与边界</h4>
          <StructuredList
            items={[
              ['管理员', policy.admins.join('、')],
              ['AI 角色', policy.aiParticipants.join('、')],
              ['可观察', policy.aiParticipation.canObserve ? '允许' : '禁止'],
              ['被 @ 响应', policy.aiParticipation.canRespondWhenMentioned ? '允许' : '禁止'],
              ['主动建议', policy.aiParticipation.canProactivelySuggest ? '允许' : '需请求'],
              ['主动执行', policy.aiParticipation.canActWithoutMention ? '主持模式允许' : '需触发事件'],
            ]}
          />
        </section>

        <section className="governance-section">
          <h4>知识同步权限</h4>
          <StructuredList
            items={[
              ['可见范围', policy.knowledgeSync.visibility],
              ['审核状态', policy.knowledgeSync.reviewStatus],
              ['可同步', policy.knowledgeSync.canSyncToKnowledgeBase ? '允许' : '等待管理员确认'],
              ['审批要求', policy.knowledgeSync.requiresAdminApproval ? '必须频道管理员确认' : '可自动同步'],
              ['确认人', policy.knowledgeRecommendation.approverIds.join('、') || '未配置'],
              ['确认动作', policy.knowledgeRecommendation.confirmationAction],
            ]}
          />
        </section>

        <section className="governance-section">
          <h4>角色与能力</h4>
          <div className="risk-rule-list">
            {policy.roleAssignments.map((assignment) => (
              <article className="risk-rule-row" key={assignment.memberId}>
                <Badge tone={assignment.kind === 'ai' ? 'accent' : assignment.governanceRole === 'channel_admin' ? 'positive' : 'neutral'}>
                  {assignment.governanceRole}
                </Badge>
                <div>
                  <strong>{assignment.name}</strong>
                  <span>
                    {assignment.role} · 知识确认 {assignment.canApproveKnowledge ? '允许' : '禁止'} · 高风险审批{' '}
                    {assignment.canApproveHighRiskActions ? '允许' : '禁止'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>邀请审批记录</h4>
          {policy.invitationRecords.length === 0 ? (
            <p className="notice-text">当前频道没有待处理或已结束的邀请记录。</p>
          ) : (
            <div className="risk-rule-list">
              {policy.invitationRecords.map((record) => (
                <article className="risk-rule-row" key={record.memberId}>
                  <Badge tone={record.status === 'pending' ? 'warn' : record.status === 'accepted' ? 'positive' : 'neutral'}>
                    {record.status}
                  </Badge>
                  <div>
                    <strong>{record.name}</strong>
                    <span>
                      {record.role} · 邀请人 {record.invitedByName ?? record.invitedBy ?? '未知'} ·{' '}
                      {record.decidedAt ?? record.invitedAt ?? '未记录'}
                    </span>
                    <span>{record.nextAction}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="governance-section">
          <h4>AI 角色目录</h4>
          {policy.aiRoleDirectory.length === 0 ? (
            <p className="notice-text">当前频道还没有 AI 角色。</p>
          ) : (
            <div className="risk-rule-list">
              {policy.aiRoleDirectory.map((role) => (
                <article className="risk-rule-row" key={role.memberId}>
                  <Badge tone="accent">{role.aiMode}</Badge>
                  <div>
                    <strong>{role.name}</strong>
                    <span>{role.role}</span>
                    <div className="permission-chip-row" aria-label={`${role.name} AI 能力`}>
                      <span>{role.canObserve ? '可观察' : '不可观察'}</span>
                      <span>{role.canRespondWhenMentioned ? '@ 响应' : '不响应'}</span>
                      <span>{role.canProactivelySuggest ? '主动建议' : '仅被动'}</span>
                      <span>{role.canActWithoutMention ? '主动执行' : '需触发'}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="governance-section">
          <h4>成员权限矩阵</h4>
          <div className="permission-matrix-list">
            {policy.permissionMatrix.map((row) => (
              <article className="permission-matrix-row" key={row.memberId}>
                <div>
                  <strong>{row.name}</strong>
                  <span>{row.governanceRole}</span>
                </div>
                <div className="permission-chip-row" aria-label={`${row.name} 权限`}>
                  {permissionLabels.map(([label, key]) => (
                    <span className={row[key] ? 'allowed' : ''} key={key}>
                      {label}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>跨频道推荐</h4>
          <StructuredList
            items={[
              ['主动发现关联', policy.crossChannelReferences.canDiscoverRelatedContent ? '允许' : '禁止'],
              ['直接推荐入频道', policy.crossChannelReferences.canRecommendIntoChannel ? '允许' : '等待确认'],
              ['来源频道确认', policy.crossChannelReferences.requiresSourceAdminConfirmation ? '需要' : '不需要'],
              ['目标频道确认', policy.crossChannelReferences.requiresTargetAdminConfirmation ? '需要' : '不需要'],
              ['可见范围', policy.crossChannelReferences.visibility],
              ['确认动作', policy.crossChannelReferences.confirmationAction],
            ]}
          />
        </section>

        <section className="governance-section">
          <h4>高风险审批链</h4>
          <div className="risk-rule-list">
            {policy.approvalChain.map((step) => (
              <article className="risk-rule-row" key={step.riskLevel}>
                <Badge tone={step.requiredApproverCount > 0 ? 'warn' : 'positive'}>{step.riskLevel}</Badge>
                <div>
                  <strong>{step.actionScope}</strong>
                  <span>
                    {step.approvalMode} · {step.requiredApproverRole} · {step.requiredApproverCount} 人确认
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="governance-section">
          <h4>风险等级规则</h4>
          <div className="risk-rule-list">
            {policy.riskRules.map((rule) => (
              <article className="risk-rule-row" key={rule.riskLevel}>
                <Badge tone={rule.requiresAdminApproval ? 'warn' : 'positive'}>{rule.riskLevel}</Badge>
                <div>
                  <strong>{rule.defaultDecision}</strong>
                  <span>{rule.description}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function KnowledgePacketPreview({
  compact = false,
  packet,
  onReview,
}: {
  compact?: boolean;
  packet: ChannelKnowledgePacket;
  onReview: (decision: 'approve' | 'reject') => void;
}) {
  const isPending = packet.reviewStatus === 'pending_admin_review';

  return (
    <div className={compact ? 'knowledge-packet compact' : 'knowledge-packet'}>
      <div className="knowledge-packet-heading">
        <div>
          <strong>知识库包预览</strong>
          <span>{packet.targetKnowledgeBase} · {packet.reviewStatus}</span>
        </div>
        <Badge tone={packet.reviewStatus === 'approved_for_sync' ? 'positive' : 'accent'}>
          {packet.blocks.length} blocks
        </Badge>
      </div>
      <StructuredList
        items={[
          ['权限', `${packet.permission.visibility} · ${packet.permission.adminRole}确认`],
          ['向量提示', packet.vectorHints.topics.join('、')],
          ['证据链', `${packet.traceability.messageIds.length} 消息 · ${packet.traceability.diffIds.length} Diff`],
        ]}
      />
      {!compact && (
        <div className="knowledge-block-list">
          {packet.blocks.map((block) => (
            <article className="knowledge-block" key={block.id}>
              <Badge>{block.type}</Badge>
              <strong>{block.title}</strong>
              <span>{block.content}</span>
            </article>
          ))}
        </div>
      )}
      <div className="knowledge-packet-actions">
        <button className="secondary-action" disabled={!isPending} onClick={() => onReview('approve')} type="button">
          确认入库候选
        </button>
        <button className="ghost-action" disabled={!isPending} onClick={() => onReview('reject')} type="button">
          驳回
        </button>
      </div>
    </div>
  );
}

function IdeaCandidatePreview({
  candidate,
  compact = false,
  feedbackCounts,
  onReact,
  onReview,
}: {
  candidate: ChannelIdeaCandidate;
  compact?: boolean;
  feedbackCounts: IdeaCandidateFeedbackCounts;
  onReact: (reaction: IdeaCandidateFeedbackKind) => void;
  onReview: (decision: 'accept' | 'reject') => void;
}) {
  const isSuggested = candidate.reviewStatus === 'suggested';
  const feedbackSummary = summarizeIdeaCandidateFeedback(feedbackCounts, candidate.confidence);
  const statusText: Record<ChannelIdeaCandidate['reviewStatus'], string> = {
    suggested: '待频道管理员确认',
    accepted_for_research: '已进入 Idea 池',
    rejected: '已驳回',
  };

  return (
    <div className={compact ? 'idea-candidate-preview compact' : 'idea-candidate-preview'}>
      <div className="idea-candidate-heading">
        <div>
          <strong>AI 生成 Idea 候选</strong>
          <span>{statusText[candidate.reviewStatus]} · {candidate.sourceChannelName}</span>
        </div>
        <Badge tone={feedbackSummary.priority === 'high' ? 'positive' : candidate.reviewStatus === 'accepted_for_research' ? 'positive' : 'accent'}>
          {Math.round(feedbackSummary.adjustedConfidence * 100)}% · {feedbackSummary.priorityLabel}
        </Badge>
      </div>
      <div className="idea-candidate-body">
        <h4>{candidate.title}</h4>
        <p>{candidate.idea.summary}</p>
      </div>
      <div className="reaction-strip" aria-label={`${candidate.title} 反馈`}>
        {ideaCandidateFeedbackOptions.map((option) => {
          const reaction = feedbackSummary.reactions.find((item) => item.key === option.key);

          return (
            <button
              className={reaction && reaction.count > 0 ? 'reaction-button active' : 'reaction-button'}
              key={option.key}
              onClick={() => onReact(option.key)}
              type="button"
            >
              {option.label}
              <span>{reaction?.count ?? 0}</span>
            </button>
          );
        })}
      </div>
      <StructuredList
        items={[
          ['触发依据', candidate.rationale[0]],
          ['研究问题', candidate.researchQuestions[0]],
          ['下一步', candidate.nextAction],
        ]}
      />
      {!compact && (
        <div className="smart-mini-list">
          {candidate.idea.successMetrics.map((metric) => (
            <article className="smart-mini-row" key={metric}>
              <strong>{metric}</strong>
              <span>进入 Idea 池后用于准备度评分和后续调研</span>
            </article>
          ))}
        </div>
      )}
      <div className="idea-candidate-actions">
        <button className="secondary-action" disabled={!isSuggested} onClick={() => onReview('accept')} type="button">
          {isSuggested ? '确认进入 Idea 池' : '已处理'}
        </button>
        <button className="ghost-action" disabled={!isSuggested} onClick={() => onReview('reject')} type="button">
          驳回
        </button>
      </div>
    </div>
  );
}

export function DailyDiffView({ diffs }: { diffs: CognitiveDiff[] }) {
  return (
    <section className="panel full-panel">
      <PanelHeader icon={Activity} title="每日认知变化" detail="相比历史状态的主题 diff" />
      <DiffRows diffs={diffs} />
    </section>
  );
}


function DiffRows({
  compact = false,
  diffs,
  onPromoteAction,
  promotedActionIds = new Set<string>(),
}: {
  compact?: boolean;
  diffs: CognitiveDiff[];
  onPromoteAction?: (diffId: string) => void;
  promotedActionIds?: Set<string>;
}) {
  return (
    <div className={compact ? 'data-list compact-list' : 'data-list'}>
      {diffs.map((diff) => {
        const promoted = promotedActionIds.has(`action-${diff.id}`);

        return (
          <article className="data-row" key={diff.id}>
            <div>
              <Badge tone="accent">{diff.type}</Badge>
              <h3>{diff.title}</h3>
              <p>{diff.suggestedAction}</p>
            </div>
            <div className="confidence">
              <strong>{Math.round(diff.confidence * 100)}%</strong>
              <span>{diff.evidenceCount} 证据</span>
              {onPromoteAction && (
                <button
                  className="secondary-action"
                  disabled={promoted}
                  onClick={() => onPromoteAction(diff.id)}
                  type="button"
                >
                  {promoted ? '已进入行动队列' : '转入行动队列'}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function TopicRows({ compact = false, topics: topicRows }: { compact?: boolean; topics: Topic[] }) {
  return (
    <div className={compact ? 'data-list compact-list' : 'data-list'}>
      {topicRows.map((topic) => (
        <article className="data-row" key={topic.id}>
          <div>
            <Badge tone={topic.change === 'Rising' ? 'positive' : 'neutral'}>{topic.change}</Badge>
            <h3>{topic.title}</h3>
            <p>{topic.status} · 关联 {topic.channelIds.length} 个频道</p>
          </div>
          <div className="heat-meter" aria-label={`${topic.title} 热度 ${topic.heat}`}>
            <span style={{ width: `${topic.heat}%` }} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function ActionQueueView({
  actions,
  cognitiveDiffs,
  riskFilter,
  setRiskFilter,
  onDecision,
  onPromoteToIdea,
}: {
  actions: ActionItem[];
  cognitiveDiffs: CognitiveDiff[];
  riskFilter: RiskLevel;
  setRiskFilter: (riskLevel: RiskLevel) => void;
  onDecision: (actionId: string, decision: 'approve' | 'reject') => void;
  onPromoteToIdea: (actionId: string) => void;
}) {
  const diffIds = new Set(cognitiveDiffs.map((diff) => diff.id));

  return (
    <section className="panel full-panel">
      <PanelHeader icon={ListChecks} title="AI 行动队列" detail="自动触发动作的治理入口" />
      <div className="segmented" role="group" aria-label="风险等级筛选">
        {riskLevels.map((level) => (
          <button
            className={riskFilter === level ? 'segment active' : 'segment'}
            key={level}
            onClick={() => setRiskFilter(level)}
            type="button"
          >
            {level}
          </button>
        ))}
      </div>
      <div className="action-list">
        {actions.map((action) => (
          <div className="action-row" key={action.id}>
            <div>
              <strong>{action.title}</strong>
              <span>{action.status}</span>
              <ActionOriginTrace origin={action.origin} />
            </div>
            <div className="row-badges">
              <Badge>{action.priority}</Badge>
              <Badge tone={action.riskLevel === 'L3' || action.riskLevel === 'L4' ? 'warn' : 'neutral'}>
                {action.riskLevel}
              </Badge>
            </div>
            {['Suggested', 'NeedsHuman', 'Running'].includes(action.status) && (
              <div className="workflow-actions">
                <button className="secondary-action" onClick={() => onDecision(action.id, 'approve')} type="button">
                  批准
                </button>
                <button className="ghost-action" onClick={() => onDecision(action.id, 'reject')} type="button">
                  驳回
                </button>
              </div>
            )}
            {action.status === 'Approved' && diffIds.has(action.id.replace(/^action-/, '')) && (
              <div className="workflow-actions">
                <button className="primary-action compact" onClick={() => onPromoteToIdea(action.id)} type="button">
                  转为 Idea
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function ActionOriginTrace({
  compact = false,
  origin,
}: {
  compact?: boolean;
  origin?: ActionItem['origin'];
}) {
  if (!origin) {
    return null;
  }

  const leadingRefs = origin.sourceRefs.slice(0, 2);
  const hasFullTrace = origin.sourceRefs.length > leadingRefs.length;

  return (
    <div className={compact ? 'action-origin-trace compact' : 'action-origin-trace'}>
      <small className="action-origin">来源：{origin.label}</small>
      {leadingRefs.length > 0 && <small className="action-origin refs">{leadingRefs.join(' · ')}</small>}
      {hasFullTrace && (
        <div className="action-origin-chain" aria-label="完整来源引用">
          {origin.sourceRefs.map((sourceRef) => (
            <span className="source-ref-chip" key={sourceRef}>
              {sourceRef}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}


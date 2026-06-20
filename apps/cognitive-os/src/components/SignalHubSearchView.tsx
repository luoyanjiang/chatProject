import { useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  FileText,
  ListChecks,
  MessageSquareText,
  Network,
  Paperclip,
  Search,
  Workflow,
  X,
} from 'lucide-react';
import {
  buildSignalHubSearchAnswer,
  buildSignalHubSearchAnswerAuditEventDraft,
  searchSignalHub,
  type SignalHubSearchAnswer,
  type SignalHubSearchPermissionTrace,
  type SignalHubSearchRecord,
  type SignalHubSearchResultKind,
} from '../domain/signalHubSearch';
import {
  buildSignalHubSearchSubscription,
  deleteSignalHubSearchSubscription,
  evaluateSignalHubSearchSubscriptions,
  markSignalHubSearchSubscriptionSeen,
  pauseSignalHubSearchSubscription,
  resumeSignalHubSearchSubscription,
  type SignalHubSearchSubscriptionEvaluation,
  type SignalHubSearchSubscription,
} from '../domain/signalHubSearchSubscriptions';
import type { SignalHubSearchSubscriptionAuditOperation } from '../domain/signalHubSearchSubscriptionAudit';
import type { AuditEvent } from '../domain/types';

const resultKindLabels: Record<SignalHubSearchResultKind, string> = {
  approval: '审批',
  agent_output: 'Agent 输出',
  agent_recommendation: 'Agent 推荐',
  channel: '频道',
  context_signal: '上下文信号',
  context_snapshot: '上下文快照',
  context_topic: '上下文主题',
  document: '文档',
  file: '文件',
  list: 'Lists',
  message: '消息',
  opportunity: '机会',
  thread: '线程',
  workflow_generation: 'Workflow',
};

const resultKindOrder: SignalHubSearchResultKind[] = [
  'message',
  'thread',
  'document',
  'file',
  'list',
  'context_topic',
  'context_signal',
  'context_snapshot',
  'opportunity',
  'workflow_generation',
  'agent_output',
  'agent_recommendation',
  'approval',
  'channel',
];

const resultKindIconByKind: Record<SignalHubSearchResultKind, typeof MessageSquareText> = {
  approval: FileText,
  agent_output: Bot,
  agent_recommendation: Bot,
  channel: MessageSquareText,
  context_signal: Network,
  context_snapshot: FileText,
  context_topic: Network,
  document: FileText,
  file: Paperclip,
  list: ListChecks,
  message: MessageSquareText,
  opportunity: Search,
  thread: MessageSquareText,
  workflow_generation: Workflow,
};

type SignalHubSearchResultAction =
  | 'create_list_item'
  | 'create_opportunity'
  | 'insert_document'
  | 'open_context'
  | 'request_agent_analysis';
type SignalHubSearchPanelMode = 'citations' | 'permissions' | 'subscriptions' | 'trace' | null;

interface SignalHubSearchActionStatus {
  action: SignalHubSearchResultAction;
  message: string;
  sourceRef: string;
}

interface SignalHubSearchAnswerBuildRequest {
  actor: string;
  now: string;
  permissionTrace?: SignalHubSearchPermissionTrace;
  query: string;
  results: SignalHubSearchRecord[];
}

interface SignalHubSearchAnswerBuildResult {
  answer: SignalHubSearchAnswer;
  auditEventDraft?: AuditEvent;
}

interface SignalHubSearchViewProps {
  answerAuditActor?: string;
  initialQuery?: string;
  initialSavedSearchSubscriptions?: SignalHubSearchSubscription[];
  index: SignalHubSearchRecord[];
  now?: string;
  onCreateListItemFromResult?: (result: SignalHubSearchRecord) => boolean;
  onCreateOpportunityFromResult?: (result: SignalHubSearchRecord) => boolean;
  onBuildSearchAnswer?: (
    request: SignalHubSearchAnswerBuildRequest,
  ) => Promise<SignalHubSearchAnswerBuildResult> | SignalHubSearchAnswerBuildResult;
  onInsertResultToDocument?: (result: SignalHubSearchRecord) => boolean;
  onOpenContextHub?: (result: SignalHubSearchRecord) => void;
  onSearchAnswerAuditDraft?: (event: AuditEvent) => void;
  onRequestAgentAnalysisFromResult?: (result: SignalHubSearchRecord) => boolean;
  onSavedSearchSubscriptionAudit?: (event: {
    currentResultCount?: number;
    currentSourceRefs?: string[];
    operation: SignalHubSearchSubscriptionAuditOperation;
    subscription: SignalHubSearchSubscription;
  }) => void;
  onSavedSearchSubscriptionsChange?: (subscriptions: SignalHubSearchSubscription[]) => void;
  permissionTraceForQuery?: (query: string) => SignalHubSearchPermissionTrace;
  savedSearchSubscriptions?: SignalHubSearchSubscription[];
}

const isContextSearchResult = (result: SignalHubSearchRecord) =>
  result.kind === 'context_topic' ||
  result.kind === 'context_signal' ||
  result.kind === 'context_snapshot' ||
  result.kind === 'agent_output' ||
  result.kind === 'agent_recommendation';

export function SignalHubSearchView({
  answerAuditActor = 'SignalHub Search',
  initialQuery = '',
  initialSavedSearchSubscriptions = [],
  index,
  now = '2026-06-15T10:00:00.000Z',
  onCreateListItemFromResult,
  onCreateOpportunityFromResult,
  onBuildSearchAnswer,
  onInsertResultToDocument,
  onOpenContextHub,
  onSearchAnswerAuditDraft,
  onRequestAgentAnalysisFromResult,
  onSavedSearchSubscriptionAudit,
  onSavedSearchSubscriptionsChange,
  permissionTraceForQuery,
  savedSearchSubscriptions,
}: SignalHubSearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [answer, setAnswer] = useState<SignalHubSearchAnswer | undefined>();
  const [answerStatus, setAnswerStatus] = useState('');
  const [isAnswerLoading, setIsAnswerLoading] = useState(false);
  const [actionStatuses, setActionStatuses] = useState<SignalHubSearchActionStatus[]>([]);
  const [savedSearchStatus, setSavedSearchStatus] = useState('');
  const [localSavedSearchSubscriptions, setLocalSavedSearchSubscriptions] = useState<SignalHubSearchSubscription[]>(
    initialSavedSearchSubscriptions,
  );
  const [activeSearchPanel, setActiveSearchPanel] = useState<SignalHubSearchPanelMode>(() =>
    (savedSearchSubscriptions ?? initialSavedSearchSubscriptions).length > 0 ? 'subscriptions' : null,
  );
  const effectiveSavedSearchSubscriptions = savedSearchSubscriptions ?? localSavedSearchSubscriptions;
  const results = useMemo(() => searchSignalHub(index, query), [index, query]);
  const subscriptionEvaluations = useMemo(
    () =>
      evaluateSignalHubSearchSubscriptions({
        index,
        subscriptions: effectiveSavedSearchSubscriptions,
      }),
    [effectiveSavedSearchSubscriptions, index],
  );
  const groupedResults = useMemo(
    () =>
      resultKindOrder
        .map((kind) => ({
          kind,
          label: resultKindLabels[kind],
          results: results.filter((result) => result.kind === kind),
        }))
        .filter((group) => group.results.length > 0),
    [results],
  );
  const trimmedQuery = query.trim();

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setAnswer(undefined);
    setAnswerStatus('');
    setActionStatuses([]);
    setActiveSearchPanel(null);
  };

  const handleBuildAnswer = async () => {
    const permissionTrace = permissionTraceForQuery?.(trimmedQuery);
    const buildLocalAnswer = () => {
      const localAnswer = buildSignalHubSearchAnswer({
        permissionTrace,
        query: trimmedQuery,
        results,
      });

      return {
        answer: localAnswer,
        auditEventDraft: buildSignalHubSearchAnswerAuditEventDraft({
          actor: answerAuditActor,
          answer: localAnswer,
          now,
        }),
      };
    };

    setAnswerStatus('');
    setIsAnswerLoading(true);
    try {
      const buildResult =
        onBuildSearchAnswer === undefined
          ? buildLocalAnswer()
          : await onBuildSearchAnswer({
              actor: answerAuditActor,
              now,
              permissionTrace,
              query: trimmedQuery,
              results,
            });

      setAnswer(buildResult.answer);
      onSearchAnswerAuditDraft?.(buildResult.auditEventDraft ?? buildLocalAnswer().auditEventDraft);
    } catch {
      const fallbackResult = buildLocalAnswer();

      setAnswer(fallbackResult.answer);
      setAnswerStatus('后端回答生成失败，已使用本地可见索引生成临时回答。');
      onSearchAnswerAuditDraft?.(fallbackResult.auditEventDraft);
    } finally {
      setIsAnswerLoading(false);
    }
  };

  const applySavedSearchSubscriptions = (nextSubscriptions: SignalHubSearchSubscription[]) => {
    if (savedSearchSubscriptions === undefined) {
      setLocalSavedSearchSubscriptions(nextSubscriptions);
    }

    onSavedSearchSubscriptionsChange?.(nextSubscriptions);
  };

  const handleSaveSearchSubscription = () => {
    const nextSubscription = buildSignalHubSearchSubscription({
      now,
      query: trimmedQuery,
      results,
    });
    const nextSubscriptions = [
      nextSubscription,
      ...effectiveSavedSearchSubscriptions.filter((subscription) => subscription.query !== nextSubscription.query),
    ];

    applySavedSearchSubscriptions(nextSubscriptions);
    onSavedSearchSubscriptionAudit?.({
      currentResultCount: results.length,
      currentSourceRefs: results.map((result) => result.sourceRef),
      operation: 'created',
      subscription: nextSubscription,
    });
    setActiveSearchPanel('subscriptions');
    setSavedSearchStatus(`已订阅 ${nextSubscription.title}`);
  };

  const handleMarkSearchSubscriptionSeen = (evaluation: SignalHubSearchSubscriptionEvaluation) => {
    applySavedSearchSubscriptions(
      markSignalHubSearchSubscriptionSeen({
        currentResultCount: evaluation.currentResultCount,
        currentSourceRefs: evaluation.currentSourceRefs,
        subscriptionId: evaluation.subscription.id,
        subscriptions: effectiveSavedSearchSubscriptions,
      }),
    );
    onSavedSearchSubscriptionAudit?.({
      currentResultCount: evaluation.currentResultCount,
      currentSourceRefs: evaluation.currentSourceRefs,
      operation: 'seen',
      subscription: evaluation.subscription,
    });
    setSavedSearchStatus(`已将 ${evaluation.subscription.title} 的新增结果标记为已读`);
  };

  const handlePauseSearchSubscription = (evaluation: SignalHubSearchSubscriptionEvaluation) => {
    applySavedSearchSubscriptions(
      pauseSignalHubSearchSubscription({
        now,
        subscriptionId: evaluation.subscription.id,
        subscriptions: effectiveSavedSearchSubscriptions,
      }),
    );
    onSavedSearchSubscriptionAudit?.({
      currentResultCount: evaluation.currentResultCount,
      currentSourceRefs: evaluation.currentSourceRefs,
      operation: 'paused',
      subscription: evaluation.subscription,
    });
    setSavedSearchStatus(`已暂停 ${evaluation.subscription.title} 的搜索提醒`);
  };

  const handleResumeSearchSubscription = (evaluation: SignalHubSearchSubscriptionEvaluation) => {
    applySavedSearchSubscriptions(
      resumeSignalHubSearchSubscription({
        subscriptionId: evaluation.subscription.id,
        subscriptions: effectiveSavedSearchSubscriptions,
      }),
    );
    onSavedSearchSubscriptionAudit?.({
      currentResultCount: evaluation.currentResultCount,
      currentSourceRefs: evaluation.currentSourceRefs,
      operation: 'resumed',
      subscription: evaluation.subscription,
    });
    setSavedSearchStatus(`已恢复 ${evaluation.subscription.title} 的搜索提醒`);
  };

  const handleDeleteSearchSubscription = (evaluation: SignalHubSearchSubscriptionEvaluation) => {
    applySavedSearchSubscriptions(
      deleteSignalHubSearchSubscription({
        subscriptionId: evaluation.subscription.id,
        subscriptions: effectiveSavedSearchSubscriptions,
      }),
    );
    onSavedSearchSubscriptionAudit?.({
      currentResultCount: evaluation.currentResultCount,
      currentSourceRefs: evaluation.currentSourceRefs,
      operation: 'deleted',
      subscription: evaluation.subscription,
    });
    setSavedSearchStatus(`已取消订阅 ${evaluation.subscription.title}`);
  };

  const handleResultAction = (action: SignalHubSearchResultAction, result: SignalHubSearchRecord) => {
    const actionConfig = {
      create_list_item: {
        failureMessage: '未找到可写入的 List',
        onAction: onCreateListItemFromResult,
        successMessage: '已创建 List item',
      },
      create_opportunity: {
        failureMessage: '未创建机会',
        onAction: onCreateOpportunityFromResult,
        successMessage: '已创建机会',
      },
      insert_document: {
        failureMessage: '未找到可写入的文档',
        onAction: onInsertResultToDocument,
        successMessage: '已插入文档',
      },
      open_context: {
        failureMessage: '未打开上下文',
        onAction: (target: SignalHubSearchRecord) => {
          onOpenContextHub?.(target);
          return Boolean(onOpenContextHub);
        },
        successMessage: '已打开上下文',
      },
      request_agent_analysis: {
        failureMessage: '未请求 Agent 分析',
        onAction: onRequestAgentAnalysisFromResult,
        successMessage: '已请求 Agent 分析',
      },
    } satisfies Record<
      SignalHubSearchResultAction,
      {
        failureMessage: string;
        onAction?: (target: SignalHubSearchRecord) => boolean;
        successMessage: string;
      }
    >;
    const config = actionConfig[action];
    const didApply = config.onAction?.(result) ?? false;

    const nextStatus = {
      action,
      message: `${didApply ? config.successMessage : config.failureMessage}：${result.title}`,
      sourceRef: result.sourceRef,
    };

    setActionStatuses((current) => [
      ...current.filter((status) => status.sourceRef !== result.sourceRef || status.action !== action),
      nextStatus,
    ]);
  };

  const renderSearchSidePanel = () => {
    if (!activeSearchPanel) {
      return null;
    }

    return (
      <aside className="signalhub-search-side-panel" aria-label="搜索详情">
        <header className="signalhub-search-side-panel-header">
          <div>
            <span>Details</span>
            <h3>
              {activeSearchPanel === 'subscriptions'
                ? '搜索订阅'
                : activeSearchPanel === 'citations'
                  ? '引用来源'
                  : activeSearchPanel === 'permissions'
                    ? '权限过滤 Trace'
                    : '回答生成 Trace'}
            </h3>
          </div>
          <button aria-label="关闭搜索详情" className="icon-button" onClick={() => setActiveSearchPanel(null)} type="button">
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        {activeSearchPanel === 'subscriptions' ? (
          <section className="signalhub-search-subscriptions" aria-label="搜索订阅">
            <div className="signalhub-search-subscriptions-heading">
              <span className="module-kicker">
                <Bell size={14} aria-hidden="true" />
                搜索订阅
              </span>
              <strong>{subscriptionEvaluations.length}</strong>
            </div>
            {savedSearchStatus && (
              <p className="signalhub-search-subscription-status" aria-live="polite">
                {savedSearchStatus}
              </p>
            )}
            {subscriptionEvaluations.length === 0 ? (
              <p>订阅当前搜索后，SignalHub 会提示新增的可见结果。</p>
            ) : (
              <div className="signalhub-search-subscription-list">
                {subscriptionEvaluations.map((evaluation) => (
                  <article key={evaluation.subscription.id}>
                    <div>
                      <strong>{evaluation.subscription.title}</strong>
                      <p>{evaluation.subscription.query}</p>
                    </div>
                    <div className="signalhub-search-subscription-meta">
                      <span>{evaluation.currentResultCount} 条结果</span>
                      <span>
                        {evaluation.status === 'paused'
                          ? '提醒已暂停'
                          : evaluation.status === 'new_results'
                            ? `新增 ${evaluation.newResultCount}`
                            : '暂无新增'}
                      </span>
                      {evaluation.newSourceRefs.slice(0, 3).map((sourceRef) => (
                        <span key={`${evaluation.subscription.id}-${sourceRef}`}>{sourceRef}</span>
                      ))}
                      {evaluation.status === 'new_results' && (
                        <button
                          aria-label={`标记 ${evaluation.subscription.title} 新增结果已读`}
                          className="ghost-action compact-action"
                          onClick={() => handleMarkSearchSubscriptionSeen(evaluation)}
                          type="button"
                        >
                          标记已读
                        </button>
                      )}
                      {evaluation.status === 'paused' ? (
                        <button
                          aria-label={`恢复 ${evaluation.subscription.title} 搜索提醒`}
                          className="ghost-action compact-action"
                          onClick={() => handleResumeSearchSubscription(evaluation)}
                          type="button"
                        >
                          恢复
                        </button>
                      ) : (
                        <button
                          aria-label={`暂停 ${evaluation.subscription.title} 搜索提醒`}
                          className="ghost-action compact-action"
                          onClick={() => handlePauseSearchSubscription(evaluation)}
                          type="button"
                        >
                          暂停
                        </button>
                      )}
                      <button
                        aria-label={`取消 ${evaluation.subscription.title} 搜索订阅`}
                        className="ghost-action compact-action"
                        onClick={() => handleDeleteSearchSubscription(evaluation)}
                        type="button"
                      >
                        取消
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {activeSearchPanel === 'trace' && answer ? (
          <div className="signalhub-search-side-panel-body">
            <section className="signalhub-search-answer-coverage" aria-label="回答来源覆盖">
              <div>
                <span>来源覆盖</span>
                <strong>{answer.sourceCoverage.total}</strong>
              </div>
              <div className="signalhub-search-answer-coverage-pills">
                {answer.sourceCoverage.byKind.map((item) => (
                  <span key={item.kind}>{`${item.kind} ${item.count}`}</span>
                ))}
                {answer.sourceCoverage.channelNames.map((channelName) => (
                  <span key={channelName}>{channelName}</span>
                ))}
                {answer.sourceCoverage.permissionScope.map((scope) => (
                  <span key={scope}>{scope}</span>
                ))}
              </div>
            </section>
            <section className="signalhub-search-answer-grounding" aria-label="回答可信度与权限边界">
              <div className="signalhub-search-answer-grounding-score">
                <span>可信度</span>
                <strong>{answer.grounding.confidenceLabel}</strong>
              </div>
              <div className="signalhub-search-answer-grounding-body">
                <p>{answer.grounding.permissionBoundary}</p>
                <p>{answer.grounding.selectionPolicy}</p>
                <div className="signalhub-search-answer-grounding-pills">
                  {answer.grounding.rankingReasons.map((reason) => (
                    <span key={reason}>{reason}</span>
                  ))}
                  {answer.grounding.unresolvedGaps.map((gap) => (
                    <span key={gap}>{gap}</span>
                  ))}
                </div>
              </div>
            </section>
            <section className="signalhub-search-answer-coverage" aria-label="回答生成 Trace">
              <div>
                <span>候选记录</span>
                <strong>{answer.trace.candidateCount}</strong>
              </div>
              <div className="signalhub-search-answer-coverage-pills">
                <span>{`已引用 ${answer.trace.citationQuality.selectedCount}`}</span>
                <span>{`未引用 ${answer.trace.citationQuality.omittedCandidateCount}`}</span>
                <span>{`可见未引用 ${answer.trace.omittedVisibleCandidateCount}`}</span>
                <span>{`权限过滤 ${answer.trace.filteredCandidateCount}`}</span>
                <span>{`权限范围 ${answer.trace.permissionScopeSummary}`}</span>
                <span>{`有匹配原因 ${answer.trace.citationQuality.citationsWithMatchReasons}`}</span>
                <span>{`有权限范围 ${answer.trace.citationQuality.citationsWithPermissionScope}`}</span>
                {answer.trace.missingSourceReasons.map((reason) => (
                  <span key={`missing-source-${reason}`}>{reason}</span>
                ))}
                {answer.trace.filteredPermissionScope.slice(0, 4).map((scope) => (
                  <span key={`filtered-scope-${scope}`}>{scope}</span>
                ))}
                {answer.trace.omittedCandidateSourceRefs.slice(0, 4).map((sourceRef) => (
                  <span key={`omitted-${sourceRef}`}>{`未引用 ${sourceRef}`}</span>
                ))}
                {answer.permissionTrace?.filteredCandidates.slice(0, 3).map((candidate, index) => (
                  <span key={`filtered-candidate-${candidate.kind}-${candidate.channelId ?? index}`}>
                    {candidate.channelName ?? candidate.channelId ?? '未知频道'}
                  </span>
                ))}
                {answer.permissionTrace?.filteredCandidates.slice(0, 3).map((candidate, index) => (
                  <span key={`filtered-kind-${candidate.kind}-${candidate.channelId ?? index}`}>{candidate.kind}</span>
                ))}
                {answer.permissionTrace?.filteredCandidates.slice(0, 3).map((candidate, index) => (
                  <span key={`filtered-permission-${candidate.kind}-${candidate.channelId ?? index}`}>
                    {candidate.requiredPermission}
                  </span>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {activeSearchPanel === 'permissions' && answer?.permissionTrace ? (
          <section className="signalhub-search-permission-trace" aria-label="权限过滤 Trace">
            <div className="signalhub-search-permission-trace-summary">
              <span>{`可见候选 ${answer.permissionTrace.visibleCandidateCount}`}</span>
              <span>{`隐藏候选 ${answer.permissionTrace.filteredCandidateCount}`}</span>
              {answer.permissionTrace.visiblePermissionScope.slice(0, 4).map((scope) => (
                <span key={`visible-permission-${scope}`}>{`可见范围 ${scope}`}</span>
              ))}
              {answer.permissionTrace.filteredPermissionScope.slice(0, 4).map((scope) => (
                <span key={`blocked-permission-${scope}`}>{`过滤范围 ${scope}`}</span>
              ))}
            </div>
            {answer.permissionTrace.filteredCandidates.length > 0 ? (
              <div className="signalhub-search-permission-candidates">
                {answer.permissionTrace.filteredCandidates.slice(0, 4).map((candidate, index) => (
                  <article
                    aria-label={`隐藏候选：${candidate.kind}`}
                    key={`permission-trace-${candidate.kind}-${candidate.channelId ?? index}`}
                  >
                    <strong>{`隐藏候选 ${candidate.kind}`}</strong>
                    <span>{candidate.channelName ?? candidate.channelId ?? '未知频道'}</span>
                    <span>{`需要 ${candidate.requiredPermission}`}</span>
                    {candidate.requiredPermissionScope.slice(0, 3).map((scope) => (
                      <span key={`permission-trace-scope-${candidate.kind}-${scope}`}>{scope}</span>
                    ))}
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {activeSearchPanel === 'citations' && answer ? (
          <div className="signalhub-search-citations" aria-label="引用来源" role="region">
            {answer.citations.map((citation) => (
              <article aria-label={`引用：${citation.sourceRef}`} key={citation.sourceRef}>
                <strong>{citation.title}</strong>
                <p>{citation.summary}</p>
                <div className="signalhub-search-citation-meta">
                  <span>{resultKindLabels[citation.kind]}</span>
                  {citation.channelName && <span>{citation.channelName}</span>}
                  <span>{citation.sourceRef}</span>
                  {citation.sourceRefs
                    .filter((sourceRef) => sourceRef !== citation.sourceRef)
                    .slice(0, 4)
                    .map((sourceRef) => (
                      <span key={`${citation.sourceRef}-${sourceRef}`}>{sourceRef}</span>
                    ))}
                  {citation.matchReasons.slice(0, 4).map((reason) => (
                    <span key={`${citation.sourceRef}-${reason}`}>{reason}</span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </aside>
    );
  };

  return (
    <section className="signalhub-search" aria-label="SignalHub 全局搜索">
      <div className="signalhub-search-header">
        <div>
          <span className="module-kicker">
            <Search size={14} aria-hidden="true" />
            全局搜索
          </span>
          <h2>搜索</h2>
          <p>在你可见的频道、讨论、文档、Lists、机会和 Agent 输出中查找内容，并让 AI 给出带引用的回答。</p>
        </div>
        <div className="signalhub-search-scope">
          <span>可搜索素材</span>
          <strong>{index.length}</strong>
        </div>
      </div>

      <form className="signalhub-search-box" role="search" onSubmit={(event) => event.preventDefault()}>
        <Search size={18} aria-hidden="true" />
        <input
          aria-label="全局搜索输入"
          type="search"
          value={query}
          placeholder="搜索消息、文档、Lists、机会、Agent 输出..."
          onChange={(event) => handleQueryChange(event.target.value)}
        />
        <button
          disabled={!trimmedQuery || results.length === 0 || isAnswerLoading}
          onClick={handleBuildAnswer}
          type="button"
        >
          {isAnswerLoading ? '生成中...' : '生成带引用回答'}
        </button>
        <button disabled={!trimmedQuery || results.length === 0} onClick={handleSaveSearchSubscription} type="button">
          订阅当前搜索
        </button>
        <button onClick={() => setActiveSearchPanel('subscriptions')} type="button">
          查看搜索订阅
        </button>
      </form>
      {answerStatus && (
        <p className="signalhub-search-answer-status" aria-live="polite">
          {answerStatus}
        </p>
      )}

      <div className={`signalhub-search-layout${activeSearchPanel ? ' with-panel' : ''}`}>
        <div className="signalhub-search-main">
          {answer && (
            <section className="signalhub-search-answer" aria-label="AI 带引用回答">
              <div>
                <span className="module-kicker">
                  <Bot size={14} aria-hidden="true" />
                  AI 回答
                </span>
                <h3>AI 带引用回答</h3>
              </div>
              <p>{answer.summary}</p>
              <div className="signalhub-search-answer-summary" aria-label="AI 回答摘要指标">
                <span>来源 {answer.sourceCoverage.total}</span>
                <span>引用 {answer.trace.citationQuality.selectedCount}</span>
                <span>可信度 {answer.grounding.confidenceLabel}</span>
                <span>权限过滤 {answer.trace.filteredCandidateCount}</span>
              </div>
              <div className="signalhub-search-answer-actions">
                <button onClick={() => setActiveSearchPanel('citations')} type="button">
                  查看引用来源
                </button>
                <button onClick={() => setActiveSearchPanel('trace')} type="button">
                  查看回答 Trace
                </button>
                <button
                  disabled={!answer.permissionTrace}
                  onClick={() => setActiveSearchPanel('permissions')}
                  type="button"
                >
                  查看权限过滤
                </button>
              </div>
            </section>
          )}

          <div className="signalhub-search-results">
            {groupedResults.length === 0 && (
              <div className="signalhub-search-empty">
                <strong>{trimmedQuery ? '没有找到匹配结果' : '输入关键词开始搜索'}</strong>
                <p>结果只会来自你有权限查看的频道和工作产物。</p>
              </div>
            )}
            {groupedResults.map((group) => {
              const Icon = resultKindIconByKind[group.kind];

              return (
                <section className="signalhub-search-group" key={group.kind} aria-label={`${group.label} 搜索结果`}>
                  <div className="signalhub-search-group-heading">
                    <h3>
                      <Icon size={16} aria-hidden="true" />
                      {group.label}
                    </h3>
                    <span>{group.results.length}</span>
                  </div>
                  <div className="signalhub-search-result-list">
                    {group.results.map((result) => (
                      <article
                        aria-label={`搜索结果：${result.title}`}
                        className="signalhub-search-result"
                        key={result.sourceRef}
                      >
                        <div>
                          <strong>{result.title}</strong>
                          <p>{result.summary}</p>
                        </div>
                        <div className="signalhub-search-result-meta">
                          {result.channelName && <span>{result.channelName}</span>}
                          <span>{result.sourceRef}</span>
                        </div>
                        <div className="signalhub-search-result-actions" aria-label={`${result.title} 可执行动作`}>
                          <button onClick={() => handleResultAction('insert_document', result)} type="button">
                            插入文档
                          </button>
                          <button onClick={() => handleResultAction('create_list_item', result)} type="button">
                            创建 List item
                          </button>
                          <button onClick={() => handleResultAction('create_opportunity', result)} type="button">
                            创建机会
                          </button>
                          {isContextSearchResult(result) && (
                            <button onClick={() => handleResultAction('open_context', result)} type="button">
                              打开上下文
                            </button>
                          )}
                          {isContextSearchResult(result) && (
                            <button onClick={() => handleResultAction('request_agent_analysis', result)} type="button">
                              请求 Agent 分析
                            </button>
                          )}
                        </div>
                        {actionStatuses
                          .filter((status) => status.sourceRef === result.sourceRef)
                          .map((status) => (
                            <p className="signalhub-search-action-status" aria-live="polite" key={status.action}>
                              {status.message}
                            </p>
                          ))}
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {renderSearchSidePanel()}
      </div>
    </section>
  );
}

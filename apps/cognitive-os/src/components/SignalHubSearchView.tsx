import { useMemo, useState } from 'react';
import { Bot, FileText, ListChecks, MessageSquareText, Paperclip, Search, Workflow } from 'lucide-react';
import {
  buildSignalHubSearchAnswer,
  searchSignalHub,
  type SignalHubSearchAnswer,
  type SignalHubSearchRecord,
  type SignalHubSearchResultKind,
} from '../domain/signalHubSearch';

const resultKindLabels: Record<SignalHubSearchResultKind, string> = {
  approval: '审批',
  agent_output: 'Agent 输出',
  channel: '频道',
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
  'opportunity',
  'workflow_generation',
  'agent_output',
  'approval',
  'channel',
];

const resultKindIconByKind: Record<SignalHubSearchResultKind, typeof MessageSquareText> = {
  approval: FileText,
  agent_output: Bot,
  channel: MessageSquareText,
  document: FileText,
  file: Paperclip,
  list: ListChecks,
  message: MessageSquareText,
  opportunity: Search,
  thread: MessageSquareText,
  workflow_generation: Workflow,
};

type SignalHubSearchResultAction = 'insert_document' | 'create_list_item' | 'create_opportunity';

interface SignalHubSearchActionStatus {
  action: SignalHubSearchResultAction;
  message: string;
  sourceRef: string;
}

interface SignalHubSearchViewProps {
  initialQuery?: string;
  index: SignalHubSearchRecord[];
  onCreateListItemFromResult?: (result: SignalHubSearchRecord) => boolean;
  onCreateOpportunityFromResult?: (result: SignalHubSearchRecord) => boolean;
  onInsertResultToDocument?: (result: SignalHubSearchRecord) => boolean;
}

export function SignalHubSearchView({
  initialQuery = '',
  index,
  onCreateListItemFromResult,
  onCreateOpportunityFromResult,
  onInsertResultToDocument,
}: SignalHubSearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [answer, setAnswer] = useState<SignalHubSearchAnswer | undefined>();
  const [actionStatuses, setActionStatuses] = useState<SignalHubSearchActionStatus[]>([]);
  const results = useMemo(() => searchSignalHub(index, query), [index, query]);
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
    setActionStatuses([]);
  };

  const handleBuildAnswer = () => {
    setAnswer(buildSignalHubSearchAnswer({ query: trimmedQuery, results }));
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
        <button disabled={!trimmedQuery || results.length === 0} onClick={handleBuildAnswer} type="button">
          生成带引用回答
        </button>
      </form>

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
          <div className="signalhub-search-citations" aria-label="引用来源" role="region">
            {answer.citations.map((citation) => (
              <span key={citation.sourceRef}>
                {citation.sourceRef}
              </span>
            ))}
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
    </section>
  );
}

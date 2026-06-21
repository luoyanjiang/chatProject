import { useState, type FormEvent } from 'react';
import { Bot, MessageSquare, X } from 'lucide-react';

import type { ChannelList, ChannelListItem } from '../domain/types';
import { AgentOutputCard } from './AgentOutputCard';
import {
  formatChannelListEditableValue,
  getChannelListFieldPlaceholder,
  getChannelListItemLabel,
  getChannelListPrimaryField,
} from './channelListModel';

export function ChannelListItemDetailPanel({
  item,
  list,
  onAddComment,
  onClose,
  onTitleChange,
  onUpdateItem,
}: {
  item: ChannelListItem;
  list: ChannelList;
  onAddComment: (itemId: string, text: string) => boolean;
  onClose: () => void;
  onTitleChange: (item: ChannelListItem, value: string) => void;
  onUpdateItem: (
    itemId: string,
    patch: Partial<Pick<ChannelListItem, 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] },
  ) => void;
}) {
  const [commentDraft, setCommentDraft] = useState('');
  const [isListAgentOpen, setIsListAgentOpen] = useState(false);
  const [agentFeedbackStatus, setAgentFeedbackStatus] = useState('');
  const itemLabel = getChannelListItemLabel(item);
  const comments = item.comments ?? [];
  const primaryField = getChannelListPrimaryField(list);
  const listAgentId = 'list-agent-item-review';
  const listAgentSourceRefs = Array.from(new Set([`list:${list.id}`, `list-item:${item.id}`, ...item.sourceRefs]));
  const listAgentContext = [
    `List：${list.title}`,
    `项目：${itemLabel}`,
    `状态：${item.status}`,
  ];
  const handleEvaluateListAgentOutput = () => {
    setAgentFeedbackStatus('Agent 反馈已记录');
  };
  const handleRecommendListAgent = () => {
    setAgentFeedbackStatus('Agent 推荐已记录');
  };
  const handleSuggestListAgentImprovement = () => {
    setAgentFeedbackStatus('Agent 改进建议已记录');
  };

  const handleSubmitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onAddComment(item.id, commentDraft)) {
      setCommentDraft('');
    }
  };

  return (
    <aside className="slack-list-config-panel floating slack-list-item-detail-panel" aria-label="List item detail">
      <div className="slack-floating-panel-header">
        <div>
          <span>List item detail</span>
          <strong>{itemLabel}</strong>
        </div>
        <button aria-label="关闭 List item detail" className="icon-button" onClick={onClose} type="button">
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <section className="slack-list-item-detail-section" aria-label="List item fields">
        <label>
          <span>名称</span>
          <input
            aria-label={`详情名称：${itemLabel}`}
            onChange={(event) => onTitleChange(item, event.target.value)}
            value={item.title}
          />
        </label>
        {list.fields.map((field) => {
          const isPrimaryField = field.id === primaryField?.id;
          const value = isPrimaryField ? item.title : formatChannelListEditableValue(item.fieldValues[field.id]);
          const label = `详情${field.label}：${itemLabel}`;

          if (field.type === 'select' || field.type === 'status') {
            return (
              <label key={field.id}>
                <span>{field.label}</span>
                <select
                  aria-label={label}
                  onChange={(event) => onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } })}
                  value={value}
                >
                  <option value="">选择</option>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            );
          }

          return (
            <label key={field.id}>
              <span>{field.label}</span>
              <input
                aria-label={label}
                onChange={(event) => {
                  if (isPrimaryField) {
                    onTitleChange(item, event.target.value);
                    return;
                  }
                  onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                }}
                placeholder={getChannelListFieldPlaceholder(field)}
                type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                value={value}
              />
            </label>
          );
        })}
      </section>

      <section className="slack-list-item-detail-section" aria-label="List item sources">
        <div className="slack-list-item-detail-section-heading">
          <span>来源</span>
          <strong>{item.sourceRefs.length}</strong>
        </div>
        {item.sourceRefs.length > 0 ? (
          <div className="slack-list-item-source-list">
            {item.sourceRefs.map((sourceRef) => (
              <code key={sourceRef}>{sourceRef}</code>
            ))}
          </div>
        ) : (
          <p className="empty-note">暂无来源引用。</p>
        )}
      </section>

      <section className="slack-list-item-detail-section" aria-label="List item Agent">
        <div className="slack-list-item-detail-section-heading">
          <span>Agent</span>
          <button
            className="secondary-action compact-action"
            onClick={() => setIsListAgentOpen((current) => !current)}
            type="button"
          >
            <Bot size={14} aria-hidden="true" />
            Ask Agent
          </button>
        </div>
        {isListAgentOpen ? (
          <AgentOutputCard
            actionSuggestions={[
              {
                description: '把该建议整理为 List 评论或后续负责人动作前仍需人工确认。',
                id: `${item.id}-organize-next-step`,
                label: '整理下一步',
                riskLevel: 'L1',
                status: 'pending_confirmation',
              },
            ]}
            agent={{
              capabilities: ['List item 证据缺口', '负责人下一步', '来源引用整理'],
              dataAccessLevel: 'read_permitted',
              description: '基于当前 List item 和来源引用生成可审阅建议。',
              id: listAgentId,
              maintainerId: 'signalhub-list-agent',
              name: 'List Agent',
              permissionScope: listAgentSourceRefs,
              source: 'internal',
              status: 'active',
              supportedActions: ['organize_next_step'],
              supportedContextTypes: ['channel_list', 'list_item', 'source_refs'],
              supportedOutputTypes: ['list_item_suggestion'],
              version: 'signalhub-local',
            }}
            confirmationState="pending_human_confirmation"
            contextUsed={listAgentContext}
            output={{
              content: `基于${list.title}的${itemLabel}，建议优先补齐证据缺口、负责人和下一步。`,
              id: `list-agent-output-${item.id}`,
              title: `List Agent 建议 · ${itemLabel}`,
            }}
            presentation="compact"
            sourceRefs={listAgentSourceRefs}
            statusMessage={agentFeedbackStatus}
            onConfirmAction={() => setAgentFeedbackStatus('Agent 建议动作已记录')}
            onEvaluate={handleEvaluateListAgentOutput}
            onRecommend={handleRecommendListAgent}
            onSuggestImprovement={handleSuggestListAgentImprovement}
          />
        ) : null}
      </section>

      <section className="slack-list-item-detail-section" aria-label="List item comments">
        <div className="slack-list-item-detail-section-heading">
          <span>评论</span>
          <strong>{comments.length}</strong>
        </div>
        <div className="slack-list-item-comment-list">
          {comments.length > 0 ? (
            comments.map((comment) => (
              <article key={comment.id}>
                <div>
                  <MessageSquare size={13} aria-hidden="true" />
                  <strong>{comment.authorLabel ?? '成员'}</strong>
                  <span>{comment.createdAt.slice(0, 10)}</span>
                </div>
                <p>{comment.text}</p>
              </article>
            ))
          ) : (
            <p className="empty-note">暂无评论。</p>
          )}
        </div>
        <form className="slack-list-item-comment-form" onSubmit={handleSubmitComment}>
          <textarea
            aria-label="List item comment"
            onChange={(event) => setCommentDraft(event.target.value)}
            placeholder="补充讨论、证据缺口或下一步"
            rows={3}
            value={commentDraft}
          />
          <button className="primary-action compact" type="submit">
            Add comment
          </button>
        </form>
      </section>
    </aside>
  );
}

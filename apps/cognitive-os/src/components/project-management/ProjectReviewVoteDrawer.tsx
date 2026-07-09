import { useEffect } from 'react';
import type { ProjectInitiationSnapshot } from '../../domain/projectChannelGovernance';
import {
  projectPriorityReviewDrawerVoteOptionLabels,
  shouldCloseProjectPriorityReviewDrawerOnEscape,
  type ProjectPriorityReviewDrawerComment,
  type ProjectPriorityReviewDrawerScoreDetail,
  type ProjectPriorityReviewDrawerVoteSummary,
} from '../../domain/projectPriorityReviewDrawerModel';

/**
 * 优先级排序表右侧评审投票抽屉（~340px，不离开排序表）：模型得分明细 + AI 解释、
 * 我的投票（与 intake 场景评审线程工作卡同一投票状态路径）、评审评论只读列表 +
 * 快速追问入口、BRD/项目频道直达和「进入完整评审讨论」（跳原有 intake 评审详情）。
 * Esc（焦点不在输入控件/contentEditable 时）关闭，守卫对齐 3.3 shouldClose 模式。
 */
export function ProjectReviewVoteDrawer({
  comments,
  followUpDraft,
  myVoteLabel,
  onCastVote,
  onClose,
  onOpenBrd,
  onOpenFullReviewDiscussion,
  onOpenProjectChannel,
  scoreDetail,
  snapshot,
  voteSummary,
}: {
  comments: ProjectPriorityReviewDrawerComment[];
  followUpDraft: string;
  myVoteLabel?: string;
  onCastVote: (optionLabel: string) => void;
  onClose: () => void;
  onOpenBrd: () => void;
  onOpenFullReviewDiscussion: () => void;
  onOpenProjectChannel: () => void;
  scoreDetail: ProjectPriorityReviewDrawerScoreDetail;
  snapshot: ProjectInitiationSnapshot;
  voteSummary: ProjectPriorityReviewDrawerVoteSummary;
}) {
  const projectTitle = snapshot.projectTitle;

  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      if (!shouldCloseProjectPriorityReviewDrawerOnEscape(event.target)) {
        return;
      }

      onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <aside aria-label={`评审投票抽屉：${projectTitle}`} className="project-priority-review-drawer">
      <div className="project-priority-review-drawer-header">
        <div>
          <strong>{projectTitle}</strong>
          <span>评审</span>
        </div>
        <button aria-label="关闭评审抽屉" onClick={onClose} title="关闭评审抽屉" type="button">
          ✕
        </button>
      </div>
      <small className="project-priority-review-drawer-brd-meta">
        BRD：{snapshot.brdDocumentId} v{snapshot.brdVersion} · Owner {snapshot.ownerId}
      </small>
      <section aria-label={`模型得分明细：${projectTitle}`} className="project-priority-review-drawer-section">
        <h4>模型得分明细</h4>
        <dl>
          <div>
            <dt>综合评估值</dt>
            <dd>{scoreDetail.evaluationBreakdown}</dd>
          </div>
          <div>
            <dt>AI 建议分</dt>
            <dd>{scoreDetail.aiScoreLabel}</dd>
          </div>
          <div>
            <dt>委员会分</dt>
            <dd>{scoreDetail.committeeScoreLabel}</dd>
          </div>
          <div>
            <dt>分差</dt>
            <dd>{scoreDetail.differenceLabel}</dd>
          </div>
        </dl>
        <p className="project-priority-review-drawer-ai-explanation">{scoreDetail.aiExplanation}</p>
      </section>
      <section aria-label={`我的投票：${projectTitle}`} className="project-priority-review-drawer-section">
        <h4>我的投票</h4>
        <div className="project-priority-review-drawer-vote-options">
          {projectPriorityReviewDrawerVoteOptionLabels.map((optionLabel) => (
            <button
              aria-label={`抽屉投票：${optionLabel}`}
              aria-pressed={myVoteLabel === optionLabel}
              className={myVoteLabel === optionLabel ? 'selected' : undefined}
              key={optionLabel}
              onClick={() => onCastVote(optionLabel)}
              type="button"
            >
              {optionLabel}
            </button>
          ))}
        </div>
        <p aria-label="抽屉投票摘要" className="project-priority-review-drawer-vote-summary" role="status">
          <strong>{voteSummary.progressLabel}</strong>
          <span>{voteSummary.verdictPreviewLabel}</span>
        </p>
        {myVoteLabel ? <small>我的投票：{myVoteLabel}</small> : null}
      </section>
      <section aria-label={`评审评论：${projectTitle}`} className="project-priority-review-drawer-section">
        <h4>评审评论</h4>
        {comments.length === 0 ? (
          <p className="project-priority-review-drawer-empty">评审讨论尚未发起，可从下方进入完整评审讨论创建评审线程。</p>
        ) : (
          <ul className="project-priority-review-drawer-comments">
            {comments.map((comment) => (
              <li key={comment.id}>
                <div>
                  <strong>{comment.authorName}</strong>
                  <span>{comment.timestampLabel}</span>
                </div>
                <p>{comment.content}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="project-priority-review-drawer-follow-up">
          <span>快速追问</span>
          <p>{followUpDraft}</p>
          <button
            aria-label={`去讨论区追问：${projectTitle}`}
            className="secondary-action compact"
            onClick={onOpenFullReviewDiscussion}
            type="button"
          >
            去讨论区追问
          </button>
        </div>
      </section>
      <div className="project-priority-review-drawer-actions">
        <button aria-label={`从评审抽屉打开 BRD：${projectTitle}`} onClick={onOpenBrd} type="button">
          BRD 文档
        </button>
        <button aria-label={`从评审抽屉打开项目频道：${projectTitle}`} onClick={onOpenProjectChannel} type="button">
          项目频道
        </button>
        <button aria-label={`进入完整评审讨论：${projectTitle}`} onClick={onOpenFullReviewDiscussion} type="button">
          进入完整评审讨论
        </button>
      </div>
    </aside>
  );
}

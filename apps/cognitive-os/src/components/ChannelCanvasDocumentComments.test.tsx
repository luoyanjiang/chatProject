/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelCanvasDocumentComments } from './ChannelCanvasDocumentComments';
import type { ChannelCanvasComment } from './channelCanvasDiscussionModel';

const comments: ChannelCanvasComment[] = [
  {
    createdAt: '2026-06-19T09:00:00.000Z',
    id: 'comment-open',
    replies: [],
    status: 'open',
    scope: 'document',
    text: '这里需要补一个客户证据',
  },
  {
    anchorText: 'ROI 假设',
    createdAt: '2026-06-19T10:00:00.000Z',
    id: 'comment-resolved',
    replies: [
      {
        authorLabel: '你',
        createdAt: '2026-06-19T10:15:00.000Z',
        id: 'reply-1',
        text: '已经补到证据块',
      },
    ],
    resolvedAt: '2026-06-19T10:20:00.000Z',
    status: 'resolved',
    scope: 'annotation',
    text: '这条 ROI 批注已处理',
  },
];

const blockAnchoredComment: ChannelCanvasComment = {
  anchorText: '验证假设',
  blockId: 'block-validation',
  createdAt: '2026-06-19T11:00:00.000Z',
  id: 'comment-block',
  replies: [],
  status: 'open',
  scope: 'annotation',
  text: '块评论：验证假设',
};

describe('ChannelCanvasDocumentComments', () => {
  afterEach(() => {
    cleanup();
  });

  it('filters comment threads and exposes reply resolve reopen actions', async () => {
    const handleChangeDraft = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={comments}
        draft=""
        onChangeDraft={handleChangeDraft}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    expect(within(commentsPanel).getByRole('tab', { name: '全部 2' })).toBeTruthy();
    expect(within(commentsPanel).getByRole('tab', { name: '未解决 1' })).toBeTruthy();
    expect(within(commentsPanel).getByRole('tab', { name: '已解决 1' })).toBeTruthy();
    expect(within(commentsPanel).getByRole('tab', { name: '未解决 1' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).getByText('这里需要补一个客户证据')).toBeTruthy();
    expect(within(commentsPanel).queryByText('这条 ROI 批注已处理')).toBeNull();

    await userEvent.click(within(commentsPanel).getByRole('tab', { name: '全部 2' }));
    expect(within(commentsPanel).getByText('这条 ROI 批注已处理')).toBeTruthy();

    await userEvent.click(within(commentsPanel).getByRole('tab', { name: '未解决 1' }));
    expect(within(commentsPanel).getByText('这里需要补一个客户证据')).toBeTruthy();
    expect(within(commentsPanel).queryByText('这条 ROI 批注已处理')).toBeNull();
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '回复' }));
    await userEvent.type(within(commentsPanel).getByLabelText('回复评论：这里需要补一个客户证据'), '我来补');
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '发送回复' }));
    expect(handleReply).toHaveBeenCalledWith('comment-open', '我来补');
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '解决' }));
    expect(handleResolve).toHaveBeenCalledWith('comment-open');

    await userEvent.click(within(commentsPanel).getByRole('tab', { name: '已解决 1' }));
    expect(within(commentsPanel).getByText('这条 ROI 批注已处理')).toBeTruthy();
    expect(within(commentsPanel).getByText('已经补到证据块')).toBeTruthy();
    expect(within(commentsPanel).queryByLabelText('回复评论：这条 ROI 批注已处理')).toBeNull();
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '重新打开' }));
    expect(handleReopen).toHaveBeenCalledWith('comment-resolved');
  });

  it('offers a compact path to resolved comments when the open queue is empty', async () => {
    const handleChangeDraft = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={[comments[1]]}
        draft=""
        onChangeDraft={handleChangeDraft}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    expect(within(commentsPanel).getByRole('tab', { name: '未解决 0' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).queryByText('这条 ROI 批注已处理')).toBeNull();
    expect(within(commentsPanel).getByText('未解决里暂无评论。')).toBeTruthy();

    await userEvent.click(within(commentsPanel).getByRole('button', { name: '查看已解决评论' }));

    expect(within(commentsPanel).getByRole('tab', { name: '已解决 1' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).getByText('这条 ROI 批注已处理')).toBeTruthy();
  });

  it('returns reopened comments to the open queue', async () => {
    function ReopenableResolvedCommentHarness() {
      const [commentList, setCommentList] = useState<ChannelCanvasComment[]>([comments[1]]);

      return (
        <ChannelCanvasDocumentComments
          activeCanvasTitle="Idea 验证文档"
          comments={commentList}
          draft=""
          onChangeDraft={vi.fn()}
          onReopen={(commentId) => {
            setCommentList((current) =>
              current.map((comment) =>
                comment.id === commentId ? { ...comment, resolvedAt: undefined, status: 'open' } : comment,
              ),
            );
            return true;
          }}
          onReply={vi.fn(() => true)}
          onResolve={vi.fn(() => true)}
          onSubmit={vi.fn()}
        />
      );
    }

    render(<ReopenableResolvedCommentHarness />);

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '查看已解决评论' }));
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '重新打开' }));

    expect(within(commentsPanel).getByRole('tab', { name: '未解决 1' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).getByRole('tab', { name: '已解决 0' })).toBeTruthy();
    expect(within(commentsPanel).getByText('这条 ROI 批注已处理')).toBeTruthy();
    expect(within(commentsPanel).queryByLabelText('回复评论：这条 ROI 批注已处理')).toBeNull();
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '回复' }));
    expect(within(commentsPanel).getByLabelText('回复评论：这条 ROI 批注已处理')).toBeTruthy();
  });

  it('offers a compact path back to open comments when the resolved queue is empty', async () => {
    const handleChangeDraft = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={[comments[0]]}
        draft=""
        onChangeDraft={handleChangeDraft}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    await userEvent.click(within(commentsPanel).getByRole('tab', { name: '已解决 0' }));
    expect(within(commentsPanel).queryByText('这里需要补一个客户证据')).toBeNull();
    expect(within(commentsPanel).getByText('已解决里暂无评论。')).toBeTruthy();

    await userEvent.click(within(commentsPanel).getByRole('button', { name: '查看未解决评论' }));

    expect(within(commentsPanel).getByRole('tab', { name: '未解决 1' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).getByText('这里需要补一个客户证据')).toBeTruthy();
  });

  it('clears an unsent comment reply when resolving succeeds', async () => {
    const handleChangeDraft = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={[comments[0]]}
        draft=""
        onChangeDraft={handleChangeDraft}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '回复' }));
    const replyInput = within(commentsPanel).getByLabelText('回复评论：这里需要补一个客户证据') as HTMLInputElement;
    await userEvent.type(replyInput, '先不用回复，直接解决');
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '解决' }));

    expect(handleResolve).toHaveBeenCalledWith('comment-open');
    expect(within(commentsPanel).queryByLabelText('回复评论：这里需要补一个客户证据')).toBeNull();
  });

  it('keeps reply composers collapsed until a comment is selected', async () => {
    const handleChangeDraft = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={[comments[0]]}
        draft=""
        onChangeDraft={handleChangeDraft}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    expect(within(commentsPanel).queryByLabelText('回复评论：这里需要补一个客户证据')).toBeNull();

    await userEvent.click(within(commentsPanel).getByRole('button', { name: '回复' }));
    const replyInput = within(commentsPanel).getByLabelText('回复评论：这里需要补一个客户证据');
    await userEvent.type(replyInput, '我来补');
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '发送回复' }));

    expect(handleReply).toHaveBeenCalledWith('comment-open', '我来补');
    expect(within(commentsPanel).queryByLabelText('回复评论：这里需要补一个客户证据')).toBeNull();
  });

  it('offers source location only for comments anchored to a document block', async () => {
    const handleChangeDraft = vi.fn();
    const handleFocusBlock = vi.fn();
    const handleReopen = vi.fn(() => true);
    const handleReply = vi.fn(() => true);
    const handleResolve = vi.fn(() => true);
    const handleSubmit = vi.fn();

    render(
      <ChannelCanvasDocumentComments
        activeCanvasTitle="Idea 验证文档"
        comments={[blockAnchoredComment, comments[0]]}
        draft=""
        onChangeDraft={handleChangeDraft}
        onFocusBlock={handleFocusBlock}
        onReopen={handleReopen}
        onReply={handleReply}
        onResolve={handleResolve}
        onSubmit={handleSubmit}
      />,
    );

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    const anchoredCommentArticle = within(commentsPanel).getByText('块评论：验证假设').closest('article') as HTMLElement;
    const plainCommentArticle = within(commentsPanel).getByText('这里需要补一个客户证据').closest('article') as HTMLElement;

    expect(within(anchoredCommentArticle).getByText('引用：验证假设')).toBeTruthy();
    await userEvent.click(within(anchoredCommentArticle).getByRole('button', { name: '定位' }));

    expect(handleFocusBlock).toHaveBeenCalledWith('block-validation');
    expect(within(plainCommentArticle).queryByRole('button', { name: '定位' })).toBeNull();
  });

  it('returns to the open queue after submitting a new document comment', async () => {
    function SubmitFromResolvedQueueHarness() {
      const [commentList, setCommentList] = useState<ChannelCanvasComment[]>([comments[1]]);
      const [draft, setDraft] = useState('补一条新的未解决评论');

      return (
        <ChannelCanvasDocumentComments
          activeCanvasTitle="Idea 验证文档"
          comments={commentList}
          draft={draft}
          onChangeDraft={setDraft}
          onReopen={vi.fn(() => true)}
          onReply={vi.fn(() => true)}
          onResolve={vi.fn(() => true)}
          onSubmit={() => {
            setCommentList((current) => [
              ...current,
              {
                createdAt: '2026-06-19T11:00:00.000Z',
                id: 'comment-new',
                replies: [],
                scope: 'document',
                status: 'open',
                text: draft,
              },
            ]);
            setDraft('');
            return true;
          }}
        />
      );
    }

    render(<SubmitFromResolvedQueueHarness />);

    const commentsPanel = screen.getByRole('region', { name: 'Idea 验证文档 文档评论' });
    await userEvent.click(within(commentsPanel).getByRole('button', { name: '查看已解决评论' }));
    expect(within(commentsPanel).getByRole('tab', { name: '已解决 1' }).getAttribute('aria-selected')).toBe('true');

    await userEvent.click(within(commentsPanel).getByRole('button', { name: '发表评论' }));

    expect(within(commentsPanel).getByRole('tab', { name: '未解决 1' }).getAttribute('aria-selected')).toBe('true');
    expect(within(commentsPanel).getByText('补一条新的未解决评论')).toBeTruthy();
  });
});

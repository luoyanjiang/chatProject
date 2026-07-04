// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChannelCanvasActionPacketCard } from './ChannelCanvasActionPacketCard';
import {
  createChannelCanvasDocumentDiscussionActionProposals,
  type ChannelCanvasDocumentDiscussionMessage,
} from './channelCanvasDiscussionModel';

const createAgentMessage = (
  patch: Partial<ChannelCanvasDocumentDiscussionMessage> = {},
): ChannelCanvasDocumentDiscussionMessage => ({
  actionProposals: createChannelCanvasDocumentDiscussionActionProposals('架构师 Agent'),
  authorAgentRef: 'agent:document-agent-architect',
  authorLabel: '架构师 Agent',
  authorType: 'agent',
  id: 'message-1',
  text: '我会重点处理系统边界、依赖、集成风险。',
  ...patch,
});

describe('ChannelCanvasActionPacketCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the pending packet with chinese action names, default-checked items and the permission disclosure', () => {
    render(<ChannelCanvasActionPacketCard message={createAgentMessage()} onConfirm={vi.fn()} onReject={vi.fn()} />);

    const card = screen.getByRole('region', { name: '行动包草案：架构师 Agent' });
    expect(within(card).getByText('架构师 Agent')).toBeTruthy();
    expect(within(card).getByText('行动包草案')).toBeTruthy();
    expect(within(card).getByText('需人工确认')).toBeTruthy();

    const items = within(card).getByRole('list', { name: '行动包动作清单：架构师 Agent' });
    expect(within(items).getByText('新建 List 条目')).toBeTruthy();
    expect(within(items).getByText('提议机会')).toBeTruthy();
    expect(within(items).getByText('查询 OntoCore')).toBeTruthy();
    expect(within(items).getByText('交接 DeliveryHub')).toBeTruthy();
    expect(within(items).getByText(/把 架构师 Agent 的建议转成当前频道 List 里的后续动作/)).toBeTruthy();
    expect(within(items).getByText('只读 · 无需确认')).toBeTruthy();

    const checkboxes = within(items).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(4);
    for (const checkbox of checkboxes) {
      expect((checkbox as HTMLInputElement).checked).toBe(true);
    }

    expect(within(card).getByText('权限披露：Agent 仅有草案权 · 写入需你确认 · 全程审计')).toBeTruthy();
    expect(within(card).getByRole('button', { name: '确认执行 3 项' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: '拒绝' })).toBeTruthy();
  });

  it('recounts confirmable items per checkbox and confirms with the selected action ids', async () => {
    const onConfirm = vi.fn();
    render(<ChannelCanvasActionPacketCard message={createAgentMessage()} onConfirm={onConfirm} onReject={vi.fn()} />);

    const card = screen.getByRole('region', { name: '行动包草案：架构师 Agent' });
    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：交接 DeliveryHub' }));
    expect(within(card).getByRole('button', { name: '确认执行 2 项' })).toBeTruthy();

    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：新建 List 条目' }));
    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：提议机会' }));
    expect(within(card).getByRole('button', { name: '执行只读查询' })).toBeTruthy();

    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：查询 OntoCore' }));
    expect((within(card).getByRole('button', { name: '确认执行 0 项' }) as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：新建 List 条目' }));
    await userEvent.click(within(card).getByRole('checkbox', { name: '选择动作：查询 OntoCore' }));
    await userEvent.click(within(card).getByRole('button', { name: '确认执行 1 项' }));
    expect(onConfirm).toHaveBeenCalledWith('message-1', ['action-create-list-item', 'action-query-ontocore']);
  });

  it('rejects the packet without executing anything', async () => {
    const onConfirm = vi.fn();
    const onReject = vi.fn();
    render(<ChannelCanvasActionPacketCard message={createAgentMessage()} onConfirm={onConfirm} onReject={onReject} />);

    await userEvent.click(screen.getByRole('button', { name: '拒绝' }));
    expect(onReject).toHaveBeenCalledWith('message-1');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows receipts with ids after execution and locks the decided packet', () => {
    render(
      <ChannelCanvasActionPacketCard
        message={createAgentMessage({
          actionPacket: {
            decidedAt: '2026-07-04T09:00:00.000Z',
            receipts: [
              {
                actionId: 'action-create-list-item',
                executedAt: '2026-07-04T09:00:00.000Z',
                receiptId: 'item-42',
                summary: '已创建 List 条目：架构师 Agent 后续动作',
              },
            ],
            status: 'partially_executed',
          },
        })}
        onConfirm={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    const card = screen.getByRole('region', { name: '行动包草案：架构师 Agent' });
    expect(within(card).getByText('部分执行')).toBeTruthy();
    expect(within(card).queryAllByRole('checkbox')).toHaveLength(0);
    expect(within(card).queryByRole('button', { name: /确认执行/ })).toBeNull();
    expect(within(card).queryByRole('button', { name: '拒绝' })).toBeNull();

    const receipts = within(card).getByRole('group', { name: '执行回执：架构师 Agent' });
    expect(within(receipts).getByText('已创建 List 条目：架构师 Agent 后续动作')).toBeTruthy();
    expect(within(receipts).getByText('回执 item-42')).toBeTruthy();
    expect(within(card).getAllByText('未执行').length).toBe(3);
  });

  it('marks every item as rejected without receipts when the packet was rejected', () => {
    render(
      <ChannelCanvasActionPacketCard
        message={createAgentMessage({
          actionPacket: { decidedAt: '2026-07-04T09:00:00.000Z', receipts: [], status: 'rejected' },
        })}
        onConfirm={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    const card = screen.getByRole('region', { name: '行动包草案：架构师 Agent' });
    expect(within(card).getByText('已拒绝')).toBeTruthy();
    expect(within(card).queryByRole('group', { name: '执行回执：架构师 Agent' })).toBeNull();
    expect(within(card).getAllByText('未执行').length).toBe(4);
    expect(within(card).queryByRole('button', { name: '拒绝' })).toBeNull();
  });

  it('renders nothing for messages without action proposals', () => {
    const { container } = render(
      <ChannelCanvasActionPacketCard
        message={createAgentMessage({ actionProposals: undefined })}
        onConfirm={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(container.firstChild).toBeNull();
  });
});

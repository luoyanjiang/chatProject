/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ProjectAiHintDigestEntry } from './ProjectAiHintDigest';
import { ProjectAiHintDigestDock } from './ProjectAiHintDigestDock';
import { resetProjectAiHintsForTest, setProjectAiHints } from './projectAiHintsStore';

afterEach(() => {
  cleanup();
  resetProjectAiHintsForTest();
});

const entries: ProjectAiHintDigestEntry[] = [
  {
    id: 'overview-c1',
    projectTitle: '自营收车',
    environmentLabel: '项目总览',
    priority: 'high',
    hint: {
      roleId: 'agent-role-devils-advocate',
      taskLabel: '跟进风险评审',
      title: '风险 5 星 · 🔒 …',
      scenarioKey: 'handoff',
    },
  },
];

describe('ProjectAiHintDigestDock（跨频道常驻入口）', () => {
  it('store 为空时不渲染（尚未进入项目管理 / 无建议时隐藏）', () => {
    const { container } = render(<ProjectAiHintDigestDock onOpenEntry={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('store 有建议时渲染常驻入口，展开可见列表', async () => {
    setProjectAiHints(entries);
    const user = userEvent.setup();
    render(<ProjectAiHintDigestDock onOpenEntry={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: /全部 AI 建议/ });
    expect(toggle).toBeTruthy();
    await user.click(toggle);
    expect(screen.getByText('自营收车')).toBeTruthy();
  });

  it('点击某条建议回调 onOpenEntry 并收起', async () => {
    setProjectAiHints(entries);
    const user = userEvent.setup();
    const onOpenEntry = vi.fn();
    render(<ProjectAiHintDigestDock onOpenEntry={onOpenEntry} />);
    await user.click(screen.getByRole('button', { name: /全部 AI 建议/ }));
    await user.click(screen.getByRole('button', { name: /自营收车/ }));
    expect(onOpenEntry).toHaveBeenCalledTimes(1);
    expect(onOpenEntry.mock.calls[0][0].id).toBe('overview-c1');
    // 收起后列表不再渲染。
    expect(screen.queryByText('自营收车')).toBeNull();
  });

  it('展开后按 Esc 收起（浮层标准手势）', async () => {
    setProjectAiHints(entries);
    const user = userEvent.setup();
    render(<ProjectAiHintDigestDock onOpenEntry={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /全部 AI 建议/ }));
    expect(screen.getByText('自营收车')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('自营收车')).toBeNull();
  });

  it('展开后点面板外任意处收起', async () => {
    setProjectAiHints(entries);
    const user = userEvent.setup();
    render(
      <>
        <button type="button">面板外的东西</button>
        <ProjectAiHintDigestDock onOpenEntry={vi.fn()} />
      </>,
    );
    await user.click(screen.getByRole('button', { name: /全部 AI 建议/ }));
    expect(screen.getByText('自营收车')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '面板外的东西' }));
    expect(screen.queryByText('自营收车')).toBeNull();
  });
});

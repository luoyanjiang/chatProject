/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProjectAiHintCell, type ProjectAiHintView } from './ProjectAiHintCell';

afterEach(cleanup);

const riskHint: ProjectAiHintView = {
  roleId: 'agent-role-devils-advocate',
  taskLabel: '跟进风险评审',
  title: '风险 5 星 · 高压力 · 🔒 PMO 确认风险动作后再写入项目频道或外部系统。',
  scenarioKey: 'handoff',
};

describe('ProjectAiHintCell（条件式「AI 建议」列单元格）', () => {
  it('无问题的项目传 undefined 时留白，不冒头 AI 建议', () => {
    const { container } = render(<ProjectAiHintCell />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('.project-ai-hint-none')?.textContent).toBe('—');
  });

  it('有问题时显示负责角色单字 + 建议类型 + 确定性说明', () => {
    render(<ProjectAiHintCell hint={riskHint} />);
    const button = screen.getByRole('button');
    // 反方审查员（单字「反」）负责跟进风险评审。
    expect(button.textContent).toContain('跟进风险评审');
    expect(button.textContent).toContain('反');
    expect(button.getAttribute('title')).toContain('风险 5 星');
    expect(button.getAttribute('title')).toContain('PMO 确认风险动作');
  });

  it('角色识别色 class 跟随角色 id', () => {
    const { container } = render(<ProjectAiHintCell hint={riskHint} />);
    expect(container.querySelector('.project-ai-hint-av.psab-role-devils-advocate')).toBeTruthy();
  });

  it('点击回调带出该 hint，供上层跳到负责环节', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<ProjectAiHintCell hint={riskHint} onOpen={onOpen} />);
    await user.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(riskHint);
  });
});

/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  ProjectManagementAutomationPreview,
  ProjectManagementAutomationRule,
} from '../../domain/projectManagementAutomation';
import { ProjectAutomationCenter } from './ProjectAutomationCenter';

const rules: ProjectManagementAutomationRule[] = [
  {
    actionTarget: 'project_management_committee',
    enabled: true,
    id: 'rule-high-risk-review',
    name: '高风险进入委员会协调',
    triggerKind: 'risk_coordination',
  },
];

const preview: ProjectManagementAutomationPreview = {
  rows: [
    {
      packetId: 'project-action-project-owned-cars-risk_coordination',
      projectTitle: '自营收车',
      ruleId: 'rule-high-risk-review',
      ruleName: '高风险进入委员会协调',
      status: 'requires_human_confirmation',
      target: 'project_management_committee',
    },
  ],
  summary: {
    enabledRules: 1,
    matchedPackets: 1,
    requiresApproval: 1,
  },
};

describe('ProjectAutomationCenter', () => {
  it('shows enabled rules and dry-run action packets without executing approval-required writes', () => {
    render(<ProjectAutomationCenter preview={preview} rules={rules} />);

    const center = screen.getByRole('region', { name: '项目自动化中心' });
    expect(within(center).getByRole('heading', { name: '项目自动化' })).toBeTruthy();
    const rulesRegion = within(center).getByRole('region', { name: '自动化规则' });
    expect(rulesRegion).toBeTruthy();
    expect(within(center).getByRole('region', { name: '自动化试运行' })).toBeTruthy();
    expect(within(rulesRegion).getByText('高风险进入委员会协调')).toBeTruthy();
    expect(within(center).getByText('等待人工确认')).toBeTruthy();
    expect(within(center).queryByRole('button', { name: '直接执行：自营收车' })).toBeNull();
  });
});

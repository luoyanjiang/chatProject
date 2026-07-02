/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProjectManagementExternalMappingValidation } from '../../domain/projectManagementExternalMapping';
import { ProjectExternalMappingPanel } from './ProjectExternalMappingPanel';

const blockedValidation: ProjectManagementExternalMappingValidation = {
  missingFields: ['projectKey', 'issueType'],
  repairGuidance: ['补充 Jira 项目 Key，避免动作包进入错误项目。', '配置 Jira issueType 映射，区分 Epic、需求和子任务。'],
  status: 'blocked',
};

describe('ProjectExternalMappingPanel', () => {
  it('shows mapping health, repair guidance, and a redacted dry-run summary', () => {
    render(
      <ProjectExternalMappingPanel
        dryRunSummary={{
          documentCount: 2,
          itemCount: 7,
          projectName: '自营收车',
          sourceRefs: ['canvas:brd-owned-cars', 'secret://jira/api-token', 'list:project-owned-cars'],
        }}
        targetSystem="jira"
        validation={blockedValidation}
      />,
    );

    const panel = screen.getByRole('region', { name: '执行系统映射' });
    expect(within(panel).getByRole('heading', { name: '执行系统映射' })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: '映射健康' })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: '映射修复建议' })).toBeTruthy();
    expect(within(panel).getByRole('region', { name: '映射试运行摘要' })).toBeTruthy();
    expect(within(panel).getByText('需要修复')).toBeTruthy();
    expect(within(panel).getByText(/canvas:brd-owned-cars/)).toBeTruthy();
    expect(within(panel).queryByText('secret://jira/api-token')).toBeNull();
  });
});

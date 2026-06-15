/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnterpriseRoleBinding } from './domain/enterpriseAccess';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AuditEvent } from './domain/types';

describe('App settings connector configuration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-settings-connectors');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('shows a Jira validation action that uses secret refs instead of plaintext credentials', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const jiraCard = (await screen.findByText('Jira')).closest('article');
    expect(jiraCard).toBeTruthy();
    expect(within(jiraCard!).getByText(/secret:\/\/jira\/api-token/)).toBeTruthy();
    await userEvent.click(within(jiraCard!).getByRole('button', { name: '测试连接' }));
    expect(within(jiraCard!).getAllByText(/secret:\/\/jira\/project-key/).length).toBeGreaterThan(0);
    expect(within(jiraCard!).getByText('切换到后端模式连接 secret resolver 后重新校验 Jira。')).toBeTruthy();
  });

  it('lets admins edit Jira issue type and field mapping from settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const jiraCard = (await screen.findByText('Jira')).closest('article');
    expect(jiraCard).toBeTruthy();

    await userEvent.clear(within(jiraCard!).getByLabelText('Jira Epic Name 字段'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira Epic Name 字段'), 'customfield_10011');
    await userEvent.clear(within(jiraCard!).getByLabelText('Jira Epic Link 字段'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira Epic Link 字段'), 'customfield_10014');
    await userEvent.clear(within(jiraCard!).getByLabelText('Jira Work Item 类型'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira Work Item 类型'), 'Story');
    await userEvent.click(within(jiraCard!).getByRole('button', { name: '保存 Jira 映射' }));

    expect(within(jiraCard!).getByText(/Epic Name customfield_10011/)).toBeTruthy();
    expect(within(jiraCard!).getByText(/Epic Link customfield_10014/)).toBeTruthy();
    expect(within(jiraCard!).getByText(/Issue Types Epic \/ Story \/ Sub-task/)).toBeTruthy();
  });

  it('lets admins edit Jira deployment, auth mode, and secret refs from settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const jiraCard = (await screen.findByText('Jira')).closest('article');
    expect(jiraCard).toBeTruthy();

    await userEvent.selectOptions(within(jiraCard!).getByLabelText('Jira 部署类型'), 'data_center');
    await userEvent.selectOptions(within(jiraCard!).getByLabelText('Jira 认证方式'), 'pat');
    await userEvent.clear(within(jiraCard!).getByLabelText('Jira Base URL Secret'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira Base URL Secret'), 'secret://jira-dc/base-url');
    await userEvent.clear(within(jiraCard!).getByLabelText('Jira Project Key Secret'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira Project Key Secret'), 'secret://jira-dc/project-key');
    await userEvent.clear(within(jiraCard!).getByLabelText('Jira PAT Secret'));
    await userEvent.type(within(jiraCard!).getByLabelText('Jira PAT Secret'), 'secret://jira-dc/pat');
    await userEvent.click(within(jiraCard!).getByRole('button', { name: '保存 Jira 连接' }));

    expect(within(jiraCard!).getByText(/data_center · pat/)).toBeTruthy();
    expect(within(jiraCard!).getByText(/secret:\/\/jira-dc\/base-url/)).toBeTruthy();
    expect(within(jiraCard!).getByText(/secret:\/\/jira-dc\/project-key/)).toBeTruthy();
    expect(within(jiraCard!).getByText(/secret:\/\/jira-dc\/pat/)).toBeTruthy();
  });

  it('shows the enterprise permission matrix in settings for admins', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const matrixPanel = (await screen.findByText('企业权限矩阵')).closest('div.panel') as HTMLElement | null;
    expect(matrixPanel).toBeTruthy();
    expect(within(matrixPanel!).getByText(/11 个角色/)).toBeTruthy();
    expect(within(matrixPanel!).getByText('tenant_owner')).toBeTruthy();
    expect(within(matrixPanel!).getByText('workspace_admin')).toBeTruthy();
    expect(within(matrixPanel!).getByText('integration_admin')).toBeTruthy();
    expect(within(matrixPanel!).getAllByText('rbac.manage').length).toBeGreaterThan(0);
    expect(within(matrixPanel!).getAllByText('connector.sync_callback').length).toBeGreaterThan(0);
    expect(within(matrixPanel!).getAllByText('audit.export').length).toBeGreaterThan(0);
  });

  it('exports local audit events from settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const exportPanel = (await screen.findByText('审计导出')).closest('div.panel') as HTMLElement | null;
    expect(exportPanel).toBeTruthy();
    expect(within(exportPanel!).getByText(/localStorage mock/)).toBeTruthy();
    await userEvent.click(within(exportPanel!).getByRole('button', { name: '导出审计 JSON' }));
    expect(within(exportPanel!).getByText(new RegExp(`最近导出 ${snapshot.auditEvents.length} 条审计事件`))).toBeTruthy();
  });

  it('surfaces external member and cross-channel evidence approval audit rows in settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-external-member-invited',
        action: 'channel.member_invited',
        actor: '销售负责人',
        targetId: 'member-acme-legal',
        targetType: 'ChannelMember',
        summary: '邀请 ACME 法务加入 B2C 机会频道，外部组织 ref external-org:acme。',
        createdAt: '2026-05-25T13:20:00.000Z',
      },
      {
        id: 'audit-cross-channel-evidence-approved',
        action: 'governance.approval_approved',
        actor: '增长频道管理员',
        targetId: 'approval-cross-channel-roi',
        targetType: 'audit',
        summary: '跨频道证据复用已由来源频道和目标频道管理员确认。',
        createdAt: '2026-05-25T13:00:00.000Z',
      },
      ...snapshot.auditEvents,
    ];
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const exportPanel = (await screen.findByText('审计导出')).closest('div.panel') as HTMLElement | null;
    expect(exportPanel).toBeTruthy();
    const governanceAuditRegion = within(exportPanel!).getByRole('region', { name: '外部与跨频道审计' });
    expect(within(governanceAuditRegion).getByText('外部成员变更 1')).toBeTruthy();
    expect(within(governanceAuditRegion).getByText('跨频道证据审批 1')).toBeTruthy();
    expect(within(governanceAuditRegion).getAllByText('channel.member_invited').length).toBeGreaterThan(0);
    expect(within(governanceAuditRegion).getAllByText('governance.approval_approved').length).toBeGreaterThan(0);
    expect(within(governanceAuditRegion).getByText(/ACME 法务/)).toBeTruthy();
    expect(within(governanceAuditRegion).getAllByText(/来源频道和目标频道管理员确认/).length).toBeGreaterThan(0);
  });

  it('manages RBAC role bindings from settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const roleBinding: EnterpriseRoleBinding = {
      id: 'rb-existing-auditor',
      principalId: 'user-auditor',
      principalType: 'user',
      role: 'auditor',
      scope: {
        id: 'ws-settings-connectors',
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-settings-connectors',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        roleBindings: [roleBinding],
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const rbacPanel = (await screen.findByText('RBAC 角色绑定')).closest('div.panel') as HTMLElement | null;
    expect(rbacPanel).toBeTruthy();
    expect(within(rbacPanel!).getByText('user-auditor')).toBeTruthy();
    expect(within(rbacPanel!).getByText('auditor')).toBeTruthy();
    await userEvent.click(within(rbacPanel!).getByRole('button', { name: '新增服务账号绑定' }));
    expect(within(rbacPanel!).getByText('svc-external-scanner')).toBeTruthy();
    expect(within(rbacPanel!).getByText('external_service')).toBeTruthy();
    expect(within(rbacPanel!).getByText('scanner.result_ingest')).toBeTruthy();
  });

  it('creates disables and deletes scoped RBAC role bindings from settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        roleBindings: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const rbacPanel = (await screen.findByText('RBAC 角色绑定')).closest('div.panel') as HTMLElement | null;
    expect(rbacPanel).toBeTruthy();
    await userEvent.type(within(rbacPanel!).getByLabelText('主体 ID'), 'svc-jira-sync');
    await userEvent.selectOptions(within(rbacPanel!).getByLabelText('主体类型'), 'service_account');
    await userEvent.selectOptions(within(rbacPanel!).getByLabelText('角色'), 'integration_admin');
    await userEvent.selectOptions(within(rbacPanel!).getByLabelText('Scope 类型'), 'connector');
    await userEvent.clear(within(rbacPanel!).getByLabelText('Scope ID'));
    await userEvent.type(within(rbacPanel!).getByLabelText('Scope ID'), 'jira');
    await userEvent.click(within(rbacPanel!).getByRole('button', { name: '创建角色绑定' }));

    expect(within(rbacPanel!).getByText('svc-jira-sync')).toBeTruthy();
    expect(within(rbacPanel!).getByText('integration_admin')).toBeTruthy();
    expect(within(rbacPanel!).getByText('service_account · connector:jira')).toBeTruthy();

    await userEvent.click(within(rbacPanel!).getByRole('button', { name: '禁用 svc-jira-sync 角色绑定' }));
    expect(within(rbacPanel!).getByText('disabled')).toBeTruthy();

    await userEvent.click(within(rbacPanel!).getByRole('button', { name: '删除 svc-jira-sync 角色绑定' }));
    expect(within(rbacPanel!).queryByText('svc-jira-sync')).toBeNull();
  });

  it('filters audit export by actor action and target type', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-jira-callback',
        action: 'project_management.status_callback_received',
        actor: 'Jira Polling Worker',
        targetId: 'handoff-roi',
        targetType: 'ProjectHandoffPayload',
        summary: 'Jira 回写项目状态。',
        createdAt: '2026-05-25T13:00:00.000Z',
      },
      {
        id: 'audit-scanner-blocked',
        action: 'external_source.policy_blocked',
        actor: '合规管理员',
        targetId: 'source-blocked',
        targetType: 'ExternalInformationSource',
        summary: '保持信息源阻断。',
        createdAt: '2026-05-25T12:00:00.000Z',
      },
      {
        id: 'audit-jira-old-callback',
        action: 'project_management.status_callback_received',
        actor: 'Jira Polling Worker',
        targetId: 'handoff-old',
        targetType: 'ProjectHandoffPayload',
        summary: '较早的 Jira 回写项目状态。',
        createdAt: '2026-05-25T10:00:00.000Z',
      },
    ];
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const exportPanel = (await screen.findByText('审计导出')).closest('div.panel') as HTMLElement | null;
    expect(exportPanel).toBeTruthy();
    await userEvent.type(within(exportPanel!).getByLabelText('审计 actor 筛选'), 'Jira');
    await userEvent.selectOptions(
      within(exportPanel!).getByLabelText('审计 action 筛选'),
      'project_management.status_callback_received',
    );
    await userEvent.selectOptions(
      within(exportPanel!).getByLabelText('审计 targetType 筛选'),
      'ProjectHandoffPayload',
    );
    await userEvent.type(within(exportPanel!).getByLabelText('审计开始时间筛选'), '2026-05-25T12:30:00.000Z');
    await userEvent.type(within(exportPanel!).getByLabelText('审计结束时间筛选'), '2026-05-25T13:30:00.000Z');
    await userEvent.click(within(exportPanel!).getByRole('button', { name: '导出审计 JSON' }));

    expect(within(exportPanel!).getByText('匹配事件')).toBeTruthy();
    expect(within(exportPanel!).getByText('1 条')).toBeTruthy();
    expect(within(exportPanel!).getByText(/最近导出 1 条审计事件/)).toBeTruthy();
  });

  it('filters audit export to Canvas and List governance discovery severity', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-governance-dlp-canvas-secret',
        action: 'channel_artifact.governance_discovery_recorded',
        actor: 'user-member',
        channelId: 'channel-sales',
        createdAt: '2026-05-25T13:00:00.000Z',
        metadata: {
          artifactType: 'canvas_block',
          evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
          findingId: 'governance-dlp-credential_secret_reference-canvas_block-canvas-block-secret',
          hook: 'dlp',
          policyId: 'credential_secret_reference',
          recommendedAction: 'restrict_export',
          severity: 'restricted',
        },
        permissionScope: ['channel:channel-sales'],
        sourceRefs: ['channel:channel-sales', 'canvas-block:canvas-block-secret'],
        summary: '凭证或密钥线索：客户预算系统临时凭证 secret://[redacted]',
        targetId: 'canvas-block-secret',
        targetType: 'ChannelCanvasBlock',
      },
      {
        id: 'audit-governance-discovery-list-link',
        action: 'channel_artifact.governance_discovery_recorded',
        actor: 'user-member',
        channelId: 'channel-sales',
        createdAt: '2026-05-25T12:50:00.000Z',
        metadata: {
          artifactType: 'list_item',
          evidencePreview: '外部证据 https://example.com/case',
          findingId: 'governance-discovery-external_evidence_reference-list_item-list-item-evidence',
          hook: 'discovery',
          policyId: 'external_evidence_reference',
          recommendedAction: 'preserve_evidence',
          severity: 'info',
        },
        permissionScope: ['channel:channel-sales'],
        sourceRefs: ['channel:channel-sales', 'list-item:list-item-evidence'],
        summary: '外部证据引用：外部证据 https://example.com/case',
        targetId: 'list-item-evidence',
        targetType: 'ChannelListItem',
      },
      {
        id: 'audit-project-approved-restricted-metadata',
        action: 'project.approved',
        actor: 'channel-admin',
        createdAt: '2026-05-25T12:40:00.000Z',
        metadata: {
          severity: 'restricted',
        },
        summary: 'Project approved.',
        targetId: 'project-package-roi',
        targetType: 'ProjectInitiationPackage',
      },
    ];
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents,
        uiState: {
          ...snapshot.uiState,
          activeView: 'settings',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const exportPanel = (await screen.findByText('审计导出')).closest('div.panel') as HTMLElement | null;
    expect(exportPanel).toBeTruthy();
    await userEvent.selectOptions(within(exportPanel!).getByLabelText('审计治理范围筛选'), 'work_artifact');
    await userEvent.selectOptions(within(exportPanel!).getByLabelText('治理发现严重性筛选'), 'restricted');
    await userEvent.click(within(exportPanel!).getByRole('button', { name: '导出审计 JSON' }));

    expect(within(exportPanel!).getByText('匹配事件')).toBeTruthy();
    expect(within(exportPanel!).getByText('1 条')).toBeTruthy();
    expect(within(exportPanel!).getAllByText('channel_artifact.governance_discovery_recorded').length).toBeGreaterThan(0);
    expect(within(exportPanel!).getByText(/最近导出 1 条审计事件/)).toBeTruthy();
  });
});

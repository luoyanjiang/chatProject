/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnterpriseRoleBinding } from './domain/enterpriseAccess';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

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
    expect(within(jiraCard!).getByText(/secret:\/\/jira\/project-key/)).toBeTruthy();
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
});

/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildProductionWorkOrders,
  runProjectManagementConnectorJob,
} from './domain/selectors';

describe('App project management status callback', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-project-status-callback');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('receives a launched project callback from handoff and opens the review loop', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const connectorRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'generic'),
    );
    const connectorJob = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(connectorRequest),
      connectorRequest,
      'connector-worker',
    ).item;
    const jobKey = `${idea.id}:generic`;
    const workOrders = buildProductionWorkOrders(pipeline);

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorJobs: {
          [jobKey]: connectorJob,
        },
        connectorRequests: {
          [jobKey]: connectorRequest,
        },
        handoffStatuses: {
          [jobKey]: 'sent',
        },
        projectStatuses: {
          [idea.id]: 'approved',
        },
        uiState: {
          ...snapshot.uiState,
          activeView: 'pipeline',
          handoffTargetSystem: 'generic',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: '项目交接' });
    expect(await screen.findByRole('button', { name: '打开工作流拆解' })).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: '打开阶段门' }));
    expect(await screen.findByRole('region', { name: '阶段门' })).toBeTruthy();
    await userEvent.click(await screen.findByRole('button', { name: '接收上线回写' }));

    expect(await screen.findByText(/复盘来源/)).toBeTruthy();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action: string }>;
        ideas?: Array<{ id: string; status: string }>;
        workOrderOverrides?: Record<string, { status: string }>;
      };

      expect(saved.ideas?.find((item) => item.id === idea.id)?.status).toBe('In Production');
      expect(saved.workOrderOverrides?.[workOrders[0].id]?.status).toBe('completed');
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'project_management.status_callback_received',
          }),
        ]),
      );
    });
  });
});

import { describe, expect, it, vi } from 'vitest';

import { createWorkflowRuntimeActions } from './appWorkflowRuntimeActions';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { AuditEvent } from '../domain/types';

/**
 * 回归 #7：后端资源写入失败不得刷屏 AI 事件面板、不得每次强制弹开抽屉。
 *
 * - mock / 未部署（无真实后端）模式：写入优雅降级，不产生
 *   `backend_resource.mutation_failed` 失败信号，也不弹面板。
 * - 真实后端已配置但写入失败：失败仍以非阻断 toast/徽标浮现（进 auditEvents），
 *   但绝不强制弹开抽屉（不 setIsAiEventPanelOpen(true)）。
 */

interface Harness {
  audits: AuditEvent[];
  panelOpenCalls: boolean[];
  dismissedCalls: boolean[];
  actions: ReturnType<typeof createWorkflowRuntimeActions>;
}

const rejectingResourceApi = (): BackendResourceMutationApi =>
  ({
    upsertResource: vi.fn(async () => {
      throw new Error('后端未部署 / 写入失败');
    }),
    deleteResource: vi.fn(async () => {
      throw new Error('后端未部署 / 写入失败');
    }),
    runResourceMutationBatch: vi.fn(async () => {
      throw new Error('后端未部署 / 写入失败');
    }),
  }) as unknown as BackendResourceMutationApi;

const buildHarness = (isBackendMode: boolean): Harness => {
  const audits: AuditEvent[] = [];
  const panelOpenCalls: boolean[] = [];
  const dismissedCalls: boolean[] = [];

  const actions = createWorkflowRuntimeActions({
    api: { appendAuditEvent: vi.fn(async () => undefined) } as never,
    applySnapshotToState: vi.fn(),
    commandApi: undefined,
    isBackendMode,
    offlineSync: undefined,
    openWorkspaceView: vi.fn(),
    resourceApi: rejectingResourceApi(),
    setAuditEvents: (updater) => {
      const next = typeof updater === 'function' ? (updater as (c: AuditEvent[]) => AuditEvent[])(audits.slice()) : updater;
      audits.length = 0;
      audits.push(...next);
    },
    setBackendResourceMutationReceipts: vi.fn(),
    setIsAiEventPanelDismissed: (value) => dismissedCalls.push(value),
    setIsAiEventPanelOpen: (value) => panelOpenCalls.push(value),
    setSelectedIdeaId: vi.fn(),
    setWorkflowOutboxItems: vi.fn(),
  });

  return { actions, audits, panelOpenCalls, dismissedCalls };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('createWorkflowRuntimeActions backend-mutation failure surfacing (regression #7)', () => {
  it('mock/undeployed mode: a failing backend write emits no mutation_failed signal and never opens the panel', async () => {
    const harness = buildHarness(false);

    harness.actions.persistBackendResourceMutation(
      (api) => api.upsertResource('managed_agents', { id: 'agent-x' } as never, 'agent-x'),
      { operation: '写入托管 Agent', resourceId: 'agent-x', resourceTable: 'managed_agents' },
    );
    await flush();

    expect(harness.audits.map((event) => event.action)).not.toContain('backend_resource.mutation_failed');
    expect(harness.audits).toHaveLength(0);
    expect(harness.panelOpenCalls).not.toContain(true);
  });

  it('real backend configured: a failing write surfaces as a non-blocking toast but does NOT force-open the drawer', async () => {
    const harness = buildHarness(true);

    harness.actions.persistBackendResourceMutation(
      (api) => api.upsertResource('managed_agents', { id: 'agent-x' } as never, 'agent-x'),
      { operation: '写入托管 Agent', resourceId: 'agent-x', resourceTable: 'managed_agents' },
    );
    await flush();

    // 失败仍浮现（保留真实后端故障可见性）。
    expect(harness.audits.map((event) => event.action)).toContain('backend_resource.mutation_failed');
    // 但绝不强制弹开抽屉：不得出现 setIsAiEventPanelOpen(true)。
    expect(harness.panelOpenCalls).not.toContain(true);
    // 也未被静默吞掉（未 dismiss=true），toast/徽标可见。
    expect(harness.dismissedCalls).not.toContain(true);
  });
});

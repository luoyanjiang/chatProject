/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AgentRuntimeResearchArtifact, AuditEvent } from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

describe('App idea research playbook', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-research-playbook');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('shows the recommended research playbook and stores it as an Agent Runtime input ref', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    const playbookPanel = await screen.findByRole('group', { name: '研究 Playbook' });
    expect(within(playbookPanel).getByText('商业可行性深评估')).toBeTruthy();
    expect(within(playbookPanel).getByText('市场格局研究')).toBeTruthy();
    expect(within(playbookPanel).getByText('假设生成')).toBeTruthy();
    expect(within(playbookPanel).getByText('证据综述')).toBeTruthy();
    expect(within(playbookPanel).getByText('数据源路由')).toBeTruthy();
    expect(within(playbookPanel).getByText(/TAM\/SAM\/SOM/)).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: '运行 Agent Runtime' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        agentRuntimeRuns?: Array<{ ideaId?: string; inputRefs: string[]; outputRefs: string[]; taskKind: string }>;
      };
      expect(saved.agentRuntimeRuns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            ideaId: idea.id,
            inputRefs: expect.arrayContaining([
              `idea:${idea.id}`,
              'research-playbook:business-feasibility-deep-dive',
            ]),
            outputRefs: expect.arrayContaining([expect.stringMatching(/^idea-research-dossier:/)]),
            taskKind: 'idea_research',
          }),
        ]),
      );
    });
  });

  it('shows actionable research tasks and queues one into the action list', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    const taskPanel = await screen.findByRole('group', { name: 'Playbook 调研任务' });
    expect(within(taskPanel).getByText('市场格局研究：行业化 ROI 证明材料')).toBeTruthy();
    expect(within(taskPanel).getAllByText(/知识平台/).length).toBeGreaterThan(0);
    expect(within(taskPanel).getAllByText(/外部扫描/).length).toBeGreaterThan(0);

    await userEvent.click(within(taskPanel).getAllByRole('button', { name: '加入调研队列' })[0]);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{
          id: string;
          origin?: { ideaId?: string; playbookId?: string; researchTaskId?: string; sourceRefs?: string[]; type?: string };
          status: string;
          title: string;
        }>;
        auditEvents?: Array<{ action: string; targetType: string }>;
      };
      expect(saved.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            origin: expect.objectContaining({
              ideaId: idea.id,
              playbookId: 'business-feasibility-deep-dive',
              researchTaskId: expect.stringMatching(/^research-task-/),
              sourceRefs: expect.arrayContaining([
                `idea:${idea.id}`,
                'research-playbook:business-feasibility-deep-dive',
                'external-scan-digest:channel-sales',
              ]),
              type: 'ResearchPlaybookTask',
            }),
            status: 'Suggested',
            title: expect.stringContaining('执行调研任务：市场格局研究'),
          }),
        ]),
      );
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'research_playbook_task.action_queued',
            targetType: 'ActionItem',
          }),
        ]),
      );
    });
  });

  it('shows completed Agent Runtime research artifacts in the Idea research tab', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [
          {
            id: 'agent-run-research-playbook-task-market',
            actor: 'AI 研究员',
            approvalStatus: 'not_required',
            completedAt: '2026-05-24T09:00:00.000Z',
            ideaId: idea.id,
            inputRefs: [`idea:${idea.id}`, 'research-playbook:business-feasibility-deep-dive'],
            outputRefs: ['research-output:business-feasibility-deep-dive:market-landscape-research:市场格局'],
            outputSummary: '已完成市场格局研究，形成可复核的商业机会判断。',
            researchArtifacts: [
              {
                id: 'research-artifact-market',
                confidence: 0.82,
                evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
                findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
                nextActions: ['人工复核调研结论与证据引用。'],
                playbookId: 'business-feasibility-deep-dive',
                riskSignals: ['风险等级 L1'],
                skillId: 'market-landscape-research',
                summary: '已完成市场格局研究，形成可复核的商业机会判断。',
                taskId: 'research-task-market',
                title: '市场格局研究：行业化 ROI 证明材料',
              },
            ],
            riskLevel: 'L1',
            startedAt: '2026-05-24T09:00:00.000Z',
            status: 'succeeded',
            taskKind: 'idea_research',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    const artifactPanel = await screen.findByRole('group', { name: 'Agent 调研产物' });
    expect(within(artifactPanel).getByText('Agent 调研产物')).toBeTruthy();
    expect(within(artifactPanel).getByText('市场格局研究：行业化 ROI 证明材料')).toBeTruthy();
    expect(within(artifactPanel).getByText('质量 87/100')).toBeTruthy();
    expect(within(artifactPanel).getByText('可人工复核')).toBeTruthy();
    expect(within(artifactPanel).getByText('证据 idea:idea-roi')).toBeTruthy();
    expect(within(artifactPanel).getByText(/建议 人工复核/)).toBeTruthy();

    await userEvent.click(within(artifactPanel).getByRole('button', { name: '采纳为判断材料' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action: string }>;
        ideas?: Array<{ evidence?: Array<{ id: string; label: string }>; id: string; risks?: string[] }>;
      };
      const savedIdea = saved.ideas?.find((item) => item.id === idea.id);

      expect(savedIdea?.evidence).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ev-agent-artifact-research-artifact-market',
            label: expect.stringContaining('市场格局研究'),
          }),
        ]),
      );
      expect(savedIdea?.risks).toEqual(expect.arrayContaining(['风险等级 L1']));
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'agent_research_artifact.accepted',
          }),
        ]),
      );
    });
  });

  it('marks already accepted Agent Runtime research artifacts as accepted', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [
          {
            id: 'agent-run-research-playbook-task-market',
            actor: 'AI 研究员',
            approvalStatus: 'not_required',
            completedAt: '2026-05-24T09:00:00.000Z',
            ideaId: idea.id,
            inputRefs: [`idea:${idea.id}`, 'research-playbook:business-feasibility-deep-dive'],
            outputRefs: ['research-output:business-feasibility-deep-dive:market-landscape-research:市场格局'],
            outputSummary: '已完成市场格局研究，形成可复核的商业机会判断。',
            researchArtifacts: [artifact],
            riskLevel: 'L1',
            startedAt: '2026-05-24T09:00:00.000Z',
            status: 'succeeded',
            taskKind: 'idea_research',
          },
        ],
        ideas: snapshot.ideas.map((item) =>
          item.id === idea.id
            ? {
                ...item,
                evidence: [
                  ...item.evidence,
                  {
                    id: `ev-agent-artifact-${artifact.id}`,
                    label: artifact.findings[0],
                    strength: artifact.confidence,
                  },
                ],
                risks: [...item.risks, '风险等级 L1'],
              }
            : item,
        ),
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    const artifactPanel = await screen.findByRole('group', { name: 'Agent 调研产物' });
    const acceptedButton = within(artifactPanel).getByRole('button', { name: '已采纳' }) as HTMLButtonElement;

    expect(acceptedButton.disabled).toBe(true);
    expect(within(artifactPanel).queryByRole('button', { name: '采纳为判断材料' })).toBeNull();
  });

  it('disables Agent research artifact acceptance when quality gate needs more evidence', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [
          {
            id: 'agent-run-research-playbook-task-thin',
            actor: 'AI 研究员',
            approvalStatus: 'not_required',
            completedAt: '2026-05-24T09:00:00.000Z',
            ideaId: idea.id,
            inputRefs: [`idea:${idea.id}`, 'research-playbook:business-feasibility-deep-dive'],
            outputRefs: [],
            outputSummary: '结论仍然偏薄，需要补充证据。',
            researchArtifacts: [
              {
                id: 'research-artifact-thin',
                confidence: 0.55,
                evidenceRefs: [],
                findings: ['客户可能需要新的 ROI 证明材料。'],
                nextActions: [],
                riskSignals: [],
                summary: '结论仍然偏薄，需要补充证据。',
                title: '薄弱调研结论',
              },
            ],
            riskLevel: 'L1',
            startedAt: '2026-05-24T09:00:00.000Z',
            status: 'succeeded',
            taskKind: 'idea_research',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    const artifactPanel = await screen.findByRole('group', { name: 'Agent 调研产物' });
    expect(within(artifactPanel).getByText('薄弱调研结论')).toBeTruthy();
    expect(within(artifactPanel).getByText(/质量 \d+\/100/)).toBeTruthy();
    expect(within(artifactPanel).getAllByText('需要补证').length).toBeGreaterThan(0);
    const blockedButton = within(artifactPanel).getByRole('button', { name: '需要补证' }) as HTMLButtonElement;

    expect(blockedButton.disabled).toBe(true);
    expect(within(artifactPanel).queryByRole('button', { name: '采纳为判断材料' })).toBeNull();

    await userEvent.click(within(artifactPanel).getByRole('button', { name: '生成补证行动' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{
          origin?: { artifactId?: string; ideaId?: string; qualityGate?: string; runId?: string; type?: string };
          status: string;
          title: string;
        }>;
        auditEvents?: Array<{ action: string }>;
      };

      expect(saved.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            origin: expect.objectContaining({
              artifactId: 'research-artifact-thin',
              ideaId: idea.id,
              qualityGate: 'needs_more_evidence',
              runId: 'agent-run-research-playbook-task-thin',
              type: 'AgentArtifactQualityGate',
            }),
            status: 'Suggested',
            title: expect.stringContaining('补齐调研质量'),
          }),
        ]),
      );
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'agent_research_artifact.remediation_queued',
          }),
        ]),
      );
    });
  });

  it('accepts Agent Runtime research artifacts through the backend command endpoint in backend mode', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    const auditEvent: AuditEvent = {
      id: 'audit-agent-research-artifact-accepted-idea-roi-research-artifact-market',
      action: 'agent_research_artifact.accepted',
      actor: '产品负责人',
      createdAt: '2026-05-24T09:00:00.000Z',
      summary: '产品负责人 采纳 Agent 调研产物为 Idea 判断材料',
      targetId: idea.id,
      targetType: 'IdeaRecord',
    };
    const backendSnapshot = {
      ...snapshot,
      agentRuntimeRuns: [
        {
          id: 'agent-run-research-playbook-task-market',
          actor: 'AI 研究员',
          approvalStatus: 'not_required' as const,
          completedAt: '2026-05-24T09:00:00.000Z',
          ideaId: idea.id,
          inputRefs: [`idea:${idea.id}`, 'research-playbook:business-feasibility-deep-dive'],
          outputRefs: ['research-output:business-feasibility-deep-dive:market-landscape-research:市场格局'],
          outputSummary: '已完成市场格局研究，形成可复核的商业机会判断。',
          researchArtifacts: [artifact],
          riskLevel: 'L1' as const,
          startedAt: '2026-05-24T09:00:00.000Z',
          status: 'succeeded' as const,
          taskKind: 'idea_research' as const,
        },
      ],
      uiState: {
        ...snapshot.uiState,
        activeView: 'ideas' as const,
        selectedChannelId: idea.sourceChannelId,
        selectedIdeaId: idea.id,
      },
    };
    const acceptedSnapshot = {
      ...backendSnapshot,
      auditEvents: [auditEvent, ...snapshot.auditEvents],
      ideas: snapshot.ideas.map((item) =>
        item.id === idea.id
          ? {
              ...item,
              evidence: [
                ...item.evidence,
                {
                  id: `ev-agent-artifact-${artifact.id}`,
                  label: artifact.findings[0],
                  strength: artifact.confidence,
                },
              ],
              risks: [...item.risks, '风险等级 L1'],
            }
          : item,
      ),
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-idea-research-playbook/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-idea-research-playbook/commands/agent-research-artifact-acceptance') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent,
          effects: [],
          outboxItems: [],
          snapshot: acceptedSnapshot,
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    const artifactPanel = await screen.findByRole('group', { name: 'Agent 调研产物' });

    await userEvent.click(within(artifactPanel).getByRole('button', { name: '采纳为判断材料' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith(
              '/api/workspaces/ws-app-idea-research-playbook/commands/agent-research-artifact-acceptance',
            ),
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/commands/agent-research-artifact-acceptance'))?.body,
    ).toMatchObject({
      actor: idea.ownerName,
      artifact: expect.objectContaining({
        id: artifact.id,
      }),
      ideaId: idea.id,
      runId: 'agent-run-research-playbook-task-market',
    });
  });
});

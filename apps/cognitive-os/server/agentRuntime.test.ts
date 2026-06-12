import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot, type CognitiveOsSnapshot } from '../src/domain/mockApi';
import { runCognitiveOsAgentRuntimeTask } from './agentRuntime';

describe('agent runtime', () => {
  it('can proactively add a channel daily summary message with audit metadata', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    const result = runCognitiveOsAgentRuntimeTask({
      actor: 'AI 讨论主持',
      channelId: 'channel-sales',
      kind: 'daily_summary',
      now: '2026-05-21T15:00:00.000Z',
      snapshot,
    });

    expect(result.auditEvent).toMatchObject({
      action: 'agent_runtime.daily_summary',
      targetId: 'channel-sales',
      targetType: 'Channel',
    });
    expect(result.createdMessages).toHaveLength(1);
    expect(result.snapshot.channelMessages[0]).toMatchObject({
      channelId: 'channel-sales',
      authorKind: 'ai',
      kind: 'summary_card',
    });
    expect(result.agentRun).toMatchObject({
      actor: 'AI 讨论主持',
      channelId: 'channel-sales',
      inputRefs: ['channel:channel-sales'],
      outputRefs: [result.createdMessages[0].id],
      status: 'succeeded',
      taskKind: 'daily_summary',
    });
    expect(result.snapshot.agentRuntimeRuns[0]).toMatchObject({
      auditEventId: result.auditEvent.id,
      id: result.agentRun.id,
    });
  });

  it('can complete idea research as an agent runtime task', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    const result = runCognitiveOsAgentRuntimeTask({
      actor: 'AI 调研员',
      ideaId: 'idea-roi',
      kind: 'idea_research',
      now: '2026-05-21T15:10:00.000Z',
      snapshot,
    });

    expect(result.snapshot.ideas.find((item) => item.id === 'idea-roi')?.status).toBe('Needs Experiment');
    expect(result.auditEvent).toMatchObject({
      action: 'idea_research.completed',
      actor: 'AI 调研员',
    });
    expect(result.snapshot.agentRuntimeRuns[0]).toMatchObject({
      actor: 'AI 调研员',
      ideaId: 'idea-roi',
      inputRefs: expect.arrayContaining([
        'idea:idea-roi',
        'research-playbook:business-feasibility-deep-dive',
      ]),
      outputSummary: expect.stringContaining('行业化 ROI 证明材料'),
      researchArtifacts: [
        expect.objectContaining({
          evidenceRefs: expect.arrayContaining([
            'idea:idea-roi',
            'evidence:ev-1',
            'knowledge:knowledge-budget-approval',
          ]),
          findings: expect.arrayContaining([expect.stringContaining('行业化 ROI 证明材料')]),
          nextActions: expect.arrayContaining([expect.stringContaining('人工复核')]),
          riskSignals: expect.arrayContaining([expect.stringContaining('风险')]),
          title: '可行性调研：行业化 ROI 证明材料',
        }),
      ],
      status: 'succeeded',
      taskKind: 'idea_research',
    });
  });

  it('runs discussion intervention through configured local agent skills, context, and memory', () => {
    const snapshot: CognitiveOsSnapshot = {
      ...createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z'),
      agentMemories: [
        {
          id: 'agent-memory-market-medium',
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          createdAt: '2026-06-11T09:00:00.000Z',
          horizon: 'medium' as const,
          importance: 0.7,
          sourceRefs: ['channel-message:message-sales-1'],
          summary: '预算委员会反复要求 ROI 证明链路。',
          updatedAt: '2026-06-11T09:00:00.000Z',
        },
      ],
      agentSkills: [
        {
          id: 'skill-roi-evidence',
          allowedTaskKinds: ['discussion_intervention'],
          description: '抽取 ROI 证明链路和反证缺口。',
          name: 'ROI 证据链分析',
          promptSnippet: '优先识别预算委员会、ROI、反证和下一步验证动作。',
          sourceRefs: ['skill:roi-evidence'],
        },
      ],
      managedAgents: [
        {
          id: 'agent-market-analyst',
          contextPolicy: {
            includeChannelMessages: true,
            includeMemories: true,
            maxMessages: 2,
            memoryHorizons: ['medium', 'long'],
            sourceRefs: ['channel:channel-sales'],
          },
          memoryPolicy: {
            enabled: true,
            longTermImportanceThreshold: 0.85,
            maxRecords: 4,
            writeHorizon: 'both',
          },
          mode: '协作',
          name: '市场分析 Agent',
          promptTemplate: '你是市场分析 Agent，要输出可验证的销售机会判断。',
          responsibility: '识别销售讨论中的市场机会和证据缺口',
          scope: 'channel:channel-sales',
          skillIds: ['skill-roi-evidence'],
          source: 'internal',
          status: 'active',
          templateName: '市场分析',
        },
      ],
    };

    const result = runCognitiveOsAgentRuntimeTask({
      actor: 'agent-market-analyst',
      channelId: 'channel-sales',
      kind: 'discussion_intervention',
      now: '2026-06-12T09:30:00.000Z',
      requestedBy: 'member-sales-owner',
      snapshot,
    });

    expect(result.createdMessages[0]).toMatchObject({
      authorKind: 'ai',
      content: expect.stringContaining('市场分析 Agent'),
      kind: 'ai_insight',
    });
    expect(result.createdMessages[0].content).toContain('ROI 证据链分析');
    expect(result.createdMessages[0].content).toContain('预算委员会反复要求 ROI 证明链路');
    expect(result.auditEvent.metadata).toMatchObject({
      agentId: 'agent-market-analyst',
      memoryRecordIds: expect.arrayContaining([
        'agent-memory-agent-market-analyst-medium-2026-06-12T09-30-00-000Z',
        'agent-memory-agent-market-analyst-long-2026-06-12T09-30-00-000Z',
      ]),
      skillIds: ['skill-roi-evidence'],
    });
    expect(result.agentRun).toMatchObject({
      actor: '市场分析 Agent',
      inputRefs: expect.arrayContaining([
        'channel:channel-sales',
        'skill:roi-evidence',
        'channel-message:message-sales-1',
      ]),
      outputSummary: expect.stringContaining('市场分析 Agent'),
      requestedBy: 'member-sales-owner',
      taskKind: 'discussion_intervention',
    });
    expect(result.snapshot.agentMemories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          agentId: 'agent-market-analyst',
          horizon: 'medium',
          summary: expect.stringContaining('市场分析 Agent'),
        }),
        expect.objectContaining({
          agentId: 'agent-market-analyst',
          horizon: 'long',
          summary: expect.stringContaining('市场分析 Agent'),
        }),
      ]),
    );
  });
});

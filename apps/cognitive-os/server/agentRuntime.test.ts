import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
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
});

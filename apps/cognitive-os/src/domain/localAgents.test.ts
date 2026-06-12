import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot, type CognitiveOsSnapshot } from './mockApi';
import { buildLocalAgentContextPack, buildLocalAgentMemoryRecords, resolveLocalAgentDefinition } from './localAgents';

describe('local agent module', () => {
  it('resolves configured prompt, skills, scoped context, and medium-long memory', () => {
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
          sourceRefs: ['channel-message:msg-sales-1'],
          summary: '预算委员会反复要求 ROI 证明链路。',
          updatedAt: '2026-06-11T09:00:00.000Z',
        },
        {
          id: 'agent-memory-market-long',
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          createdAt: '2026-06-01T09:00:00.000Z',
          horizon: 'long' as const,
          importance: 0.95,
          sourceRefs: ['opportunity:opp-roi-proof'],
          summary: '销售转化受“价格异议归因”长期影响。',
          updatedAt: '2026-06-10T09:00:00.000Z',
        },
        {
          id: 'agent-memory-other',
          agentId: 'agent-ops',
          createdAt: '2026-06-11T09:00:00.000Z',
          horizon: 'long' as const,
          importance: 0.9,
          sourceRefs: ['channel:channel-ops'],
          summary: '不应被市场分析 Agent 读取。',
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
            longTermImportanceThreshold: 0.8,
            maxRecords: 4,
            writeHorizon: 'both',
          },
          mode: '协作',
          name: '市场分析 Agent',
          promptTemplate: '你是市场分析 Agent，要基于上下文提出可验证判断。',
          responsibility: '识别销售讨论中的市场机会和证据缺口',
          scope: 'channel:channel-sales',
          skillIds: ['skill-roi-evidence'],
          source: 'internal',
          status: 'active',
          templateName: '市场分析',
        },
      ],
    };

    const agent = resolveLocalAgentDefinition(snapshot, 'agent-market-analyst', 'discussion_intervention');
    const contextPack = buildLocalAgentContextPack({
      agent,
      channelId: 'channel-sales',
      now: '2026-06-12T09:30:00.000Z',
      snapshot,
      taskKind: 'discussion_intervention',
    });
    const memoryRecords = buildLocalAgentMemoryRecords({
      agent,
      channelId: 'channel-sales',
      contextPack,
      now: '2026-06-12T09:31:00.000Z',
      outputSummary: '建议补齐预算委员会 ROI 证明链路和反证材料。',
      sourceRefs: ['agent-runtime-run:agent-run-1'],
    });

    expect(agent.promptTemplate).toContain('市场分析 Agent');
    expect(contextPack.skills).toEqual([
      expect.objectContaining({
        id: 'skill-roi-evidence',
        promptSnippet: expect.stringContaining('ROI'),
      }),
    ]);
    expect(contextPack.recentMessages).toHaveLength(2);
    expect(contextPack.memories.map((memory) => memory.id)).toEqual([
      'agent-memory-market-long',
      'agent-memory-market-medium',
    ]);
    expect(contextPack.prompt).toContain('市场分析 Agent');
    expect(contextPack.sourceRefs).toEqual(
      expect.arrayContaining(['channel:channel-sales', 'skill:roi-evidence', 'opportunity:opp-roi-proof']),
    );
    expect(memoryRecords).toEqual([
      expect.objectContaining({
        agentId: 'agent-market-analyst',
        horizon: 'medium',
        summary: expect.stringContaining('建议补齐预算委员会 ROI'),
      }),
      expect.objectContaining({
        agentId: 'agent-market-analyst',
        horizon: 'long',
        summary: expect.stringContaining('建议补齐预算委员会 ROI'),
      }),
    ]);
  });
});

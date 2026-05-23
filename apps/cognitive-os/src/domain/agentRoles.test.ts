import { describe, expect, it } from 'vitest';
import { buildAgentRoleTemplates, buildAgentTraceProjection } from './selectors';
import type { AgentRuntimeRun, ChannelMember } from './types';

describe('agent role orchestration', () => {
  it('provides default AI role templates with operating boundaries', () => {
    const templates = buildAgentRoleTemplates();

    expect(templates.map((template) => template.name)).toEqual([
      '机会观察员',
      '研究员',
      '反方审查员',
      '本体联络员',
      '主持人',
      '项目转译员',
      '复盘教练',
    ]);
    expect(templates.find((template) => template.name === '反方审查员')).toMatchObject({
      defaultMode: '协作',
      maxRiskLevel: 'L2',
      allowedTaskKinds: ['discussion_intervention', 'idea_research'],
    });
    expect(templates.find((template) => template.name === '项目转译员')?.handoffTargets).toEqual([
      'ProjectInitiationPackage',
      'ProjectHandoffPayload',
      'ProductionWorkOrder',
    ]);
  });

  it('projects runtime runs into AgentTrace records with policy and handoff metadata', () => {
    const runs: AgentRuntimeRun[] = [
      {
        id: 'agent-run-research',
        taskKind: 'idea_research',
        actor: 'AI 研究员',
        status: 'succeeded',
        startedAt: new Date(0).toISOString(),
        completedAt: new Date(1).toISOString(),
        channelId: 'channel-sales',
        ideaId: 'idea-roi',
        inputRefs: ['idea:idea-roi', 'signal:signal-budget'],
        outputRefs: ['dossier:idea-roi'],
        riskLevel: 'L1',
        approvalStatus: 'not_required',
      },
      {
        id: 'agent-run-translator',
        taskKind: 'discussion_intervention',
        actor: 'AI 项目转译员',
        status: 'blocked',
        startedAt: new Date(2).toISOString(),
        channelId: 'channel-sales',
        ideaId: 'idea-roi',
        inputRefs: ['package:pip-idea-roi'],
        outputRefs: [],
        riskLevel: 'L3',
        approvalStatus: 'pending',
        error: '等待频道管理员批准外部系统写入。',
      },
    ];
    const members: ChannelMember[] = [
      {
        id: 'member-ai-researcher',
        channelId: 'channel-sales',
        name: 'AI 研究员',
        kind: 'ai',
        role: '研究员',
        presence: 'online',
        aiMode: '响应',
      },
      {
        id: 'member-ai-translator',
        channelId: 'channel-sales',
        name: 'AI 项目转译员',
        kind: 'ai',
        role: '项目转译员',
        presence: 'online',
        aiMode: '协作',
      },
    ];

    const projection = buildAgentTraceProjection(runs, members);

    expect(projection).toMatchObject({
      total: 2,
      highRiskCount: 1,
      approvalRequiredCount: 1,
      latestTraceId: 'trace-agent-run-translator',
    });
    expect(projection.byRole).toMatchObject({
      研究员: 1,
      项目转译员: 1,
    });
    expect(projection.traces[0]).toMatchObject({
      id: 'trace-agent-run-research',
      roleTemplateId: 'agent-role-researcher',
      agentRole: '研究员',
      policy: {
        participationMode: '响应',
        requiresApproval: false,
      },
      handoffMetadata: {
        nextAction: '提交调研论证给人类确认',
      },
    });
    expect(projection.traces[0].toolCalls.map((toolCall) => toolCall.toolName)).toEqual([
      'knowledge.search',
      'external.scan',
      'evidence.synthesize',
    ]);
    expect(projection.traces[1]).toMatchObject({
      roleTemplateId: 'agent-role-project-translator',
      status: 'blocked',
      policy: {
        requiresApproval: true,
      },
      handoffMetadata: {
        nextAction: '等待审批后推送项目交接',
      },
    });
  });
});

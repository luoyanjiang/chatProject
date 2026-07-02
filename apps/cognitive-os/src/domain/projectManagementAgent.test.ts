import { describe, expect, it } from 'vitest';
import {
  buildAgentModelProviderCatalog,
  buildDefaultAgentModelRoutes,
  buildDefaultAgentModelServiceCredentials,
  type AgentModelServiceCredential,
} from './agentModelSettings';
import {
  buildProjectManagementAgentPrompt,
  createProjectManagementAgentRun,
  runProjectManagementAgent,
} from './projectManagementAgent';

const configuredCredentials = (): AgentModelServiceCredential[] =>
  buildDefaultAgentModelServiceCredentials().map((credential) =>
    credential.providerId === 'openai'
      ? {
          ...credential,
          status: 'configured',
        }
      : credential,
  );

const baseInput = {
  actorId: 'member-pmo',
  channelId: 'channel-project-owned-cars',
  context: {
    brdSummary: '目标：提升自营收车线索转化；核心假设：价格透明度影响用户留资。',
    discussionSummary: '频道讨论中已确认门店承接压力和估价准确率是关键风险。',
    evidenceSummary: '包含历史成交数据、用户访谈和竞品估价流程调研。',
  },
  projectId: 'project-owned-cars',
  projectOwner: '增长产品负责人',
  projectTitle: '自营收车',
  sourceRefs: ['channel:channel-project-owned-cars', 'canvas:brd-channel-project-owned-cars'],
  task: 'brd_review' as const,
};

describe('projectManagementAgent', () => {
  it('builds an auditable prompt from project context and source refs', () => {
    const prompt = buildProjectManagementAgentPrompt(baseInput);

    expect(prompt.messages[0]).toMatchObject({
      role: 'system',
    });
    expect(prompt.messages[1].content).toContain('自营收车');
    expect(prompt.messages[1].content).toContain('目标：提升自营收车线索转化');
    expect(prompt.sourceRefs).toEqual(baseInput.sourceRefs);
    expect(prompt.task).toBe('brd_review');
  });

  it('resolves the governed project planning route without exposing raw secrets', () => {
    const run = createProjectManagementAgentRun({
      credentials: configuredCredentials(),
      input: baseInput,
      now: '2026-07-02T08:00:00.000Z',
      providers: buildAgentModelProviderCatalog(),
      routes: buildDefaultAgentModelRoutes(),
    });

    expect(run.status).toBe('ready_to_call_model');
    expect(run.audit).toMatchObject({
      actorId: 'member-pmo',
      credentialRef: 'secret://llm/openai-api-key',
      model: 'gpt-5.5',
      providerId: 'openai',
      routeId: 'project_planning',
    });
    expect(JSON.stringify(run)).not.toContain('sk-');
    expect(JSON.stringify(run)).not.toContain('OPENAI_API_KEY');
  });

  it('blocks model execution when the configured credential is not usable', () => {
    const run = createProjectManagementAgentRun({
      credentials: buildDefaultAgentModelServiceCredentials(),
      input: baseInput,
      now: '2026-07-02T08:00:00.000Z',
      providers: buildAgentModelProviderCatalog(),
      routes: buildDefaultAgentModelRoutes(),
    });

    expect(run.status).toBe('blocked');
    if (run.status !== 'blocked') {
      throw new Error('Expected project management agent run to be blocked.');
    }
    expect(run.blocker.code).toBe('AGENT_MODEL_CREDENTIAL_NOT_CONFIGURED');
    expect(run.audit.credentialRef).toBe('secret://llm/openai-api-key');
  });

  it('runs through an injected model client and preserves governance metadata', async () => {
    const run = await runProjectManagementAgent({
      credentials: configuredCredentials(),
      input: {
        ...baseInput,
        task: 'priority_parameter_suggestion',
      },
      modelClient: async ({ prompt, runtime }) => ({
        text: `建议 RICE 参数：${runtime.route.model} · ${prompt.task} · Reach 1200 / Impact 3 / Confidence 0.82 / Effort 4。`,
      }),
      now: '2026-07-02T08:10:00.000Z',
      providers: buildAgentModelProviderCatalog(),
      routes: buildDefaultAgentModelRoutes(),
    });

    expect(run.status).toBe('completed');
    if (run.status !== 'completed') {
      throw new Error('Expected project management agent run to complete.');
    }
    expect(run.output.text).toContain('Reach 1200');
    expect(run.audit.sourceRefs).toContain('canvas:brd-channel-project-owned-cars');
    expect(run.audit.routeId).toBe('project_planning');
  });
});

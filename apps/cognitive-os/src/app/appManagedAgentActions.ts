import { createBackendResourceMutationFailureAuditEvent } from '../domain/backendResourceMutationTelemetry';
import type {
  CognitiveOsApiMode,
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import type {
  AgentSkillDefinition,
  AuditEvent,
  ManagedAgentDefinition,
} from '../domain/types';
import { createUiTemporalIdPart } from '../components/channelWorkArtifactModel';

interface CreateManagedAgentActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  apiMode: CognitiveOsApiMode;
  managedAgents: ManagedAgentDefinition[];
  resourceApi?: CognitiveOsBackendResourceApi;
  setAgentSkills: (updater: (current: AgentSkillDefinition[]) => AgentSkillDefinition[]) => void;
  setManagedAgents: (updater: (current: ManagedAgentDefinition[]) => ManagedAgentDefinition[]) => void;
}

const createManagedAgentId = (source: ManagedAgentDefinition['source'], name: string) =>
  `managed-agent-${source}-${createUiTemporalIdPart()}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'agent'}`;

export function createManagedAgentActions({
  addAuditEvent,
  apiMode,
  managedAgents,
  resourceApi,
  setAgentSkills,
  setManagedAgents,
}: CreateManagedAgentActionsOptions) {
  const upsertManagedAgentResource = (agent: ManagedAgentDefinition, operation: string) => {
    if (!resourceApi || apiMode.mode !== 'backend') {
      return;
    }

    void resourceApi.upsertResource('managed_agents', agent, agent.id).catch((error: unknown) => {
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation,
          resourceId: agent.id,
          resourceTable: 'managed_agents',
        }),
        { openPanel: true },
      );
    });
  };

  const upsertAgentSkillResource = (skill: AgentSkillDefinition, operation: string) => {
    if (!resourceApi || apiMode.mode !== 'backend') {
      return;
    }

    void resourceApi.upsertResource('agent_skills', skill, skill.id).catch((error: unknown) => {
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation,
          resourceId: skill.id,
          resourceTable: 'agent_skills',
        }),
        { openPanel: true },
      );
    });
  };

  const deleteManagedAgentResource = (agentId: string) => {
    if (!resourceApi || apiMode.mode !== 'backend') {
      return;
    }

    void resourceApi.deleteResource('managed_agents', agentId).catch((error: unknown) => {
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation: '删除托管 Agent',
          resourceId: agentId,
          resourceTable: 'managed_agents',
        }),
        { openPanel: true },
      );
    });
  };

  const handleCreateManagedAgent = (agent: Omit<ManagedAgentDefinition, 'id' | 'status'>) => {
    const createdAgent: ManagedAgentDefinition = {
      ...agent,
      id: createManagedAgentId(agent.source, agent.name),
      status: 'active',
    };
    setManagedAgents((current) => [createdAgent, ...current]);
    upsertManagedAgentResource(createdAgent, '创建托管 Agent');
  };

  const handleCreateConfiguredManagedAgent = (
    agent: Omit<ManagedAgentDefinition, 'id' | 'status'>,
    skills: AgentSkillDefinition[] = [],
  ) => {
    setAgentSkills((current) => [
      ...skills,
      ...current.filter((skill) => !skills.some((nextSkill) => nextSkill.id === skill.id)),
    ]);
    skills.forEach((skill) => upsertAgentSkillResource(skill, '创建本地 Agent Skill'));
    handleCreateManagedAgent(agent);
  };

  const handleToggleManagedAgentStatus = (agentId: string) => {
    const currentAgent = managedAgents.find((agent) => agent.id === agentId);
    if (!currentAgent) {
      return;
    }

    const nextAgent: ManagedAgentDefinition = {
      ...currentAgent,
      status: currentAgent.status === 'active' ? 'paused' : 'active',
    };
    setManagedAgents((current) => current.map((agent) => (agent.id === agentId ? nextAgent : agent)));
    upsertManagedAgentResource(nextAgent, '更新托管 Agent 状态');
  };

  const handleRemoveManagedAgent = (agentId: string) => {
    setManagedAgents((current) => current.filter((agent) => agent.id !== agentId));
    deleteManagedAgentResource(agentId);
  };

  return {
    handleCreateManagedAgent: handleCreateConfiguredManagedAgent,
    handleRemoveManagedAgent,
    handleToggleManagedAgentStatus,
  };
}

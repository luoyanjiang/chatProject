import type { CognitiveOsBackendWorkflowCommand } from './backendApi';

export const commandBody = (command: CognitiveOsBackendWorkflowCommand) => {
  if (command.type === 'approved_action_idea_promotion') {
    return {
      actionId: command.actionId,
      actor: command.actor,
    };
  }

  if (command.type === 'idea_owner_assignment') {
    return {
      ideaId: command.ideaId,
      ownerMemberId: command.ownerMemberId,
      actor: command.actor,
    };
  }

  if (command.type === 'action_decision') {
    return {
      actionId: command.actionId,
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_knowledge_packet_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_idea_candidate_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'validation_experiment_action_queue') {
    return {
      ideaId: command.ideaId,
      card: command.card,
      actor: command.actor,
    };
  }

  if (command.type === 'research_playbook_task_action_queue') {
    return {
      ideaId: command.ideaId,
      task: command.task,
      actor: command.actor,
    };
  }

  if (command.type === 'agent_research_artifact_acceptance') {
    return {
      ideaId: command.ideaId,
      runId: command.runId,
      artifact: command.artifact,
      actor: command.actor,
    };
  }

  if (command.type === 'idea_research_complete') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_submit') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_approve') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
      approvalToken: command.approvalToken,
      targetSystem: command.targetSystem,
    };
  }

  if (command.type === 'work_order_transition') {
    return {
      ideaId: command.ideaId,
      workOrderId: command.workOrderId,
      transition: command.transition,
      actor: command.actor,
    };
  }

  if (command.type === 'learning_sync') {
    return {
      ideaId: command.ideaId,
      learningEntryId: command.learningEntryId,
      actor: command.actor,
    };
  }

  if (command.type === 'knowledge_platform_callback') {
    return {
      actor: command.actor,
      callback: command.callback,
    };
  }

  if (command.type === 'review_knowledge_intake_sync') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
      targetSystem: command.targetSystem,
    };
  }

  if (command.type === 'project_management_status_callback') {
    return {
      actor: command.actor,
      callback: command.callback,
    };
  }

  return {
    ideaId: command.ideaId,
    actor: command.actor,
    targetSystem: command.targetSystem,
  };
};

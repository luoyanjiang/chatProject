import type { AiEventPanelContext, AiEventPanelState, AuditEvent } from './types';

const quietAiEventPanelActions = new Set<AuditEvent['action']>([
  'channel.member_invited',
  'channel.member_invitation_accepted',
  'channel.member_invitation_rejected',
  'channel.member_invitation_revoked',
  'channel.member_role_updated',
  'channel.member_removed',
  'channel.ai_role_added',
  'channel.ai_role_updated',
  'governance.approval_approved',
  'governance.approval_rejected',
]);

export function isAiEventPanelTriggerEvent(event: AuditEvent) {
  return !quietAiEventPanelActions.has(event.action);
}

export function resolveAiEventPanelState(
  auditEvents: AuditEvent[],
  userRequestedOpen: boolean,
  userDismissed = false,
): AiEventPanelState {
  const triggerEvents = auditEvents.filter(isAiEventPanelTriggerEvent);

  return {
    isVisible: userRequestedOpen || (triggerEvents.length > 0 && !userDismissed),
    triggerCount: triggerEvents.length,
    latestEvent: triggerEvents[0],
  };
}

export function buildAiEventPanelContext(event?: AuditEvent): AiEventPanelContext {
  if (!event) {
    return {
      sourceLabel: '暂无触发',
      primaryActionLabel: '打开频道',
      primaryView: 'channels',
      rationale: '还没有新的 AI 或人工确认事件，面板仅作为手动查看入口。',
    };
  }

  if (event.action === 'channel.ai_intervened') {
    return {
      sourceLabel: '频道讨论',
      primaryActionLabel: '打开每日洞察',
      primaryView: 'channels',
      primarySmartLink: 'summary',
      rationale: 'AI 已从讨论中捕获新的关系、场景或模式线索，需要频道管理员在每日洞察中确认。',
    };
  }

  if (event.targetType === 'ActionItem') {
    return {
      sourceLabel: '行动队列',
      primaryActionLabel: '查看行动队列',
      primaryView: 'actions',
      rationale: '人工已经处理行动建议，下一步适合检查队列状态和风险等级。',
    };
  }

  if (event.targetType === 'KnowledgeCandidate' || event.targetType === 'WorkOrderLearningEntry') {
    return {
      sourceLabel: '知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'knowledge',
      rationale: '事件涉及候选知识或执行学习，适合检查是否进入外部知识库。',
    };
  }

  if (event.targetType === 'ChannelKnowledgePacket') {
    return {
      sourceLabel: '频道知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'channels',
      primarySmartLink: 'knowledge',
      rationale: '频道管理员已处理频道知识素材，适合继续检查权限、证据链和知识库同步候选。',
    };
  }

  if (event.targetType === 'ChannelIdeaCandidate') {
    return {
      sourceLabel: '频道 Idea 候选',
      primaryActionLabel: '查看 Idea 池',
      primaryView: 'ideas',
      rationale: '频道管理员已处理 Idea 候选，适合继续进行 AI 辅助调研论证和立项准备度评估。',
    };
  }

  if (event.targetType === 'IdeaResearchDossier') {
    return {
      sourceLabel: 'AI 调研论证',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: 'AI 已完成 Idea 调研论证，适合检查质量门并决定是否提交立项审批。',
    };
  }

  if (event.targetType === 'ProjectInitiationPackage') {
    return {
      sourceLabel: '立项流程',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: '事件涉及立项包审批状态，适合继续检查质量门和审批结果。',
    };
  }

  if (event.targetType === 'ProjectManagementConnectorJob' || event.targetType === 'ProjectManagementConnectorReceipt') {
    return {
      sourceLabel: '连接器作业',
      primaryActionLabel: '查看连接器作业',
      primaryView: 'jobs',
      rationale: '事件来自外部项目管理系统连接器，适合查看投递、重试和失败原因。',
    };
  }

  if (event.targetType === 'ProductionWorkOrder') {
    return {
      sourceLabel: '生产工单',
      primaryActionLabel: '查看生产工单',
      primaryView: 'workOrders',
      rationale: '事件来自生产工单状态变化，适合检查产物、审批和执行学习。',
    };
  }

  return {
    sourceLabel: 'AI 事件',
    primaryActionLabel: '查看上下文',
    primaryView: 'channels',
    rationale: '该事件需要回到相关业务上下文继续确认。',
  };
}

import type { AuditEvent, Channel, ChannelMember, ChannelWorkflowDraft } from './types';
import { compactAuditIdPart, uniqueStrings } from './workflowCommandTypes';

const compactDraftIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

export function buildChannelWorkflowDraftSave({
  actor,
  channel,
  existingDrafts,
  now = new Date(0).toISOString(),
  steps,
  trigger,
}: {
  actor: ChannelMember;
  channel: Channel;
  existingDrafts: ChannelWorkflowDraft[];
  now?: string;
  steps: string[];
  trigger: string;
}): { auditEvent: AuditEvent; draft: ChannelWorkflowDraft } {
  const normalizedSteps = uniqueStrings(steps.map((step) => step.trim()));
  const normalizedTrigger = trigger.trim() || '来自快捷方式';
  const sourceRefs = [`channel:${channel.id}`, `channel-member:${actor.id}`];
  const draftId = `workflow-draft-${channel.id}-${compactDraftIdPart(normalizedTrigger)}`;
  const existingDraft = existingDrafts.find((draft) => draft.id === draftId);
  const draft: ChannelWorkflowDraft = {
    id: draftId,
    actorId: actor.id,
    channelId: channel.id,
    createdAt: existingDraft?.createdAt ?? now,
    sourceRefs,
    status: 'draft',
    steps: normalizedSteps,
    title: `${channel.name} 工作流程草稿`,
    trigger: normalizedTrigger,
    updatedAt: now,
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-draft-saved-${draft.id}-${compactAuditIdPart(now)}`,
    action: 'channel_workflow.draft_saved',
    actor: actor.name,
    createdAt: now,
    metadata: {
      sourceRefs,
      stepCount: normalizedSteps.length,
      trigger: normalizedTrigger,
    },
    summary: `${actor.name}保存 ${channel.name} 工作流程草稿。`,
    targetId: draft.id,
    targetType: 'ChannelWorkflowDraft',
  };

  return { auditEvent, draft };
}

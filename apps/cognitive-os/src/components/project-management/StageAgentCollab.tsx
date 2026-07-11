import { useState } from 'react';

import { buildAgentRoleTemplates } from '../../domain/agentRoleSelectors';
import {
  stageAgentMonogram,
  stageAgentRoleClass,
  type ResolvedProjectStageAgent,
} from '../../domain/projectStageAgents';
import type { AgentRoleTemplate } from '../../domain/types';

/** 「在讨论区追问 AI」下游（复用工作台既有 focusedAiAssist，不新增 AI 引擎）。 */
export interface StageAgentDiscussionAction {
  disabled: boolean;
  disabledReason?: string;
  run?: () => void;
}

type StageAgentCardKind = 'primary' | 'support' | 'summoned';

const CARD_KIND_LABEL: Record<StageAgentCardKind, string> = {
  primary: '主理',
  support: '支援',
  summoned: '召唤',
};

/**
 * V2 · 内联召唤：把本环节的主理 / 支援 Agent 做成可操作的协作卡，并允许 @ 召唤任意 AgentHub 角色进本环节。
 * 每张卡展示角色身份 + 参与模式 + 产出物 + 本环节动作 + 🔒 自治边界；动作复用工作台既有的
 * 「在讨论区追问 AI」下游（onDraftProject*），不伪造任何角色专属的 AI 文本。
 */
export function StageAgentCollab({
  resolved,
  askInDiscussion,
}: {
  resolved: ResolvedProjectStageAgent;
  askInDiscussion: StageAgentDiscussionAction;
}) {
  const allRoles = buildAgentRoleTemplates();
  const [expanded, setExpanded] = useState(false);
  const [summonedIds, setSummonedIds] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  const summon = (roleId: string) => {
    setSummonedIds((current) => (current.includes(roleId) ? current : [...current, roleId]));
    setPickerOpen(false);
  };
  const dismiss = (roleId: string) => setSummonedIds((current) => current.filter((id) => id !== roleId));

  const assignedIds = [resolved.primary.id, resolved.support?.id].filter((id): id is string => Boolean(id));
  const activeSummoned = summonedIds
    .map((id) => allRoles.find((role) => role.id === id))
    .filter((role): role is AgentRoleTemplate => Boolean(role));
  const summonable = allRoles.filter(
    (role) => !assignedIds.includes(role.id) && !summonedIds.includes(role.id),
  );

  const cards: Array<{ role: AgentRoleTemplate; kind: StageAgentCardKind; mode: string; action: string }> = [
    {
      role: resolved.primary,
      kind: 'primary',
      mode: resolved.assignment.participationMode,
      action: resolved.assignment.linkedActionLabel,
    },
    ...(resolved.support
      ? [
          {
            role: resolved.support,
            kind: 'support' as const,
            mode: resolved.support.defaultMode,
            action: resolved.support.responsibility,
          },
        ]
      : []),
    ...activeSummoned.map((role) => ({
      role,
      kind: 'summoned' as const,
      mode: role.defaultMode,
      action: role.responsibility,
    })),
  ];

  return (
    <section
      aria-label="本环节 Agent 协作"
      className={expanded ? 'stage-agent-collab expanded' : 'stage-agent-collab collapsed'}
    >
      <button
        aria-expanded={expanded}
        className="sac-toggle"
        onClick={() => setExpanded((open) => !open)}
        type="button"
      >
        <span aria-hidden="true" className="sac-caret">
          {expanded ? '▾' : '▸'}
        </span>
        <span className="sac-title">本环节 Agent</span>
        <span aria-hidden="true" className={`sac-avatar-sm ${stageAgentRoleClass(resolved.primary.id)}`}>
          {stageAgentMonogram[resolved.primary.id] ?? 'AI'}
        </span>
        <span className="sac-toggle-name">{resolved.primary.name}</span>
        <span className="sac-count">{cards.length}</span>
      </button>

      {expanded ? (
        <>
      <div className="sac-cards">
        {cards.map(({ role, kind, mode, action }) => (
          <article
            aria-label={`${CARD_KIND_LABEL[kind]} Agent：${role.name}`}
            className="sac-card"
            key={`${kind}-${role.id}`}
          >
            <span aria-hidden="true" className={`sac-avatar ${stageAgentRoleClass(role.id)}`}>
              {stageAgentMonogram[role.id] ?? 'AI'}
            </span>
            <div className="sac-body">
              <div className="sac-line1">
                <span className="sac-name">{role.name}</span>
                <span className="sac-mode">{mode}</span>
                <span className={`sac-kind sac-kind-${kind}`}>{CARD_KIND_LABEL[kind]}</span>
                <span className="sac-output">产出 · {role.primaryOutput}</span>
              </div>
              <p className="sac-action">{action}</p>
              <p className="sac-boundary">🔒 {role.autonomyBoundary}</p>
            </div>
            <div className="sac-controls">
              <button
                className="sac-btn"
                disabled={askInDiscussion.disabled}
                onClick={askInDiscussion.run}
                title={askInDiscussion.disabledReason}
                type="button"
              >
                带入讨论区
              </button>
              {kind === 'summoned' ? (
                <button
                  aria-label={`收起召唤：${role.name}`}
                  className="sac-dismiss"
                  onClick={() => dismiss(role.id)}
                  type="button"
                >
                  ×
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <div className="sac-summon">
        <button
          aria-expanded={pickerOpen}
          className="sac-summon-toggle"
          disabled={summonable.length === 0}
          onClick={() => setPickerOpen((open) => !open)}
          type="button"
        >
          @ 召唤其他角色进本环节
        </button>
        {pickerOpen ? (
          <div aria-label="召唤 AgentHub 角色" className="sac-picker" role="menu">
            {summonable.map((role) => (
              <button
                className="sac-role-opt"
                key={role.id}
                onClick={() => summon(role.id)}
                role="menuitem"
                title={role.responsibility}
                type="button"
              >
                <span aria-hidden="true" className={`sac-avatar-sm ${stageAgentRoleClass(role.id)}`}>
                  {stageAgentMonogram[role.id] ?? 'AI'}
                </span>
                {role.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
        </>
      ) : null}
    </section>
  );
}

import type { RiskLevel } from './types';

export type ChannelWorkflowCommandId = 'signal' | 'idea' | 'research' | 'decision' | 'experiment';

export interface ChannelWorkflowCommandDefinition {
  id: ChannelWorkflowCommandId;
  label: string;
  readySummary: (payload: string) => string;
  riskLevel: RiskLevel;
  slash: `/${ChannelWorkflowCommandId}`;
  target: string;
  waitingSummary: string;
}

export interface ParsedChannelWorkflowCommand {
  definition: ChannelWorkflowCommandDefinition;
  payload: string;
  rawInput: string;
}

export interface ChannelWorkflowCommandPreview {
  commandId: ChannelWorkflowCommandId;
  isReady: boolean;
  label: string;
  payload: string;
  riskLevel: RiskLevel;
  slash: `/${ChannelWorkflowCommandId}`;
  summary: string;
  target: string;
}

export const channelWorkflowCommandRegistry: ChannelWorkflowCommandDefinition[] = [
  {
    id: 'signal',
    label: '标记为信号',
    readySummary: (payload) => `将“${payload}”标记为频道信号，进入机会雷达候选证据。`,
    riskLevel: 'L1',
    slash: '/signal',
    target: '频道信号',
    waitingSummary: '输入信号内容后，将生成频道信号预览。',
  },
  {
    id: 'idea',
    label: '生成 Idea',
    readySummary: (payload) => `将“${payload}”作为 Idea 候选，等待频道管理员确认。`,
    riskLevel: 'L1',
    slash: '/idea',
    target: 'Idea 候选',
    waitingSummary: '输入机会描述后，将生成 Idea 候选预览。',
  },
  {
    id: 'research',
    label: '发起调研',
    readySummary: (payload) => `围绕“${payload}”生成 AI 调研任务，进入行动队列预览。`,
    riskLevel: 'L2',
    slash: '/research',
    target: 'AI 调研任务',
    waitingSummary: '输入研究问题后，将生成 AI 调研任务预览。',
  },
  {
    id: 'decision',
    label: '记录决策',
    readySummary: (payload) => `将“${payload}”记录为频道决策，并可沉淀到 Canvas。`,
    riskLevel: 'L2',
    slash: '/decision',
    target: '频道决策',
    waitingSummary: '输入决策内容后，将生成频道决策预览。',
  },
  {
    id: 'experiment',
    label: '设计实验',
    readySummary: (payload) => `将“${payload}”转为验证实验草案，后续可写入 Lists。`,
    riskLevel: 'L2',
    slash: '/experiment',
    target: '验证实验',
    waitingSummary: '输入实验假设后，将生成验证实验预览。',
  },
];

const commandBySlash = new Map(channelWorkflowCommandRegistry.map((definition) => [definition.slash, definition]));

export function parseChannelWorkflowCommand(input: string): ParsedChannelWorkflowCommand | undefined {
  const trimmedInput = input.trimStart();
  const match = trimmedInput.match(/^\/([a-z]+)(?:\s+([\s\S]*))?$/i);
  if (!match) {
    return undefined;
  }

  const slash = `/${match[1].toLowerCase()}` as `/${ChannelWorkflowCommandId}`;
  const definition = commandBySlash.get(slash);
  if (!definition) {
    return undefined;
  }

  return {
    definition,
    payload: (match[2] ?? '').trim(),
    rawInput: input,
  };
}

export function buildChannelWorkflowCommandPreview(input: string): ChannelWorkflowCommandPreview | undefined {
  const parsed = parseChannelWorkflowCommand(input);
  if (!parsed) {
    return undefined;
  }

  return {
    commandId: parsed.definition.id,
    isReady: parsed.payload.length > 0,
    label: parsed.definition.label,
    payload: parsed.payload,
    riskLevel: parsed.definition.riskLevel,
    slash: parsed.definition.slash,
    summary:
      parsed.payload.length > 0
        ? parsed.definition.readySummary(parsed.payload)
        : parsed.definition.waitingSummary,
    target: parsed.definition.target,
  };
}

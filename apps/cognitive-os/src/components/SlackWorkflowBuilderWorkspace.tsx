import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hash,
  History,
  LayoutDashboard,
  Link2,
  MessageSquare,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Send,
  Smile,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { DragEvent } from 'react';
import { buildChannelWorkflowSchedulePreviewTicks } from '../domain/channelWorkflowDrafts';
import type {
  AgentRuntimeRun,
  AuditEvent,
  ChannelWorkflowDraft,
  ChannelWorkflowHolidayCalendar,
  ChannelMember,
  ChannelWorkflowRun,
  ChannelWorkflowRunStepStatus,
  ChannelWorkflowRunStatus,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowScope,
  ChannelWorkflowScopeKind,
  ChannelWorkflowStepDetail,
  ChannelWorkflowStepJumpTargetResolution,
} from '../domain/types';
import type {
  WorkflowGenerationCandidate,
  WorkflowGenerationRiskSummary,
  WorkflowGenerationValidationIssue,
} from '../domain/workflowGeneration';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

const PersonalAgentBuilderView = lazy(() =>
  import('./PersonalAgentBuilderView').then((module) => ({ default: module.PersonalAgentBuilderView })),
);
const SignalHubWorkflowDashboard = lazy(() =>
  import('./SignalHubWorkflowDashboard').then((module) => ({ default: module.SignalHubWorkflowDashboard })),
);

const workflowBuilderTriggerOptions = [
  '从链接启动',
  'Webhook 传入',
  '按时间表',
  'List 项更新',
  '消息发布',
  '成员加入频道',
  '当有人使用表情回应',
];

type WorkflowBuilderModal =
  | 'template-library'
  | 'trigger-picker'
  | 'workflow-generation'
  | 'webhook-trigger'
  | 'schedule-trigger'
  | 'step-picker'
  | 'send-message-step'
  | 'form-step'
  | 'rewrite-form-field-step'
  | 'branch-step'
  | 'jump-step'
  | 'agent-step'
  | 'publish-review'
  | 'form-response'
  | 'agent-checkpoint'
  | 'agent-evaluation'
  | 'test-run'
  | null;
type WorkflowBuilderView = 'workflow' | 'activity' | 'dashboard';
type WorkflowActivityFilter = ChannelWorkflowRunStatus | 'all';
type WorkflowActivitySourceFilter = 'all' | 'ai' | 'manual' | 'template';
type WorkflowFormResponseDraft = Record<string, string>;
type WorkflowBuilderConnectorStepType = 'jira_project_issue';
type WorkflowBuilderHolidayCalendar = ChannelWorkflowHolidayCalendar | 'none';
type WorkflowTemplateTab = 'recommended' | 'triggers' | 'impact';
type WorkflowTestRunTab = 'scenario' | 'variables' | 'impact';
type WorkflowGenerationCandidatePreview = WorkflowGenerationCandidate & {
  riskSummary?: WorkflowGenerationRiskSummary;
  validationIssues?: WorkflowGenerationValidationIssue[];
};
type WorkflowBuilderSourceContext =
  | {
      candidate: WorkflowGenerationCandidatePreview;
      kind: 'candidate';
      mode: 'edit';
    }
  | {
      draft: Pick<ChannelWorkflowDraft, 'id' | 'scope' | 'sourceRefs' | 'status' | 'title' | 'trigger'>;
      kind: 'draft';
      mode: 'duplicate' | 'edit';
    };
interface WorkflowPublishChecklistItem {
  actionLabel?: string;
  detail: string;
  id: string;
  onAction?: () => void;
  reviewer: string;
  severity: 'attention' | 'blocking' | 'ready';
  status: string;
  title: string;
}
const createWorkflowPublishChecklistItem = (item: WorkflowPublishChecklistItem) => item;
const hasBlockingWorkflowGenerationIssues = (candidate?: WorkflowGenerationCandidatePreview | null) =>
  Boolean(candidate?.validationIssues?.some((issue) => issue.severity === 'error'));
type WorkflowBuilderAgentStepType = Extract<
  ChannelWorkflowStepDetail['type'],
  | 'context_injector'
  | 'agent_caller'
  | 'human_checkpoint'
  | 'output_router'
  | 'external_action_request'
  | 'evaluation_collector'
>;
type WorkflowBuilderScheduleFrequency = ChannelWorkflowScheduleConfig['frequency'];

interface WorkflowBuilderStepRow {
  agentStepType?: WorkflowBuilderAgentStepType;
  category: string;
  connectorStepType?: WorkflowBuilderConnectorStepType;
  description: string;
  icon: LucideIcon;
  label: string;
}

interface WorkflowBuilderTemplateContext {
  channelId: string;
  channelName: string;
}

interface WorkflowBuilderTemplateDraft {
  schedule?: ChannelWorkflowScheduleConfig;
  sourceRefs: string[];
  stepDetails: ChannelWorkflowStepDetail[];
  steps: string[];
  title: string;
  trigger: string;
}

interface WorkflowBuilderTemplatePreset {
  buildDraft: (context: WorkflowBuilderTemplateContext) => WorkflowBuilderTemplateDraft;
  category: string;
  description: string;
  id: string;
  impact: string;
  label: string;
  riskLevel: string;
  steps: string[];
  trigger: string;
}

const workflowBuilderMessageVariables = [
  { label: '频道名称', value: 'channel_name' },
  { label: '触发用户', value: 'trigger_user' },
  { label: '工作流链接', value: 'workflow_link' },
] as const;

const workflowBuilderTriggerMessageVariables: Record<string, Array<{ label: string; value: string }>> = {
  'Webhook 传入': [
    { label: 'Webhook 来源', value: 'webhook.source' },
    { label: '触发优先级', value: 'trigger.priority' },
  ],
  'List 项更新': [
    { label: 'List 项标题', value: 'event.list_item_title' },
    { label: 'List 项状态', value: 'event.status' },
    { label: '变更字段', value: 'event.changed_field_ids' },
  ],
  '消息发布': [
    { label: '消息正文', value: 'event.message_text' },
    { label: '消息作者', value: 'event.message_author_name' },
    { label: '消息 ID', value: 'event.message_id' },
  ],
  '成员加入频道': [
    { label: '成员名称', value: 'event.member_name' },
    { label: '成员角色', value: 'event.member_role' },
  ],
  '当有人使用表情回应': [
    { label: '原消息正文', value: 'event.message_text' },
    { label: '回应人', value: 'event.reactor_name' },
    { label: '表情名称', value: 'event.reaction_label' },
  ],
};

const workflowBuilderAgentMessageVariables = [
  { label: 'Agent 输出摘要', value: 'agent.output_summary' },
  { label: 'Agent 运行 ID', value: 'agent.run_id' },
  { label: 'Agent 名称', value: 'agent.actor' },
  { label: 'Agent 状态', value: 'agent.status' },
] as const;

const workflowBuilderCheckpointMessageVariables = [
  { label: 'Checkpoint 决策', value: 'checkpoint.decision' },
  { label: 'Checkpoint 备注', value: 'checkpoint.comment' },
  { label: '审核人', value: 'checkpoint.reviewer' },
  { label: '选中动作', value: 'checkpoint.selected_action_ids' },
] as const;

const workflowBuilderExternalReceiptMessageVariables = [
  { label: '外部回执状态', value: 'external.status' },
  { label: '外部目标系统', value: 'external.target_system' },
  { label: '外部操作', value: 'external.operation' },
  { label: '外部记录 ID', value: 'external.record_id' },
  { label: '外部回执摘要', value: 'external.result_summary' },
  { label: '外部记录链接', value: 'external.url' },
  { label: '外部回执 ID', value: 'external.receipt_id' },
] as const;

const workflowBuilderAgentManagementReceiptMessageVariables = [
  { label: 'Agent 管理回执状态', value: 'agent_management.status' },
  { label: 'Agent 管理提案 ID', value: 'agent_management.proposal_id' },
  { label: 'Agent 管理回执摘要', value: 'agent_management.result_summary' },
  { label: 'Agent 管理记录链接', value: 'agent_management.url' },
  { label: 'Agent 管理回执 ID', value: 'agent_management.receipt_id' },
] as const;

const workflowBuilderScheduleFrequencyLabels: Record<WorkflowBuilderScheduleFrequency, string> = {
  cron: 'Cron',
  daily: '每天',
  hourly: '每小时',
  monthly: '每月',
  once: '仅一次',
  weekly: '每周',
  yearly: '每年',
};
const workflowBuilderHolidayCalendarLabels: Record<ChannelWorkflowHolidayCalendar, string> = {
  cn_fixed_holidays: '中国固定节假日',
  us_fixed_holidays: '美国固定节假日',
};
const workflowBuilderHolidayCalendarOptions: Array<{ label: string; value: WorkflowBuilderHolidayCalendar }> = [
  { label: '不跳过节假日', value: 'none' },
  { label: workflowBuilderHolidayCalendarLabels.cn_fixed_holidays, value: 'cn_fixed_holidays' },
  { label: workflowBuilderHolidayCalendarLabels.us_fixed_holidays, value: 'us_fixed_holidays' },
];
const workflowBuilderDefaultNestedBranch = {
  condition: {
    operator: 'equals' as const,
    value: 'yes',
    variableRef: 'approval.required',
  },
  elseStepLabels: ['直接发送高优先级提醒'],
  id: 'nested-branch-approval',
  label: '判断是否需要负责人确认',
  parentPath: 'then' as const,
  thenStepLabels: ['请求负责人确认'],
};

const workflowBuilderScheduleWeekdays = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
] as const;

const getDefaultWorkflowScheduleDate = () => new Date().toISOString().slice(0, 10);

interface WorkflowBuilderScheduleStateDraft {
  calendarMonth: string;
  config?: ChannelWorkflowScheduleConfig;
  cronExpression: string;
  date: string;
  daysOfWeek: string[];
  endDate: string;
  frequency: WorkflowBuilderScheduleFrequency;
  holidayCalendar: WorkflowBuilderHolidayCalendar;
  holidayCalendarSourceRef: string;
  occurrenceCount: string;
  skipDate: string;
  skipDates: string[];
  time: string;
  timezone: string;
  weekOfMonth: string;
}

const buildWorkflowBuilderScheduleStateDraft = (
  schedule?: ChannelWorkflowScheduleConfig,
): WorkflowBuilderScheduleStateDraft => {
  if (!schedule) {
    const defaultDate = getDefaultWorkflowScheduleDate();

    return {
      calendarMonth: defaultDate,
      config: undefined,
      cronExpression: '0 9 * * 1-5',
      date: defaultDate,
      daysOfWeek: [],
      endDate: '',
      frequency: 'daily',
      holidayCalendar: 'none',
      holidayCalendarSourceRef: '',
      occurrenceCount: '',
      skipDate: '',
      skipDates: [],
      time: '09:00',
      timezone: 'Asia/Shanghai',
      weekOfMonth: '1',
    };
  }

  const startAt = new Date(schedule.startAt);
  const parsedStartAt = Number.isNaN(startAt.getTime())
    ? new Date(`${getDefaultWorkflowScheduleDate()}T09:00:00.000Z`)
    : startAt;
  const endAt = schedule.endAt ? new Date(schedule.endAt) : undefined;
  const parsedEndAt = endAt && !Number.isNaN(endAt.getTime()) ? endAt : undefined;
  const scheduleDate = parsedStartAt.toISOString().slice(0, 10);

  return {
    calendarMonth: scheduleDate,
    config: schedule,
    cronExpression: schedule.cronExpression ?? '0 9 * * 1-5',
    date: scheduleDate,
    daysOfWeek: schedule.daysOfWeek?.map((day) => String(day)) ?? [],
    endDate: parsedEndAt ? parsedEndAt.toISOString().slice(0, 10) : '',
    frequency: schedule.frequency,
    holidayCalendar: schedule.holidayCalendar ?? 'none',
    holidayCalendarSourceRef: schedule.holidayCalendarSourceRef ?? '',
    occurrenceCount: schedule.occurrenceCount ? String(schedule.occurrenceCount) : '',
    skipDate: '',
    skipDates: schedule.skipDates ?? [],
    time: parsedStartAt.toISOString().slice(11, 16),
    timezone: schedule.timezone || 'Asia/Shanghai',
    weekOfMonth: schedule.weekOfMonth ? String(schedule.weekOfMonth) : '1',
  };
};

const workflowBuilderTemplatePresets: WorkflowBuilderTemplatePreset[] = [
  {
    id: 'daily-channel-summary',
    category: '频道运营',
    label: '每日频道摘要',
    description: '每天固定时间汇总频道高价值消息，并把摘要发回频道。',
    trigger: '按时间表',
    steps: ['筛选频道消息', '向频道发送消息'],
    impact: '适合日常销售、客户成功、项目频道的低风险摘要。',
    riskLevel: 'L1',
    buildDraft: ({ channelId }: WorkflowBuilderTemplateContext) => ({
      schedule: {
        frequency: 'daily',
        interval: 1,
        startAt: new Date(`${getDefaultWorkflowScheduleDate()}T09:00:00.000Z`).toISOString(),
        timezone: 'Asia/Shanghai',
      },
      sourceRefs: [`channel:${channelId}`, 'workflow-template:daily-channel-summary'],
      stepDetails: [
        {
          config: {
            message: '每日频道摘要：{{event.message_text}}',
            sourceRefs: [`channel:${channelId}`],
            variables: ['event.message_text'],
          },
          id: 'template-daily-channel-summary-send-message',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日频道摘要',
      trigger: '按时间表',
    }),
  },
  {
    id: 'webhook-approval-intake',
    category: '外部接入',
    label: 'Webhook 审批入口',
    description: '接收外部扫描器或业务系统事件，先由负责人确认，再发频道提醒。',
    trigger: 'Webhook 传入',
    steps: ['解析 Webhook', '负责人审批', '向频道发送消息'],
    impact: '适合外部事件进入 SignalHub 前的人工确认场景。',
    riskLevel: 'L2',
    buildDraft: ({ channelId }: WorkflowBuilderTemplateContext) => ({
      sourceRefs: [`channel:${channelId}`, 'workflow-template:webhook-approval-intake'],
      stepDetails: [
        {
          config: {
            checkpoint: {
              checkpointReason: '确认外部事件是否可以进入频道工作流。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'channel_admin',
            },
            riskLevel: 'L2',
            sourceRefs: [`channel:${channelId}`],
          },
          id: 'template-webhook-approval-checkpoint',
          label: '负责人审批',
          type: 'human_checkpoint',
        },
        {
          config: {
            message: 'Webhook 事件已确认：{{webhook.source}} · {{trigger.priority}}',
            sourceRefs: [`channel:${channelId}`],
            variables: ['webhook.source', 'trigger.priority'],
          },
          id: 'template-webhook-approval-send-message',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['解析 Webhook', '负责人审批', '向频道发送消息'],
      title: 'Webhook 审批入口',
      trigger: 'Webhook 传入',
    }),
  },
  {
    id: 'list-change-alert',
    category: 'Lists',
    label: 'List 变更提醒',
    description: 'List 项更新后读取变更字段，并向频道发送紧凑提醒。',
    trigger: 'List 项更新',
    steps: ['读取 List 项', '向频道发送消息'],
    impact: '适合字段状态、负责人、优先级等轻量变更提醒。',
    riskLevel: 'L1',
    buildDraft: ({ channelId, channelName }: WorkflowBuilderTemplateContext) => ({
      sourceRefs: [`channel:${channelId}`, 'workflow-template:list-change-alert'],
      stepDetails: [
        {
          config: {
            message: `#${channelName} List 更新：{{event.list_item_title}} · {{event.status}}`,
            sourceRefs: [`channel:${channelId}`],
            variables: ['event.list_item_title', 'event.status', 'event.changed_field_ids'],
          },
          id: 'template-list-change-alert-send-message',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['读取 List 项', '向频道发送消息'],
      title: 'List 变更提醒',
      trigger: 'List 项更新',
    }),
  },
];

const getWorkflowDraftSourceTrace = (draft?: Pick<ChannelWorkflowDraft, 'sourceRefs'>) => {
  const sourceRefs = draft?.sourceRefs ?? [];
  const templateRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-template:'));
  const generationRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-generation:'));
  const manualRef = sourceRefs.find((sourceRef) => sourceRef.startsWith('channel-member:'));

  if (templateRef) {
    const templateId = templateRef.replace('workflow-template:', '');
    const template = workflowBuilderTemplatePresets.find((preset) => preset.id === templateId);

    return {
      detail: template?.label ?? templateId,
      kind: 'template' as const,
      label: '模板',
      sourceRef: templateRef,
      sourceRefs,
    };
  }

  if (generationRef) {
    return {
      detail: generationRef.replace('workflow-generation:', ''),
      kind: 'ai' as const,
      label: 'AI 候选',
      sourceRef: generationRef,
      sourceRefs,
    };
  }

  return {
    detail: manualRef ?? '本地构建器',
    kind: 'manual' as const,
    label: '手工草稿',
    sourceRef: manualRef,
    sourceRefs,
  };
};

const workflowScheduleCalendarWeekdays = ['日', '一', '二', '三', '四', '五', '六'] as const;

const buildWorkflowScheduleCalendarCells = (value: string) => {
  const fallbackDate = getDefaultWorkflowScheduleDate();
  const anchor = new Date(`${value || fallbackDate}T00:00:00.000Z`);
  const monthAnchor = Number.isNaN(anchor.getTime())
    ? new Date(`${fallbackDate}T00:00:00.000Z`)
    : anchor;
  const year = monthAnchor.getUTCFullYear();
  const month = monthAnchor.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const leadingBlankCount = firstDay.getUTCDay();
  const monthLabel = `${year}-${String(month + 1).padStart(2, '0')}`;
  const dates = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;

    return `${monthLabel}-${String(day).padStart(2, '0')}`;
  });

  return {
    cells: [...Array.from({ length: leadingBlankCount }, () => ''), ...dates],
    monthLabel,
  };
};

const shiftWorkflowScheduleCalendarMonthValue = (value: string, offset: number) => {
  const fallbackDate = getDefaultWorkflowScheduleDate();
  const anchor = new Date(`${value || fallbackDate}T00:00:00.000Z`);
  const monthAnchor = Number.isNaN(anchor.getTime())
    ? new Date(`${fallbackDate}T00:00:00.000Z`)
    : anchor;

  return new Date(Date.UTC(monthAnchor.getUTCFullYear(), monthAnchor.getUTCMonth() + offset, 1))
    .toISOString()
    .slice(0, 10);
};

const formatWorkflowSchedulePreviewTick = (value: string) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : `${date.toISOString().slice(0, 10)} ${date.toISOString().slice(11, 16)}`;
};

const workflowBuilderTriggerRows = [
  {
    category: 'Slack',
    label: '从链接启动',
    value: '从链接启动',
    description: '在 Slack 中展示 Start Workflow 按钮，成员点击后启动。',
    icon: Link2,
  },
  {
    category: '外部',
    label: '从 webhook',
    value: 'Webhook 传入',
    description: '从外部系统事件接收数据并启动工作流程。',
    icon: Workflow,
  },
  {
    category: '日程',
    label: '按时间表',
    value: '按时间表',
    description: '按固定日期、时间或重复周期自动运行。',
    icon: CalendarClock,
  },
  {
    category: 'Lists',
    label: '当 List 项更新',
    value: 'List 项更新',
    description: '当频道 List 中任意条目或指定字段更新时启动。',
    icon: Hash,
  },
  {
    category: '频道事件',
    label: '当消息发布',
    value: '消息发布',
    description: '频道中出现匹配关键词的新消息时启动。',
    icon: MessageSquare,
  },
  {
    category: '频道事件',
    label: '当有人加入频道',
    value: '成员加入频道',
    description: '每次有人加入指定频道时启动。',
    icon: Plus,
  },
  {
    category: '频道事件',
    label: '当有人使用表情回应',
    value: '当有人使用表情回应',
    description: '指定频道消息出现指定 emoji reaction 时启动。',
    icon: Smile,
  },
] as const;

const workflowBuilderStepRows: WorkflowBuilderStepRow[] = [
  {
    category: '消息',
    label: '向频道发送消息',
    description: '将格式化消息发送到当前频道或指定对话。',
    icon: Send,
  },
  {
    category: '探索',
    label: '在表单中收集信息',
    description: '像 Slack 表单步骤一样收集结构化输入。',
    icon: FileText,
  },
  {
    category: 'SignalHub',
    label: '更新 List 项',
    description: '保留现有 List 能力，把自动化结果写入表格列表。',
    icon: CheckCircle2,
  },
  {
    category: 'SignalHub',
    label: '写入画板',
    description: '把摘要、证据或机会片段插入频道 Canvas。',
    icon: Hash,
  },
  {
    category: '审批',
    label: '请求审批',
    description: '生成决策草案并等待负责人确认。',
    icon: MessageSquare,
  },
  {
    category: '工具',
    label: '添加分支',
    description: '像 Slack Workflow Builder 一样配置 Only continue if 条件分支。',
    icon: Workflow,
  },
  {
    category: '工具',
    label: '跳转到指定步骤',
    description: '按条件跳到流程中的指定步骤，向前跳时会跳过中间动作。',
    icon: Workflow,
  },
  {
    category: '工具',
    label: '改写表单字段',
    description: '在步骤执行后按条件把某个表单字段改写为指定值。',
    icon: FileText,
  },
  {
    category: '连接器',
    connectorStepType: 'jira_project_issue',
    label: '发送到 Jira',
    description: '把工作流输出提交到项目管理连接器，并等待外部回执。',
    icon: Link2,
  },
  {
    agentStepType: 'context_injector',
    category: 'Agent',
    label: '选择上下文',
    description: '把频道、消息、Canvas 和 List 引用冻结为后续 Agent 输入。',
    icon: Search,
  },
  {
    agentStepType: 'agent_caller',
    category: 'Agent',
    label: '调用 Agent',
    description: '通过受控 Agent Runtime 生成可审阅输出。',
    icon: Zap,
  },
  {
    agentStepType: 'human_checkpoint',
    category: 'Agent',
    label: '人工确认',
    description: '暂停工作流，等待负责人审批或要求修改。',
    icon: CheckCircle2,
  },
  {
    agentStepType: 'output_router',
    category: 'Agent',
    label: '路由输出',
    description: '把已确认输出写入消息、Canvas、List 或机会草稿。',
    icon: Workflow,
  },
  {
    agentStepType: 'external_action_request',
    category: 'Agent',
    label: '提交外部动作',
    description: '把动作意图提交到 OntoCore、DeliveryHub 或连接器并等待回执。',
    icon: Link2,
  },
  {
    agentStepType: 'evaluation_collector',
    category: 'Agent',
    label: '收集 Agent 评价',
    description: '记录本次 Agent 输出评价、推荐和改进建议。',
    icon: Smile,
  },
];

const workflowActivityFilters: WorkflowActivityFilter[] = [
  'all',
  'complete',
  'in_progress',
  'workflow_error',
  'canceled',
  'awaiting_user_action',
];
const workflowActivitySourceFilters: Array<{ id: WorkflowActivitySourceFilter; label: string }> = [
  { id: 'all', label: '全部来源' },
  { id: 'template', label: '模板' },
  { id: 'ai', label: 'AI 候选' },
  { id: 'manual', label: '手工' },
];

const workflowRunStatusLabels: Record<WorkflowActivityFilter, string> = {
  all: '全部',
  complete: '完成',
  in_progress: '运行中',
  workflow_error: '工作流错误',
  canceled: '已取消',
  awaiting_user_action: '等待人工操作',
};

const workflowRunStepStatusLabels: Record<ChannelWorkflowRunStepStatus, string> = {
  awaiting_user_action: '等待人工',
  blocked: '阻塞',
  canceled: '取消',
  complete: '完成',
  in_progress: '运行中',
  pending: '待执行',
  skipped: '跳过',
  waiting_external_receipt: '等待回执',
  workflow_error: '错误',
};

const workflowAgentEvaluationRatingLabels: Record<string, string> = {
  useful: '有用',
  incorrect: '错误',
  incomplete: '不完整',
  unsafe: '不安全',
  reusable: '可复用',
};

const workflowRuntimeStepTypes = new Set<ChannelWorkflowStepDetail['type']>([
  'agent_caller',
  'human_checkpoint',
  'output_router',
  'external_action_request',
  'evaluation_collector',
]);

const workflowScopeOptions: Array<{
  detail: string;
  kind: ChannelWorkflowScopeKind;
  label: string;
}> = [
  {
    detail: '只在个人频道内生效，不需要管理员审批',
    kind: 'personal',
    label: '个人私有',
  },
  {
    detail: '只在当前频道内生效，需要频道管理员审批',
    kind: 'channel',
    label: '当前频道',
  },
  {
    detail: '跨多个频道或工作区公开生效，需要超级管理员审批',
    kind: 'public',
    label: '公开跨频道',
  },
];

const getWorkflowTestRunStatus = (draft: ChannelWorkflowDraft): ChannelWorkflowRunStatus =>
  draft.testRunSummary?.dryRunStatus ??
  (draft.stepDetails?.some((step) => workflowRuntimeStepTypes.has(step.type)) ? 'in_progress' : 'complete');

const buildWorkflowTestRunDefaultVariables = (draft: ChannelWorkflowDraft): Record<string, string> => {
  if (draft.trigger === '按时间表') {
    return { scheduledAt: draft.schedule?.startAt ?? new Date().toISOString() };
  }

  if (draft.trigger === 'Webhook 传入') {
    return { 'trigger.priority': 'high', 'webhook.source': 'manual-test' };
  }

  if (draft.trigger === '消息发布') {
    return { 'event.message_id': 'message-test-run', 'event.message_text': '测试消息' };
  }

  if (draft.trigger === 'List 项更新') {
    return { 'event.list_item_status': 'updated', 'event.list_item_title': '测试 List 项' };
  }

  if (draft.trigger === '成员加入频道') {
    return { 'event.member_name': '测试成员' };
  }

  if (draft.trigger === '当有人使用表情回应') {
    return { 'event.reaction_label': 'eyes' };
  }

  return { workflow_link: 'test-run' };
};

const normalizeWorkflowTestRunVariables = (variables: Record<string, string>) =>
  Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));

const isWorkflowDraftRunnable = (draft?: ChannelWorkflowDraft) =>
  draft?.status === 'published' && draft.approval?.status !== 'pending' && draft.approval?.status !== 'rejected';

const parseWorkflowReadChannelIds = (value: string) =>
  Array.from(
    new Set(
      value
        .split(/[\s,，]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );

const activeHumanWorkflowMembers = (members: ChannelMember[]) =>
  members.filter(
    (member) =>
      member.kind === 'human' &&
      member.invitationStatus !== 'pending' &&
      member.invitationStatus !== 'rejected' &&
      member.invitationStatus !== 'expired',
  );

const toggleWorkflowActorId = (actorIds: string[], actorId: string) =>
  actorIds.includes(actorId) ? actorIds.filter((item) => item !== actorId) : [...actorIds, actorId];

const workflowExecutionPermissionsFromActorIds = (actorIds: string[]) =>
  actorIds.length > 0 ? { allowedActorIds: actorIds } : undefined;

const workflowStepExecutionActorIdsFromDetails = (stepDetails: ChannelWorkflowStepDetail[]) =>
  Object.fromEntries(
    stepDetails.flatMap((step) =>
      step.config.executionPermissions?.allowedActorIds.length
        ? [[step.id, step.config.executionPermissions.allowedActorIds]]
        : [],
    ),
  );
const moveWorkflowBuilderItem = <T,>(items: T[], sourceIndex: number, targetIndex: number) => {
  if (
    sourceIndex === targetIndex ||
    sourceIndex < 0 ||
    targetIndex < 0 ||
    sourceIndex >= items.length ||
    targetIndex >= items.length
  ) {
    return items;
  }

  const nextItems = [...items];
  const [movedItem] = nextItems.splice(sourceIndex, 1);
  nextItems.splice(targetIndex, 0, movedItem);
  return nextItems;
};

const isWorkflowGenerationCandidatePreview = (
  value: ChannelWorkflowDraft | WorkflowGenerationCandidatePreview,
): value is WorkflowGenerationCandidatePreview => 'modelRunId' in value && 'prompt' in value;

interface SlackWorkflowBuilderWorkspaceProps {
  activeCanvasCount: number;
  activeListCount: number;
  agentRuntimeRuns?: AgentRuntimeRun[];
  auditEvents?: AuditEvent[];
  channelId: string;
  channelMembers?: ChannelMember[];
  channelName: string;
  currentActorId?: string;
  initialWorkflowDraftId?: string;
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
  onClose?: () => void;
  onDecideCheckpoint?: (
    runId: string,
    checkpointId: string,
    input: {
      comment?: string;
      decision: 'approved' | 'needs_changes' | 'rejected';
      editedPayloadRefs?: string[];
      selectedActionSuggestionIds?: string[];
    },
  ) => Promise<void> | void;
  onCollectAgentEvaluation?: (
    runId: string,
    input: {
      agentRunId: string;
      critique?: string;
      improvementSuggestion?: string;
      rating?: string;
      recommendation?: string;
    },
  ) => Promise<void> | void;
  onRecordRun?: (
    draftId: string,
    status?: ChannelWorkflowRunStatus,
    inputVariables?: Record<string, string>,
  ) => Promise<void> | void;
  onGenerateWorkflowCandidate?: (input: {
    prompt: string;
    sourceRefs: string[];
  }) => Promise<WorkflowGenerationCandidatePreview> | WorkflowGenerationCandidatePreview;
  onRetryRun?: (runId: string) => Promise<void> | void;
  onRunWorkflowLink?: (draftId: string) => Promise<void> | void;
  onRunAgentStep?: (runId: string, stepId: string) => Promise<void> | void;
  onSubmitFormResponse?: (
    runId: string,
    input: {
      answers: Array<{
        questionId: string;
        value: string;
      }>;
      stepId?: string;
    },
  ) => Promise<void> | void;
  onSaveDraft?: (draft: {
    status?: ChannelWorkflowDraft['status'];
    executionPermissions?: ChannelWorkflowDraft['executionPermissions'];
    schedule?: ChannelWorkflowScheduleConfig;
    scope?: ChannelWorkflowScope;
    sourceRefs?: string[];
    stepDetails?: ChannelWorkflowStepDetail[];
    steps: string[];
    title?: string;
    trigger: string;
  }) => Promise<void> | void;
}

export function SlackWorkflowBuilderWorkspace({
  activeCanvasCount,
  activeListCount,
  agentRuntimeRuns = [],
  auditEvents = [],
  channelId,
  channelMembers = [],
  channelName,
  currentActorId,
  initialWorkflowDraftId,
  workflowDrafts = [],
  workflowOutboxItems = [],
  workflowRuns = [],
  onClose,
  onCollectAgentEvaluation,
  onDecideCheckpoint,
  onGenerateWorkflowCandidate,
  onRecordRun,
  onRetryRun,
  onRunWorkflowLink,
  onRunAgentStep,
  onSubmitFormResponse,
  onSaveDraft,
}: SlackWorkflowBuilderWorkspaceProps) {
  const initialWorkflowDraft = initialWorkflowDraftId
    ? workflowDrafts.find((draft) => draft.id === initialWorkflowDraftId)
    : undefined;
  const initialWorkflowStepDetails = initialWorkflowDraft?.stepDetails ?? [];
  const initialWorkflowScheduleState = buildWorkflowBuilderScheduleStateDraft(initialWorkflowDraft?.schedule);
  const [activeWorkflowBuilderView, setActiveWorkflowBuilderView] = useState<WorkflowBuilderView>('workflow');
  const [workflowBuilderTitle, setWorkflowBuilderTitle] = useState(
    initialWorkflowDraft?.title ?? `${channelName} 工作流程草稿`,
  );
  const [selectedWorkflowBuilderTrigger, setSelectedWorkflowBuilderTrigger] = useState(
    initialWorkflowDraft?.trigger ?? workflowBuilderTriggerOptions[0],
  );
  const [workflowBuilderScopeKind, setWorkflowBuilderScopeKind] = useState<ChannelWorkflowScopeKind>(
    initialWorkflowDraft?.scope?.kind ?? 'channel',
  );
  const [workflowBuilderReadChannelIdsDraft, setWorkflowBuilderReadChannelIdsDraft] = useState(
    initialWorkflowDraft?.scope?.readChannelIds.join(' ') ?? '',
  );
  const [workflowBuilderSteps, setWorkflowBuilderSteps] = useState(
    initialWorkflowDraft?.steps ?? ['筛选频道消息', '写入审批队列'],
  );
  const [workflowBuilderStepDetails, setWorkflowBuilderStepDetails] =
    useState<ChannelWorkflowStepDetail[]>(initialWorkflowStepDetails);
  const [draggedWorkflowStepIndex, setDraggedWorkflowStepIndex] = useState<number | null>(null);
  const [workflowStepDragOverIndex, setWorkflowStepDragOverIndex] = useState<number | null>(null);
  const [workflowStepReorderStatus, setWorkflowStepReorderStatus] = useState('');
  const [workflowBuilderExecutionActorIds, setWorkflowBuilderExecutionActorIds] = useState<string[]>(
    initialWorkflowDraft?.executionPermissions?.allowedActorIds ?? [],
  );
  const [workflowBuilderStepExecutionActorIds, setWorkflowBuilderStepExecutionActorIds] = useState<
    Record<string, string[]>
  >(workflowStepExecutionActorIdsFromDetails(initialWorkflowStepDetails));
  const [workflowBuilderSaveStatus, setWorkflowBuilderSaveStatus] = useState(
    initialWorkflowDraft ? `${initialWorkflowDraft.title} 已载入构建器，可继续编辑后保存。` : '',
  );
  const [workflowBuilderSourceContext, setWorkflowBuilderSourceContext] =
    useState<WorkflowBuilderSourceContext | null>(
      initialWorkflowDraft
        ? {
            draft: {
              id: initialWorkflowDraft.id,
              scope: initialWorkflowDraft.scope,
              sourceRefs: initialWorkflowDraft.sourceRefs ?? [],
              status: initialWorkflowDraft.status,
              title: initialWorkflowDraft.title,
              trigger: initialWorkflowDraft.trigger,
            },
            kind: 'draft',
            mode: 'edit',
          }
        : null,
    );
  const [workflowActivityFilter, setWorkflowActivityFilter] = useState<WorkflowActivityFilter>('all');
  const [workflowActivitySourceFilter, setWorkflowActivitySourceFilter] =
    useState<WorkflowActivitySourceFilter>('all');
  const [workflowActivitySourceRefsExpanded, setWorkflowActivitySourceRefsExpanded] = useState(false);
  const [workflowActivityStatus, setWorkflowActivityStatus] = useState('');
  const [selectedWorkflowActivityRunId, setSelectedWorkflowActivityRunId] = useState<string | null>(null);
  const [activeWorkflowBuilderModal, setActiveWorkflowBuilderModal] =
    useState<WorkflowBuilderModal>(null);
  const [workflowTemplateTab, setWorkflowTemplateTab] = useState<WorkflowTemplateTab>('recommended');
  const [selectedWorkflowTemplateId, setSelectedWorkflowTemplateId] = useState(workflowBuilderTemplatePresets[0].id);
  const [workflowTestRunTab, setWorkflowTestRunTab] = useState<WorkflowTestRunTab>('scenario');
  const [workflowTestRunVariables, setWorkflowTestRunVariables] = useState<Record<string, string>>({});
  const [workflowScheduleDate, setWorkflowScheduleDate] = useState(initialWorkflowScheduleState.date);
  const [workflowScheduleCalendarMonth, setWorkflowScheduleCalendarMonth] = useState(
    initialWorkflowScheduleState.calendarMonth,
  );
  const [workflowScheduleTime, setWorkflowScheduleTime] = useState(initialWorkflowScheduleState.time);
  const [workflowScheduleEndDate, setWorkflowScheduleEndDate] = useState(initialWorkflowScheduleState.endDate);
  const [workflowScheduleFrequency, setWorkflowScheduleFrequency] =
    useState<WorkflowBuilderScheduleFrequency>(initialWorkflowScheduleState.frequency);
  const [workflowScheduleCronExpression, setWorkflowScheduleCronExpression] = useState(
    initialWorkflowScheduleState.cronExpression,
  );
  const [workflowScheduleOccurrenceCount, setWorkflowScheduleOccurrenceCount] = useState(
    initialWorkflowScheduleState.occurrenceCount,
  );
  const [workflowScheduleDaysOfWeek, setWorkflowScheduleDaysOfWeek] = useState<string[]>(
    initialWorkflowScheduleState.daysOfWeek,
  );
  const [workflowScheduleHolidayCalendar, setWorkflowScheduleHolidayCalendar] =
    useState<WorkflowBuilderHolidayCalendar>(initialWorkflowScheduleState.holidayCalendar);
  const [workflowScheduleHolidayCalendarSourceRef, setWorkflowScheduleHolidayCalendarSourceRef] = useState(
    initialWorkflowScheduleState.holidayCalendarSourceRef,
  );
  const [workflowScheduleSkipDate, setWorkflowScheduleSkipDate] = useState(initialWorkflowScheduleState.skipDate);
  const [workflowScheduleSkipDates, setWorkflowScheduleSkipDates] = useState<string[]>(
    initialWorkflowScheduleState.skipDates,
  );
  const [workflowScheduleWeekOfMonth, setWorkflowScheduleWeekOfMonth] = useState(
    initialWorkflowScheduleState.weekOfMonth,
  );
  const [workflowScheduleTimezone, setWorkflowScheduleTimezone] = useState(initialWorkflowScheduleState.timezone);
  const [workflowScheduleConfig, setWorkflowScheduleConfig] = useState<ChannelWorkflowScheduleConfig | undefined>(
    initialWorkflowScheduleState.config,
  );
  const [sendMessageBody, setSendMessageBody] = useState('');
  const [sendMessageVariables, setSendMessageVariables] = useState<string[]>([]);
  const [sendMessageButtonAdded, setSendMessageButtonAdded] = useState(false);
  const [sendMessageButtonLabel, setSendMessageButtonLabel] = useState('');
  const [sendMessageButtonValue, setSendMessageButtonValue] = useState('');
  const [workflowFormTitle, setWorkflowFormTitle] = useState('');
  const [workflowFormQuestionAdded, setWorkflowFormQuestionAdded] = useState(false);
  const [workflowRewriteConditionValue, setWorkflowRewriteConditionValue] = useState('P0');
  const [workflowRewriteFormVariableRef, setWorkflowRewriteFormVariableRef] = useState('');
  const [workflowRewriteValue, setWorkflowRewriteValue] = useState('');
  const [workflowBranchConditionValue, setWorkflowBranchConditionValue] = useState('P0');
  const [workflowBranchNestedEnabled, setWorkflowBranchNestedEnabled] = useState(false);
  const [workflowJumpConditionValue, setWorkflowJumpConditionValue] = useState('P0');
  const [workflowJumpMaxCount, setWorkflowJumpMaxCount] = useState('1');
  const [workflowJumpTargetStepLabel, setWorkflowJumpTargetStepLabel] = useState('发送到 Jira');
  const [editingWorkflowJumpStepId, setEditingWorkflowJumpStepId] = useState<string | null>(null);
  const [selectedWorkflowAgentStep, setSelectedWorkflowAgentStep] = useState<WorkflowBuilderStepRow | null>(null);
  const [selectedWorkflowCheckpointRunId, setSelectedWorkflowCheckpointRunId] = useState<string | null>(null);
  const [selectedWorkflowEvaluationRunId, setSelectedWorkflowEvaluationRunId] = useState<string | null>(null);
  const [selectedWorkflowRouteIds, setSelectedWorkflowRouteIds] = useState<string[]>([]);
  const [workflowEvaluationCritique, setWorkflowEvaluationCritique] = useState('');
  const [workflowEvaluationImprovement, setWorkflowEvaluationImprovement] = useState('');
  const [workflowEvaluationRating, setWorkflowEvaluationRating] = useState('');
  const [workflowEvaluationRecommendToChannel, setWorkflowEvaluationRecommendToChannel] = useState(false);
  const [selectedWorkflowFormRunId, setSelectedWorkflowFormRunId] = useState<string | null>(null);
  const [workflowFormResponseDraft, setWorkflowFormResponseDraft] = useState<WorkflowFormResponseDraft>({});
  const [workflowBuilderSourceRefs, setWorkflowBuilderSourceRefs] = useState<string[]>(
    initialWorkflowDraft?.sourceRefs ?? [],
  );
  const [workflowGenerationPrompt, setWorkflowGenerationPrompt] = useState('');
  const [workflowGenerationCandidate, setWorkflowGenerationCandidate] =
    useState<WorkflowGenerationCandidatePreview | null>(null);
  const [workflowGenerationStatus, setWorkflowGenerationStatus] = useState('');
  const selectedWorkflowTemplate =
    workflowBuilderTemplatePresets.find((template) => template.id === selectedWorkflowTemplateId) ??
    workflowBuilderTemplatePresets[0];
  const latestWorkflowDraft = workflowDrafts[0];
  const workflowHumanMembers = activeHumanWorkflowMembers(channelMembers);
  const getWorkflowDraftForRun = (run: ChannelWorkflowRun) =>
    workflowDrafts.find((workflowDraft) => workflowDraft.id === run.draftId);
  const statusFilteredWorkflowRuns =
    workflowActivityFilter === 'all'
      ? workflowRuns
      : workflowRuns.filter((run) => run.status === workflowActivityFilter);
  const filteredWorkflowRuns =
    workflowActivitySourceFilter === 'all'
      ? statusFilteredWorkflowRuns
      : statusFilteredWorkflowRuns.filter(
          (run) => getWorkflowDraftSourceTrace(getWorkflowDraftForRun(run)).kind === workflowActivitySourceFilter,
        );
  const isWorkflowActivityFilterActive = workflowActivityFilter !== 'all' || workflowActivitySourceFilter !== 'all';
  const selectedWorkflowActivitySourceFilterLabel =
    workflowActivitySourceFilters.find((filter) => filter.id === workflowActivitySourceFilter)?.label ?? '全部来源';
  const workflowActivityFilterSummaryParts = [
    ...(workflowActivityFilter !== 'all' ? [workflowRunStatusLabels[workflowActivityFilter]] : []),
    ...(workflowActivitySourceFilter !== 'all' ? [selectedWorkflowActivitySourceFilterLabel] : []),
  ];
  const selectedWorkflowActivityRun =
    filteredWorkflowRuns.find((run) => run.id === selectedWorkflowActivityRunId) ?? filteredWorkflowRuns[0];
  const selectedWorkflowFormRun = workflowRuns.find((run) => run.id === selectedWorkflowFormRunId);
  const selectedWorkflowCheckpointRun = workflowRuns.find((run) => run.id === selectedWorkflowCheckpointRunId);
  const selectedWorkflowEvaluationRun = workflowRuns.find((run) => run.id === selectedWorkflowEvaluationRunId);

  const getWorkflowAgentRunForRun = (run: ChannelWorkflowRun) =>
    agentRuntimeRuns.find((agentRun) => agentRun.inputRefs.includes(`channel-workflow-run:${run.id}`));

  const getWorkflowAgentStepForRun = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);

    return draft?.stepDetails?.find((step) => step.type === 'agent_caller');
  };

  const getWorkflowAgentVisibleSourceRefs = (run: ChannelWorkflowRun, agentRun: AgentRuntimeRun) => {
    const preferredRefs = agentRun.inputRefs.filter(
      (ref) => ref.startsWith('channel:') || ref === `channel-workflow-run:${run.id}`,
    );
    return Array.from(new Set(preferredRefs.length > 0 ? preferredRefs : agentRun.inputRefs)).slice(0, 4);
  };

  const getWorkflowCheckpointStepForRun = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);

    return draft?.stepDetails?.find(
      (step) =>
        step.type === 'human_checkpoint' &&
        run.stepResults.some(
          (stepResult) =>
            (stepResult.step === step.label || stepResult.step.startsWith(`${step.label}：`)) &&
            stepResult.status !== 'complete' &&
            stepResult.status !== 'skipped',
        ),
    );
  };

  const getWorkflowOutputRoutesForRun = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);

    return (draft?.stepDetails ?? []).flatMap((step) =>
      step.type === 'output_router' ? step.config.routes ?? [] : [],
    );
  };

  const getWorkflowEvaluationStepForRun = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);

    return draft?.stepDetails?.find((step) => step.type === 'evaluation_collector');
  };

  const getWorkflowEvaluationAuditEventForRun = (run: ChannelWorkflowRun) =>
    auditEvents.find(
      (event) => event.targetId === run.id && event.action === 'channel_workflow.agent_evaluation_collected',
    );

  const getWorkflowRouteLabel = (
    target: NonNullable<ChannelWorkflowStepDetail['config']['routes']>[number]['target'] | string,
  ) => {
    switch (target) {
      case 'message':
        return '写入频道消息';
      case 'canvas':
        return '写入 Canvas';
      case 'list_item':
        return '加入 List';
      case 'opportunity_draft':
        return '创建机会草稿';
      case 'agent_management_submission':
        return '提交 Agent 管理建议';
      case 'action_request':
      default:
        return '提交 OntoCore 动作意图';
    }
  };

  const getWorkflowRouteAuditEventsForRun = (run: ChannelWorkflowRun) =>
    auditEvents.filter(
      (event) =>
        event.targetId === run.id &&
        (event.action === 'channel_workflow.output_routed' ||
          event.action === 'channel_workflow.external_action_submitted' ||
          event.action === 'channel_workflow.checkpoint_decided'),
    );

  const getWorkflowOutboxReceiptsForRun = (run: ChannelWorkflowRun) =>
    workflowOutboxItems.filter(
      (item) => item.sourceType === 'ChannelWorkflowRun' && item.sourceId === run.id && item.kind === 'external_action',
    );

  const getWorkflowAgentManagementReceipt = (receipt: WorkflowOutboxItem) => {
    const value = receipt.payload.agentManagementReceipt;

    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  };

  const getWorkflowExternalReceipt = (receipt: WorkflowOutboxItem) => {
    const value = receipt.payload.externalReceipt;

    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined;
  };

  const getWorkflowExternalReceiptTitle = (receipt: WorkflowOutboxItem) => {
    if (receipt.status === 'succeeded') {
      return `${receipt.targetSystem} 已接收`;
    }

    if (receipt.status === 'failed' || receipt.status === 'dead_letter') {
      return `${receipt.targetSystem} 已拒绝`;
    }

    if (receipt.status === 'blocked') {
      return `${receipt.targetSystem} 需调整`;
    }

    if (receipt.status === 'running') {
      return `${receipt.targetSystem} 正在处理`;
    }

    return `等待 ${receipt.targetSystem} 回执`;
  };

  const getWorkflowExternalReceiptMeta = (receipt: WorkflowOutboxItem) => {
    const agentManagementReceipt = getWorkflowAgentManagementReceipt(receipt);
    const externalReceipt = getWorkflowExternalReceipt(receipt);
    const receiptStatus =
      agentManagementReceipt && typeof agentManagementReceipt.status === 'string'
        ? agentManagementReceipt.status
        : externalReceipt && typeof externalReceipt.status === 'string'
          ? externalReceipt.status
          : receipt.status;
    const externalRecordId =
      agentManagementReceipt && typeof agentManagementReceipt.externalProposalId === 'string'
        ? agentManagementReceipt.externalProposalId
        : externalReceipt && typeof externalReceipt.externalRecordId === 'string'
          ? externalReceipt.externalRecordId
          : receipt.id;

    return `${receiptStatus} · ${externalRecordId}`;
  };

  const getWorkflowExternalReceiptSummary = (receipt: WorkflowOutboxItem) => {
    const agentManagementReceipt = getWorkflowAgentManagementReceipt(receipt);
    const externalReceipt = getWorkflowExternalReceipt(receipt);

    if (agentManagementReceipt && typeof agentManagementReceipt.resultSummary === 'string') {
      return agentManagementReceipt.resultSummary;
    }

    if (agentManagementReceipt && typeof agentManagementReceipt.errorMessage === 'string') {
      return agentManagementReceipt.errorMessage;
    }

    if (externalReceipt && typeof externalReceipt.resultSummary === 'string') {
      return externalReceipt.resultSummary;
    }

    if (externalReceipt && typeof externalReceipt.errorMessage === 'string') {
      return externalReceipt.errorMessage;
    }

    return undefined;
  };

  const getWorkflowFormStepForRun = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);
    const collectFormSteps = draft?.stepDetails?.filter(
      (step) => step.type === 'collect_form' && step.config.form,
    );

    if (!collectFormSteps?.length) {
      return undefined;
    }

    return (
      collectFormSteps.find((step) =>
        run.stepResults.some((stepResult) => stepResult.step === step.label && stepResult.status === 'awaiting_user_action'),
      ) ?? collectFormSteps[0]
    );
  };
  const selectedWorkflowFormStep = selectedWorkflowFormRun
    ? getWorkflowFormStepForRun(selectedWorkflowFormRun)
    : undefined;
  const workflowBuilderFormMessageVariables = workflowBuilderStepDetails.flatMap((step) =>
    step.type === 'collect_form'
      ? (step.config.form?.questions ?? []).map((question) => ({
          label: question.label,
          value: `form:${question.id}`,
        }))
      : [],
  );
  const workflowBuilderHasAgentOutput = workflowBuilderStepDetails.some((step) => step.type === 'agent_caller');
  const workflowBuilderHasCheckpoint = workflowBuilderStepDetails.some((step) => step.type === 'human_checkpoint');
  const workflowBuilderHasExternalReceipt = workflowBuilderStepDetails.some(
    (step) => step.type === 'external_action_request',
  );
  const workflowBuilderHasAgentManagementReceipt = workflowBuilderStepDetails.some(
    (step) => step.type === 'evaluation_collector',
  );
  const workflowBuilderAvailableMessageVariables = [
    ...workflowBuilderMessageVariables,
    ...(workflowBuilderTriggerMessageVariables[selectedWorkflowBuilderTrigger] ?? []),
    ...(workflowBuilderHasAgentOutput ? workflowBuilderAgentMessageVariables : []),
    ...(workflowBuilderHasCheckpoint ? workflowBuilderCheckpointMessageVariables : []),
    ...(workflowBuilderHasExternalReceipt ? workflowBuilderExternalReceiptMessageVariables : []),
    ...(workflowBuilderHasAgentManagementReceipt ? workflowBuilderAgentManagementReceiptMessageVariables : []),
    ...workflowBuilderFormMessageVariables,
    ...(workflowBuilderFormMessageVariables.length > 0
      ? [
          { label: '表单提交人', value: 'form_submitter' },
          { label: '表单标题', value: 'form_title' },
          { label: '表单响应摘要', value: 'form_response_summary' },
        ]
      : []),
  ].filter(
    (variable, index, variables) => variables.findIndex((candidate) => candidate.value === variable.value) === index,
  );

  const addWorkflowBuilderStep = (step: string, detail?: ChannelWorkflowStepDetail) => {
    setWorkflowBuilderSteps((current) => [...current, step]);
    if (detail) {
      setWorkflowBuilderStepDetails((current) => [...current, detail]);
    }
  };
  const workflowJumpTargetStepOptions = workflowBuilderSteps.filter(
    (step, index, steps) => step.trim() && steps.indexOf(step) === index,
  );
  const workflowStepMatchesJumpTarget = (targetStepLabel: string, stepLabel: string) =>
    stepLabel === targetStepLabel || stepLabel.startsWith(`${targetStepLabel}：`);
  const getWorkflowJumpTargetResolution = (targetStepLabel: string): ChannelWorkflowStepJumpTargetResolution =>
    workflowBuilderSteps.some((step) => workflowStepMatchesJumpTarget(targetStepLabel, step)) ? 'resolved' : 'pending';
  const getWorkflowBuilderStepJumpTargetStatus = (stepLabel: string) => {
    const jumpStepDetail = workflowBuilderStepDetails.find((detail) =>
      (detail.config.jumpRules ?? []).some((rule) => stepLabel === `${detail.label}：${rule.targetStepLabel}`),
    );
    const jumpRule = jumpStepDetail?.config.jumpRules?.find(
      (rule) => stepLabel === `${jumpStepDetail.label}：${rule.targetStepLabel}`,
    );

    if (!jumpRule) {
      return undefined;
    }

    const resolution = getWorkflowJumpTargetResolution(jumpRule.targetStepLabel);

    return {
      conditionValue: jumpRule.condition?.value ?? '',
      label:
        resolution === 'resolved'
          ? `目标已解析：${jumpRule.targetStepLabel}`
          : `待解析目标：${jumpRule.targetStepLabel}`,
      maxJumpCount: jumpRule.maxJumpCount ?? 1,
      resolution,
      stepId: jumpStepDetail?.id,
      targetStepLabel: jumpRule.targetStepLabel,
    };
  };
  const getWorkflowBuilderJumpRouteHints = () =>
    workflowBuilderStepDetails.flatMap((step) =>
      (step.config.jumpRules ?? []).flatMap((rule) => {
        const sourceStepLabel = `${step.label}：${rule.targetStepLabel}`;
        const sourceIndex = workflowBuilderSteps.findIndex((candidate) => candidate === sourceStepLabel);

        if (sourceIndex < 0) {
          return [];
        }

        const targetIndex = workflowBuilderSteps.findIndex((candidate) =>
          workflowStepMatchesJumpTarget(rule.targetStepLabel, candidate),
        );

        if (targetIndex < 0) {
          return [];
        }

        const skippedSteps =
          sourceIndex < targetIndex ? workflowBuilderSteps.slice(sourceIndex + 1, targetIndex) : [];
        const detail =
          sourceIndex < targetIndex
            ? skippedSteps.length > 0
              ? `跳过 ${skippedSteps.length} 个中间步骤：${skippedSteps.join('、')}`
              : '直接跳到目标步骤'
            : targetIndex < sourceIndex
              ? `回跳到第 ${targetIndex + 1} 步：${workflowBuilderSteps[targetIndex]}`
              : '目标为当前步骤';
        const risk =
          targetIndex < sourceIndex
            ? `风险提示：回跳路径，最多 ${rule.maxJumpCount ?? 1} 次，需确认不会重复触发`
            : targetIndex === sourceIndex
              ? '风险提示：目标为当前步骤，可能形成空转'
              : undefined;

        return [
          {
            detail,
            id: `${step.id}-${rule.id ?? rule.targetStepLabel}`,
            risk,
            route: `${sourceIndex + 1} -> ${targetIndex + 1}`,
            title: `${sourceStepLabel} 到 ${workflowBuilderSteps[targetIndex]}`,
          },
        ];
      }),
    );
  const workflowBuilderJumpRouteHints = getWorkflowBuilderJumpRouteHints();
  const getWorkflowBuilderUnresolvedJumpTargets = () =>
    workflowBuilderStepDetails.flatMap((step) =>
      (step.config.jumpRules ?? []).flatMap((rule) =>
        getWorkflowJumpTargetResolution(rule.targetStepLabel) === 'pending'
          ? [
              {
                sourceStepLabel: step.label,
                targetStepLabel: rule.targetStepLabel,
              },
            ]
          : [],
      ),
    );

  const buildWorkflowConnectorStepDetail = (step: WorkflowBuilderStepRow): ChannelWorkflowStepDetail => {
    const channelRef = `channel:${channelId}`;

    switch (step.connectorStepType) {
      case 'jira_project_issue':
      default:
        return {
          id: `step-connector-jira-${workflowBuilderStepDetails.length + 1}`,
          label: '发送到 Jira',
          type: 'external_action_request',
          config: {
            externalAction: {
              operation: 'create_project_issue',
              payloadSchemaRef: 'workflow-connector-action.v1',
              receiptSchemaRef: 'workflow-connector-receipt.v1',
              targetSystem: 'connector',
            },
            humanCheckpointRequired: false,
            permissionScope: [channelRef],
            riskLevel: 'L2',
            sourceRefs: [channelRef, 'connector:jira'],
          },
        };
    }
  };

  const buildWorkflowTargetStepDetail = (step: WorkflowBuilderStepRow) => {
    if (step.connectorStepType) {
      return buildWorkflowConnectorStepDetail(step);
    }

    return undefined;
  };

  const toggleWorkflowScheduleDay = (value: string) => {
    setWorkflowScheduleDaysOfWeek((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );
  };

  const addWorkflowScheduleSkipDate = () => {
    if (!workflowScheduleSkipDate) {
      return;
    }

    setWorkflowScheduleSkipDates((current) =>
      current.includes(workflowScheduleSkipDate) ? current : [...current, workflowScheduleSkipDate].sort(),
    );
    setWorkflowScheduleSkipDate('');
  };

  const removeWorkflowScheduleSkipDate = (date: string) => {
    setWorkflowScheduleSkipDates((current) => current.filter((item) => item !== date));
  };

  const toggleWorkflowScheduleSkipDate = (date: string) => {
    setWorkflowScheduleSkipDates((current) =>
      current.includes(date) ? current.filter((item) => item !== date) : [...current, date].sort(),
    );
  };

  const updateWorkflowScheduleDate = (date: string) => {
    setWorkflowScheduleDate(date);
    setWorkflowScheduleCalendarMonth(date);
  };

  const moveWorkflowScheduleCalendarMonth = (offset: number) => {
    setWorkflowScheduleCalendarMonth((current) =>
      shiftWorkflowScheduleCalendarMonthValue(current || workflowScheduleDate, offset),
    );
  };

  const buildWorkflowScheduleConfig = (): ChannelWorkflowScheduleConfig => {
    const scheduleDate = workflowScheduleDate || getDefaultWorkflowScheduleDate();
    const scheduleTime = workflowScheduleTime || '09:00';
    const startAtDate = new Date(`${scheduleDate}T${scheduleTime}:00.000Z`);
    const startAt = Number.isNaN(startAtDate.getTime())
      ? new Date(`${getDefaultWorkflowScheduleDate()}T09:00:00.000Z`).toISOString()
      : startAtDate.toISOString();
    const endAtDate = workflowScheduleEndDate
      ? new Date(`${workflowScheduleEndDate}T${scheduleTime}:00.000Z`)
      : undefined;
    const endAt =
      endAtDate && !Number.isNaN(endAtDate.getTime()) && endAtDate.getTime() >= new Date(startAt).getTime()
        ? endAtDate.toISOString()
        : undefined;
    const occurrenceCountValue = Number.parseInt(workflowScheduleOccurrenceCount, 10);
    const occurrenceCount =
      Number.isFinite(occurrenceCountValue) && occurrenceCountValue > 0
        ? Math.floor(occurrenceCountValue)
        : undefined;
    const selectedDaysOfWeek = workflowScheduleDaysOfWeek
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isFinite(value) && value >= 0 && value <= 6);
    const scheduleDaysOfWeek =
      selectedDaysOfWeek.length > 0 ? selectedDaysOfWeek : [new Date(startAt).getUTCDay()];
    const weekOfMonthValue = Number.parseInt(workflowScheduleWeekOfMonth, 10);
    const weekOfMonth =
      Number.isFinite(weekOfMonthValue) && weekOfMonthValue >= 1 && weekOfMonthValue <= 5
        ? weekOfMonthValue
        : 1;

    return {
      ...(workflowScheduleFrequency === 'cron'
        ? { cronExpression: workflowScheduleCronExpression.trim().replace(/\s+/g, ' ') }
        : {}),
      ...(workflowScheduleFrequency === 'weekly' || workflowScheduleFrequency === 'monthly'
        ? { daysOfWeek: scheduleDaysOfWeek }
        : {}),
      ...(endAt ? { endAt } : {}),
      frequency: workflowScheduleFrequency,
      ...(workflowScheduleHolidayCalendar !== 'none' ? { holidayCalendar: workflowScheduleHolidayCalendar } : {}),
      ...(workflowScheduleHolidayCalendarSourceRef.trim()
        ? { holidayCalendarSourceRef: workflowScheduleHolidayCalendarSourceRef.trim() }
        : {}),
      interval: 1,
      ...(occurrenceCount && workflowScheduleFrequency !== 'cron' ? { occurrenceCount } : {}),
      ...(workflowScheduleSkipDates.length > 0 ? { skipDates: workflowScheduleSkipDates } : {}),
      startAt,
      timezone: workflowScheduleTimezone.trim() || 'Asia/Shanghai',
      ...(workflowScheduleFrequency === 'monthly' ? { weekOfMonth } : {}),
    };
  };

  const getWorkflowScheduleSummary = (schedule?: ChannelWorkflowScheduleConfig) => {
    if (!schedule) {
      return '';
    }

    const scheduledAt = new Date(schedule.startAt);
    const scheduleTime = Number.isNaN(scheduledAt.getTime())
      ? workflowScheduleTime
      : scheduledAt.toISOString().slice(11, 16);
    const endAt = schedule.endAt ? new Date(schedule.endAt) : undefined;
    const endDate = endAt && !Number.isNaN(endAt.getTime()) ? endAt.toISOString().slice(0, 10) : '';
    const weekdaySummary =
      schedule.daysOfWeek && schedule.daysOfWeek.length > 0
        ? schedule.daysOfWeek
            .flatMap((day) => workflowBuilderScheduleWeekdays.find((weekday) => weekday.value === day)?.label ?? [])
            .join('、')
        : '';
    const holidayCalendarSummary = schedule.holidayCalendar
      ? workflowBuilderHolidayCalendarLabels[schedule.holidayCalendar]
      : '';
    const externalHolidayCalendarSummary = schedule.holidayCalendarSourceRef?.trim() ?? '';
    const scheduleLead =
      schedule.frequency === 'cron' && schedule.cronExpression
        ? `计划：Cron · ${schedule.cronExpression} · ${schedule.timezone}`
        : `计划：${workflowBuilderScheduleFrequencyLabels[schedule.frequency]} · ${scheduleTime} · ${schedule.timezone}`;
    const scheduleParts = [
      scheduleLead,
      ...(weekdaySummary ? [weekdaySummary] : []),
      ...(schedule.frequency === 'monthly' && schedule.weekOfMonth ? [`第 ${schedule.weekOfMonth} 周`] : []),
      ...(endDate ? [`至 ${endDate}`] : []),
      ...(schedule.occurrenceCount ? [`最多 ${schedule.occurrenceCount} 次`] : []),
      ...(schedule.skipDates && schedule.skipDates.length > 0 ? [`跳过 ${schedule.skipDates.length} 天`] : []),
      ...(holidayCalendarSummary ? [`节假日：${holidayCalendarSummary}`] : []),
      ...(externalHolidayCalendarSummary ? [`外部日历：${externalHolidayCalendarSummary}`] : []),
    ];

    return scheduleParts.join(' · ');
  };

  const applyWorkflowScheduleState = (schedule?: ChannelWorkflowScheduleConfig) => {
    const nextScheduleState = buildWorkflowBuilderScheduleStateDraft(schedule);

    setWorkflowScheduleConfig(nextScheduleState.config);
    setWorkflowScheduleDate(nextScheduleState.date);
    setWorkflowScheduleCalendarMonth(nextScheduleState.calendarMonth);
    setWorkflowScheduleTime(nextScheduleState.time);
    setWorkflowScheduleEndDate(nextScheduleState.endDate);
    setWorkflowScheduleFrequency(nextScheduleState.frequency);
    setWorkflowScheduleCronExpression(nextScheduleState.cronExpression);
    setWorkflowScheduleOccurrenceCount(nextScheduleState.occurrenceCount);
    setWorkflowScheduleDaysOfWeek(nextScheduleState.daysOfWeek);
    setWorkflowScheduleHolidayCalendar(nextScheduleState.holidayCalendar);
    setWorkflowScheduleHolidayCalendarSourceRef(nextScheduleState.holidayCalendarSourceRef);
    setWorkflowScheduleSkipDate(nextScheduleState.skipDate);
    setWorkflowScheduleSkipDates(nextScheduleState.skipDates);
    setWorkflowScheduleWeekOfMonth(nextScheduleState.weekOfMonth);
    setWorkflowScheduleTimezone(nextScheduleState.timezone);
  };

  const applyWorkflowBuilderSource = (
    source: ChannelWorkflowDraft | WorkflowGenerationCandidatePreview,
    mode: 'duplicate' | 'edit' = 'edit',
  ) => {
    const stepDetails = source.stepDetails ?? [];
    const isCandidate = isWorkflowGenerationCandidatePreview(source);
    const sourceTitle = source.title.trim();
    const builderTitle = mode === 'duplicate' ? `${sourceTitle} 副本` : sourceTitle;
    const sourceRefs = source.sourceRefs ?? [];
    const scope = !isCandidate ? source.scope : undefined;
    const executionPermissions = !isCandidate ? source.executionPermissions : undefined;

    setWorkflowBuilderTitle(builderTitle);
    setSelectedWorkflowBuilderTrigger(source.trigger);
    setWorkflowBuilderSteps(source.steps);
    setWorkflowBuilderStepDetails(stepDetails);
    setWorkflowBuilderExecutionActorIds(executionPermissions?.allowedActorIds ?? []);
    setWorkflowBuilderStepExecutionActorIds(workflowStepExecutionActorIdsFromDetails(stepDetails));
    setWorkflowBuilderSourceRefs(sourceRefs);
    setWorkflowBuilderScopeKind(scope?.kind ?? 'channel');
    setWorkflowBuilderReadChannelIdsDraft(scope?.readChannelIds.join(' ') ?? '');
    applyWorkflowScheduleState(source.schedule);
    setWorkflowGenerationPrompt(isCandidate ? source.prompt : '');
    setWorkflowGenerationCandidate(isCandidate ? source : null);
    setWorkflowBuilderSourceContext(
      isCandidate
        ? {
            candidate: source,
            kind: 'candidate',
            mode: 'edit',
          }
        : {
            draft: {
              id: source.id,
              scope: source.scope,
              sourceRefs,
              status: source.status,
              title: source.title,
              trigger: source.trigger,
            },
            kind: 'draft',
            mode,
          },
    );
    setWorkflowGenerationStatus('');
    setWorkflowBuilderSaveStatus(
      isCandidate
        ? `${sourceTitle} 已带入构建器，可继续补充权限、审批与步骤细节。`
        : mode === 'duplicate'
          ? `${sourceTitle} 已复制到构建器，可继续编辑后保存。`
          : `${sourceTitle} 已载入构建器，可继续编辑后保存。`,
    );
    setActiveWorkflowBuilderModal(null);
    setActiveWorkflowBuilderView('workflow');
  };

  const clearWorkflowStepDragState = () => {
    setDraggedWorkflowStepIndex(null);
    setWorkflowStepDragOverIndex(null);
  };

  const handleMoveWorkflowBuilderStep = (sourceIndex: number, targetIndex: number) => {
    const sourceStepLabel = workflowBuilderSteps[sourceIndex];

    if (
      !sourceStepLabel ||
      sourceIndex === targetIndex ||
      sourceIndex < 0 ||
      targetIndex < 0 ||
      targetIndex >= workflowBuilderSteps.length
    ) {
      clearWorkflowStepDragState();
      return;
    }

    const reorderStatus = `步骤顺序已更新：${sourceStepLabel} 已移动到第 ${targetIndex + 1} 步。`;

    setWorkflowBuilderSteps((current) => moveWorkflowBuilderItem(current, sourceIndex, targetIndex));
    setWorkflowBuilderStepDetails((current) =>
      current.length === workflowBuilderSteps.length ? moveWorkflowBuilderItem(current, sourceIndex, targetIndex) : current,
    );
    setWorkflowStepReorderStatus(reorderStatus);
    clearWorkflowStepDragState();
  };

  const handleWorkflowStepDragStart = (event: DragEvent<HTMLLIElement>, index: number) => {
    setDraggedWorkflowStepIndex(index);
    setWorkflowStepDragOverIndex(index);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', workflowBuilderSteps[index] ?? '');
  };

  const handleWorkflowStepDragOver = (event: DragEvent<HTMLLIElement>, index: number) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setWorkflowStepDragOverIndex(index);
  };

  const handleWorkflowStepDrop = (event: DragEvent<HTMLLIElement>, targetIndex: number) => {
    event.preventDefault();

    if (draggedWorkflowStepIndex === null) {
      clearWorkflowStepDragState();
      return;
    }

    handleMoveWorkflowBuilderStep(draggedWorkflowStepIndex, targetIndex);
  };

  const handleOpenWorkflowTemplateLibrary = () => {
    setWorkflowTemplateTab('recommended');
    setSelectedWorkflowTemplateId(selectedWorkflowTemplate.id);
    setActiveWorkflowBuilderModal('template-library');
  };

  const handleApplyWorkflowTemplate = () => {
    const templateDraft = selectedWorkflowTemplate.buildDraft({ channelId, channelName });

    setWorkflowBuilderTitle(templateDraft.title);
    setSelectedWorkflowBuilderTrigger(templateDraft.trigger);
    setWorkflowBuilderSteps(templateDraft.steps);
    setWorkflowBuilderStepDetails(templateDraft.stepDetails);
    setWorkflowBuilderExecutionActorIds([]);
    setWorkflowBuilderStepExecutionActorIds({});
    setWorkflowBuilderSourceRefs(templateDraft.sourceRefs);
    setWorkflowBuilderSourceContext(null);
    applyWorkflowScheduleState(templateDraft.schedule);
    setWorkflowGenerationPrompt('');
    setWorkflowGenerationCandidate(null);
    setWorkflowGenerationStatus('');
    setWorkflowBuilderSaveStatus(`${selectedWorkflowTemplate.label} 已应用，可继续编辑后保存。`);
    setActiveWorkflowBuilderModal(null);
    setActiveWorkflowBuilderView('workflow');
  };

  const workflowSchedulePreviewConfig = buildWorkflowScheduleConfig();
  const workflowSchedulePreviewTicks = buildChannelWorkflowSchedulePreviewTicks(workflowSchedulePreviewConfig, {
    limit: 3,
  });
  const workflowSchedulePreviewDates = new Set(workflowSchedulePreviewTicks.map((tick) => tick.slice(0, 10)));
  const workflowScheduleCalendar = buildWorkflowScheduleCalendarCells(
    workflowScheduleCalendarMonth || workflowScheduleDate,
  );

  const handleSaveScheduleTrigger = () => {
    const schedule = buildWorkflowScheduleConfig();

    setWorkflowScheduleConfig(schedule);
    setSelectedWorkflowBuilderTrigger('按时间表');
    setActiveWorkflowBuilderModal(null);
  };

  const getWorkflowDraftSchedulePayload = () =>
    selectedWorkflowBuilderTrigger === '按时间表' && workflowScheduleConfig ? { schedule: workflowScheduleConfig } : {};

  const getWorkflowDraftExecutionPermissionsPayload = () => {
    const executionPermissions = workflowExecutionPermissionsFromActorIds(workflowBuilderExecutionActorIds);

    return executionPermissions ? { executionPermissions } : {};
  };

  const getWorkflowStepExecutionActorIds = (step: ChannelWorkflowStepDetail) =>
    workflowBuilderStepExecutionActorIds[step.id] ?? step.config.executionPermissions?.allowedActorIds ?? [];

  const getWorkflowBuilderStepDetailsPayload = () =>
    workflowBuilderStepDetails.map((step) => {
      const allowedActorIds = getWorkflowStepExecutionActorIds(step);
      const config: ChannelWorkflowStepDetail['config'] = { ...step.config };
      const jumpRules = config.jumpRules?.map((rule) => ({
        ...rule,
        targetResolution: getWorkflowJumpTargetResolution(rule.targetStepLabel),
      }));

      delete config.executionPermissions;

      if (jumpRules && jumpRules.length > 0) {
        config.jumpRules = jumpRules;
      }

      return {
        ...step,
        config: {
          ...config,
          ...(allowedActorIds.length > 0
            ? {
                executionPermissions: {
                  allowedActorIds,
                },
              }
            : {}),
        },
      };
    });

  const getWorkflowActorNames = (actorIds: string[]) =>
    actorIds
      .flatMap((actorId) => workflowHumanMembers.find((member) => member.id === actorId)?.name ?? [])
      .join('、');

  const handleToggleWorkflowExecutionActor = (actorId: string) => {
    setWorkflowBuilderExecutionActorIds((current) => toggleWorkflowActorId(current, actorId));
  };

  const handleToggleWorkflowStepExecutionActor = (stepId: string, actorId: string) => {
    setWorkflowBuilderStepExecutionActorIds((current) => ({
      ...current,
      [stepId]: toggleWorkflowActorId(current[stepId] ?? [], actorId),
    }));
  };

  const getWorkflowDraftScopePayload = (): ChannelWorkflowScope => {
    const readChannelIds = parseWorkflowReadChannelIds(workflowBuilderReadChannelIdsDraft);

    if (workflowBuilderScopeKind === 'personal') {
      return {
        approvalRequired: false,
        channelIds: [`personal-channel:${channelMembers.find((member) => member.kind === 'human')?.id ?? channelId}`],
        kind: 'personal',
        label: '个人频道内私有工作流',
        readChannelIds,
        requiredApproverRole: 'self',
        visibility: 'private',
      };
    }

    if (workflowBuilderScopeKind === 'public') {
      return {
        approvalRequired: true,
        channelIds: [channelId],
        kind: 'public',
        label: '跨频道公开工作流',
        readChannelIds: [],
        requiredApproverRole: 'super_admin',
        visibility: 'workspace',
      };
    }

    return {
      approvalRequired: true,
      channelIds: [channelId],
      kind: 'channel',
      label: `${channelName} 频道内工作流`,
      readChannelIds: [],
      requiredApproverRole: 'channel_admin',
      visibility: 'channel',
    };
  };

  const handleSelectTrigger = (trigger: (typeof workflowBuilderTriggerRows)[number]) => {
    if (trigger.label === '从 webhook') {
      setActiveWorkflowBuilderModal('webhook-trigger');
      return;
    }

    if (trigger.value === '按时间表') {
      setActiveWorkflowBuilderModal('schedule-trigger');
      return;
    }

    setSelectedWorkflowBuilderTrigger(trigger.value);
    setActiveWorkflowBuilderModal(null);
  };

  const handleSelectStep = (step: (typeof workflowBuilderStepRows)[number]) => {
    if (step.label === '向频道发送消息') {
      setSendMessageBody('');
      setSendMessageVariables([]);
      setSendMessageButtonAdded(false);
      setSendMessageButtonLabel('');
      setSendMessageButtonValue('');
      setActiveWorkflowBuilderModal('send-message-step');
      return;
    }

    if (step.label === '在表单中收集信息') {
      setWorkflowFormTitle('');
      setWorkflowFormQuestionAdded(false);
      setActiveWorkflowBuilderModal('form-step');
      return;
    }

    if (step.label === '添加分支') {
      setWorkflowBranchConditionValue('P0');
      setActiveWorkflowBuilderModal('branch-step');
      return;
    }

    if (step.label === '跳转到指定步骤') {
      setEditingWorkflowJumpStepId(null);
      setWorkflowJumpConditionValue('P0');
      setWorkflowJumpMaxCount('1');
      setWorkflowJumpTargetStepLabel('发送到 Jira');
      setActiveWorkflowBuilderModal('jump-step');
      return;
    }

    if (step.label === '改写表单字段') {
      const defaultVariableRef = workflowBuilderFormMessageVariables[0]?.value ?? '';

      setWorkflowRewriteConditionValue('P0');
      setWorkflowRewriteFormVariableRef(defaultVariableRef);
      setWorkflowRewriteValue(defaultVariableRef ? `已复核：{{${defaultVariableRef}}}` : '');
      setActiveWorkflowBuilderModal('rewrite-form-field-step');
      return;
    }

    if (step.connectorStepType) {
      addWorkflowBuilderStep(step.label, buildWorkflowConnectorStepDetail(step));
      setActiveWorkflowBuilderModal(null);
      return;
    }

    if (step.agentStepType) {
      setSelectedWorkflowAgentStep(step);
      setActiveWorkflowBuilderModal('agent-step');
      return;
    }

    addWorkflowBuilderStep(step.label);
    setActiveWorkflowBuilderModal(null);
  };

  const handleOpenWorkflowHumanCheckpointRemediation = () => {
    const checkpointStep = workflowBuilderStepRows.find((step) => step.agentStepType === 'human_checkpoint');

    if (!checkpointStep) {
      return;
    }

    setSelectedWorkflowAgentStep(checkpointStep);
    setActiveWorkflowBuilderModal('agent-step');
  };

  const handleOpenWorkflowJumpTargetRepair = (stepLabel: string) => {
    const jumpTargetStatus = getWorkflowBuilderStepJumpTargetStatus(stepLabel);

    if (!jumpTargetStatus?.stepId) {
      return;
    }

    setEditingWorkflowJumpStepId(jumpTargetStatus.stepId);
    setWorkflowJumpConditionValue(jumpTargetStatus.conditionValue);
    setWorkflowJumpMaxCount(String(jumpTargetStatus.maxJumpCount));
    setWorkflowJumpTargetStepLabel(jumpTargetStatus.targetStepLabel);
    setActiveWorkflowBuilderModal('jump-step');
  };

  const handleCloseWorkflowJumpStepConfig = () => {
    const nextModal = editingWorkflowJumpStepId ? null : 'step-picker';

    setEditingWorkflowJumpStepId(null);
    setActiveWorkflowBuilderModal(nextModal);
  };

  const handleSaveBranchStep = () => {
    const channelRef = `channel:${channelId}`;
    const branchLabel = '判断高优先级';
    const thenLabel = `${branchLabel}：命中`;
    const elseLabel = `${branchLabel}：否则`;
    const nestedBranches = workflowBranchNestedEnabled ? [workflowBuilderDefaultNestedBranch] : undefined;
    const detail: ChannelWorkflowStepDetail = {
      config: {
        conditionBranch: {
          condition: {
            operator: 'equals',
            value: workflowBranchConditionValue.trim() || 'P0',
            variableRef: 'trigger.priority',
          },
          elseStepLabels: [elseLabel],
          ...(nestedBranches ? { nestedBranches } : {}),
          thenStepLabels: [thenLabel],
        },
        permissionScope: [channelRef],
        sourceRefs: [channelRef, 'workflow-variable:trigger.priority'],
      },
      id: `step-condition-branch-${workflowBuilderStepDetails.length + 1}`,
      label: branchLabel,
      type: 'condition_branch',
    };

    setWorkflowBuilderSteps((current) => [...current, branchLabel, thenLabel, elseLabel]);
    setWorkflowBuilderStepDetails((current) => [...current, detail]);
    setActiveWorkflowBuilderModal(null);
  };

  const handleSaveJumpStep = () => {
    const targetStepLabel = workflowJumpTargetStepLabel.trim();

    if (!targetStepLabel) {
      return;
    }

    const conditionValue = workflowJumpConditionValue.trim();
    const maxJumpCount = Math.max(1, Math.floor(Number(workflowJumpMaxCount) || 1));

    if (editingWorkflowJumpStepId) {
      const editingJumpStep = workflowBuilderStepDetails.find((step) => step.id === editingWorkflowJumpStepId);
      const previousTargetStepLabel = editingJumpStep?.config.jumpRules?.[0]?.targetStepLabel;

      if (editingJumpStep && previousTargetStepLabel) {
        setWorkflowBuilderSteps((current) =>
          current.map((step) =>
            step === `${editingJumpStep.label}：${previousTargetStepLabel}`
              ? `${editingJumpStep.label}：${targetStepLabel}`
              : step,
          ),
        );
        setWorkflowBuilderStepDetails((current) =>
          current.map((step) => {
            if (step.id !== editingWorkflowJumpStepId) {
              return step;
            }

            return {
              ...step,
              config: {
                ...step.config,
                jumpRules: (step.config.jumpRules ?? []).map((rule, index) => {
                  if (index !== 0) {
                    return rule;
                  }

                  const nextRule = {
                    ...rule,
                    maxJumpCount,
                    targetStepLabel,
                  };

                  if (conditionValue) {
                    nextRule.condition = {
                      operator: 'equals',
                      value: conditionValue,
                      variableRef: 'trigger.priority',
                    };
                  } else {
                    delete nextRule.condition;
                  }

                  return nextRule;
                }),
              },
            };
          }),
        );
      }

      setEditingWorkflowJumpStepId(null);
      setActiveWorkflowBuilderModal(null);
      return;
    }

    const stepIndex = workflowBuilderStepDetails.length + 1;
    const detail: ChannelWorkflowStepDetail = {
      config: {
        jumpRules: [
          {
            ...(conditionValue
              ? {
                  condition: {
                    operator: 'equals',
                    value: conditionValue,
                    variableRef: 'trigger.priority',
                  },
                }
              : {}),
            id: `jump-rule-${stepIndex}`,
            label: '跳转到指定步骤',
            maxJumpCount,
            targetStepLabel,
          },
        ],
        sourceRefs: [`channel:${channelId}`, 'workflow-variable:trigger.priority'],
      },
      id: `step-jump-${stepIndex}`,
      label: '跳转到指定步骤',
      type: 'condition_branch',
    };

    addWorkflowBuilderStep(`跳转到指定步骤：${targetStepLabel}`, detail);
    setActiveWorkflowBuilderModal(null);
  };

  const handleCreateWorkflowJumpTargetStep = () => {
    const targetStepLabel = workflowJumpTargetStepLabel.trim();

    if (!targetStepLabel || getWorkflowJumpTargetResolution(targetStepLabel) === 'resolved') {
      setEditingWorkflowJumpStepId(null);
      setActiveWorkflowBuilderModal(null);
      return;
    }

    const targetStep = workflowBuilderStepRows.find((step) => step.label === targetStepLabel);

    addWorkflowBuilderStep(
      targetStep?.label ?? targetStepLabel,
      targetStep ? buildWorkflowTargetStepDetail(targetStep) : undefined,
    );
    setEditingWorkflowJumpStepId(null);
    setActiveWorkflowBuilderModal(null);
  };

  const workflowNestedBranchGraphs = workflowBuilderStepDetails.flatMap((step) =>
    (step.config.conditionBranch?.nestedBranches ?? []).map((branch) => ({
      branch,
      rootLabel: step.label,
    })),
  );

  const appendSendMessageVariable = (variable: string) => {
    setSendMessageBody((current) => `${current}{{${variable}}}`);
    setSendMessageVariables((current) => (current.includes(variable) ? current : [...current, variable]));
  };

  const getSendMessageStepLabel = () => {
    const prefix = sendMessageBody.split('{{')[0]?.trim().replace(/[：:，,、/\\\s]+$/g, '') ?? '';

    return prefix ? `向频道发送消息：${prefix.slice(0, 24)}` : '向频道发送消息';
  };

  const handleSaveSendMessageStep = () => {
    const message = sendMessageBody.trim();
    const buttons =
      sendMessageButtonAdded && sendMessageButtonLabel.trim() && sendMessageButtonValue.trim()
        ? [{ label: sendMessageButtonLabel.trim(), value: sendMessageButtonValue.trim() }]
        : [];
    const detail: ChannelWorkflowStepDetail = {
      config: {
        ...(buttons.length > 0 ? { buttons } : {}),
        ...(message ? { message } : {}),
        ...(sendMessageVariables.length > 0 ? { variables: sendMessageVariables } : {}),
      },
      id: `step-send-message-${workflowBuilderStepDetails.length + 1}`,
      label: '向频道发送消息',
      type: 'send_message',
    };

    addWorkflowBuilderStep(getSendMessageStepLabel(), detail);
    setActiveWorkflowBuilderModal(null);
  };

  const handleSaveFormStep = () => {
    const formTitle = workflowFormTitle.trim() || '工作流表单';
    const detail: ChannelWorkflowStepDetail = {
      config: {
        form: {
          questions: workflowFormQuestionAdded
            ? [
                {
                  id: 'question-opportunity-lead',
                  label: '你想提交什么机会或线索？',
                  required: true,
                  type: 'short_text',
                },
              ]
            : [],
          title: formTitle,
        },
      },
      id: `step-collect-form-${workflowBuilderStepDetails.length + 1}`,
      label: '在表单中收集信息',
      type: 'collect_form',
    };

    addWorkflowBuilderStep('在表单中收集信息', detail);
    setActiveWorkflowBuilderModal(null);
  };

  const getWorkflowRewriteFormFieldLabel = (variableRef: string) =>
    workflowBuilderFormMessageVariables.find((variable) => variable.value === variableRef)?.label ?? '表单字段';

  const handleSelectWorkflowRewriteFormField = (variableRef: string) => {
    setWorkflowRewriteFormVariableRef(variableRef);
    setWorkflowRewriteValue((current) => current || (variableRef ? `已复核：{{${variableRef}}}` : ''));
  };

  const handleSaveWorkflowRewriteFormFieldStep = () => {
    const targetVariableRef = workflowRewriteFormVariableRef.trim();
    const rewriteValue = workflowRewriteValue.trim();

    if (!targetVariableRef || !rewriteValue) {
      return;
    }

    const conditionValue = workflowRewriteConditionValue.trim();
    const fieldLabel = getWorkflowRewriteFormFieldLabel(targetVariableRef);
    const stepIndex = workflowBuilderStepDetails.length + 1;
    const detail: ChannelWorkflowStepDetail = {
      config: {
        postActions: [
          {
            ...(conditionValue
              ? {
                  conditions: [
                    {
                      operator: 'equals',
                      value: conditionValue,
                      variableRef: 'trigger.priority',
                    },
                  ],
                }
              : {}),
            id: `post-action-rewrite-form-field-${stepIndex}`,
            label: '改写表单字段',
            targetVariableRef,
            type: 'rewrite_variable',
            value: rewriteValue,
          },
        ],
        sourceRefs: [`channel:${channelId}`, `workflow-variable:${targetVariableRef}`, 'workflow-variable:trigger.priority'],
      },
      id: `step-rewrite-form-field-${stepIndex}`,
      label: '改写表单字段',
      type: 'update_list_item',
    };

    addWorkflowBuilderStep(`改写表单字段：${fieldLabel}`, detail);
    setActiveWorkflowBuilderModal(null);
  };

  const getWorkflowAgentStepSummary = (step: WorkflowBuilderStepRow) => {
    switch (step.agentStepType) {
      case 'context_injector':
        return '选择上下文：频道可见记录';
      case 'agent_caller':
        return '调用 Agent：市场分析 Agent';
      case 'human_checkpoint':
        return '人工确认：审阅 Agent 输出';
      case 'output_router':
        return '路由输出：写入频道消息';
      case 'external_action_request':
        return '提交外部动作：ActionRequest 意图';
      case 'evaluation_collector':
        return '收集 Agent 评价';
      default:
        return step.label;
    }
  };

  const buildWorkflowAgentStepDetail = (step: WorkflowBuilderStepRow): ChannelWorkflowStepDetail => {
    const channelRef = `channel:${channelId}`;
    const baseConfig = {
      humanCheckpointRequired: step.agentStepType !== 'context_injector' && step.agentStepType !== 'evaluation_collector',
      permissionScope: [channelRef],
      riskLevel: step.agentStepType === 'context_injector' || step.agentStepType === 'evaluation_collector' ? 'L1' : 'L3',
      sourceRefs: [channelRef],
    } satisfies Pick<
      ChannelWorkflowStepDetail['config'],
      'humanCheckpointRequired' | 'permissionScope' | 'riskLevel' | 'sourceRefs'
    >;
    const detailBase = {
      id: `step-${step.agentStepType}-${workflowBuilderStepDetails.length + 1}`,
      label: step.label,
      type: step.agentStepType ?? 'agent_caller',
    } satisfies Pick<ChannelWorkflowStepDetail, 'id' | 'label' | 'type'>;

    switch (step.agentStepType) {
      case 'context_injector':
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            contextScope: {
              channelId,
              permissionScope: [channelRef],
              sourceRefs: [channelRef],
            },
            humanCheckpointRequired: false,
            riskLevel: 'L1',
          },
        };
      case 'human_checkpoint':
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            checkpoint: {
              checkpointReason: '确认是否执行 Agent 建议动作。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'channel_admin',
            },
          },
        };
      case 'output_router':
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            routes: [
              {
                id: 'route-agent-output-message',
                idempotencyKey: `route:message:${channelId}`,
                payloadRef: 'agent-output:latest:summary',
                requiresCheckpoint: true,
                target: 'message',
              },
            ],
          },
        };
      case 'external_action_request':
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            externalAction: {
              operation: 'submit_action_request_intent',
              payloadSchemaRef: 'workflow-action-request-intent.v1',
              receiptSchemaRef: 'external-action-receipt.v1',
              targetSystem: 'ontocore',
            },
            routes: [
              {
                id: 'route-action-request-intent',
                idempotencyKey: `route:action-request:${channelId}`,
                payloadRef: 'agent-output:latest:action_request',
                requiresCheckpoint: true,
                target: 'action_request',
              },
            ],
          },
        };
      case 'evaluation_collector':
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            evaluation: {
              agentRunRef: 'agent-run:latest',
              proposalTarget: 'agent_management',
              ratingOptions: ['useful', 'incorrect', 'incomplete', 'unsafe', 'reusable'],
            },
            humanCheckpointRequired: false,
            riskLevel: 'L1',
          },
        };
      case 'agent_caller':
      default:
        return {
          ...detailBase,
          config: {
            ...baseConfig,
            agent: {
              agentId: 'agent-market-analyst',
              allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
              blockedActions: ['submit_to_ontocore', 'create_project'],
              contextRefs: [`workflow-context:${channelId}`],
              outputSchemaRef: 'workflow-agent-output.v1',
              promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
              purpose: '分析频道上下文并形成可审阅输出',
              source: 'internal',
            },
          },
        };
    }
  };

  const handleSaveWorkflowAgentStep = () => {
    if (!selectedWorkflowAgentStep) {
      return;
    }

    addWorkflowBuilderStep(
      getWorkflowAgentStepSummary(selectedWorkflowAgentStep),
      buildWorkflowAgentStepDetail(selectedWorkflowAgentStep),
    );
    setSelectedWorkflowAgentStep(null);
    setActiveWorkflowBuilderModal(null);
  };

  const handleSaveWorkflowDraft = () => {
    setWorkflowBuilderSaveStatus('正在保存草稿...');
    Promise.resolve(
      onSaveDraft?.({
        ...getWorkflowDraftExecutionPermissionsPayload(),
        ...getWorkflowDraftSchedulePayload(),
        ...(workflowBuilderSourceRefs.length > 0 ? { sourceRefs: workflowBuilderSourceRefs } : {}),
        scope: getWorkflowDraftScopePayload(),
        status: 'draft',
        stepDetails: getWorkflowBuilderStepDetailsPayload(),
        steps: workflowBuilderSteps,
        title: workflowBuilderTitle.trim() || undefined,
        trigger: selectedWorkflowBuilderTrigger,
      }),
    )
      .then(() => setWorkflowBuilderSaveStatus('草稿已保存到此频道'))
      .catch(() => setWorkflowBuilderSaveStatus('草稿保存失败，请稍后重试'));
  };

  const handleSubmitWorkflowPublishReview = () => {
    setWorkflowBuilderSaveStatus('正在提交发布审核...');
    Promise.resolve(
      onSaveDraft?.({
        ...getWorkflowDraftExecutionPermissionsPayload(),
        ...getWorkflowDraftSchedulePayload(),
        ...(workflowBuilderSourceRefs.length > 0 ? { sourceRefs: workflowBuilderSourceRefs } : {}),
        scope: getWorkflowDraftScopePayload(),
        status: 'published',
        stepDetails: getWorkflowBuilderStepDetailsPayload(),
        steps: workflowBuilderSteps,
        title: workflowBuilderTitle.trim() || undefined,
        trigger: selectedWorkflowBuilderTrigger,
      }),
    )
      .then(() => {
        setActiveWorkflowBuilderModal(null);
        setWorkflowBuilderSaveStatus('发布审核已提交');
      })
      .catch(() => setWorkflowBuilderSaveStatus('发布审核提交失败，请稍后重试'));
  };

  const handleDisableWorkflowDraft = (draft: ChannelWorkflowDraft) => {
    setWorkflowBuilderSaveStatus(`正在禁用 ${draft.title}...`);
    Promise.resolve(
      onSaveDraft?.({
        ...(draft.executionPermissions ? { executionPermissions: draft.executionPermissions } : {}),
        ...(draft.schedule ? { schedule: draft.schedule } : {}),
        ...(draft.scope ? { scope: draft.scope } : {}),
        sourceRefs: draft.sourceRefs,
        status: 'disabled',
        stepDetails: draft.stepDetails,
        steps: draft.steps,
        title: draft.title,
        trigger: draft.trigger,
      }),
    )
      .then(() => setWorkflowBuilderSaveStatus(`${draft.title} 已禁用`))
      .catch(() => setWorkflowBuilderSaveStatus(`${draft.title} 禁用失败，请稍后重试`));
  };

  const handleGenerateWorkflowCandidate = () => {
    const prompt = workflowGenerationPrompt.trim();

    if (!prompt) {
      setWorkflowGenerationStatus('请输入工作流目标');
      return;
    }

    if (!onGenerateWorkflowCandidate) {
      setWorkflowGenerationStatus('工作流生成入口暂不可用');
      return;
    }

    setWorkflowGenerationStatus('正在生成候选草稿...');
    Promise.resolve(
      onGenerateWorkflowCandidate({
        prompt,
        sourceRefs: [`channel:${channelId}`],
      }),
    )
      .then((candidate) => {
        setWorkflowGenerationCandidate(candidate);
        setWorkflowGenerationStatus('候选草稿已生成');
      })
      .catch(() => setWorkflowGenerationStatus('候选草稿生成失败，请稍后重试'));
  };

  const handleApplyWorkflowGenerationCandidate = () => {
    if (!workflowGenerationCandidate) {
      return;
    }

    if (hasBlockingWorkflowGenerationIssues(workflowGenerationCandidate)) {
      setWorkflowGenerationStatus('候选草稿存在阻断校验，请调整目标后重新生成。');
      return;
    }

    setWorkflowGenerationStatus('候选草稿已应用');
    applyWorkflowBuilderSource(workflowGenerationCandidate, 'edit');
  };

  const handleOpenWorkflowTestRun = () => {
    if (!latestWorkflowDraft) {
      setWorkflowActivityStatus('请先保存工作流程草稿');
      return;
    }

    setWorkflowTestRunTab('scenario');
    setWorkflowTestRunVariables(buildWorkflowTestRunDefaultVariables(latestWorkflowDraft));
    setActiveWorkflowBuilderModal('test-run');
  };

  const handleRecordWorkflowRun = () => {
    if (!latestWorkflowDraft) {
      setWorkflowActivityStatus('请先保存工作流程草稿');
      return;
    }

    const inputVariables = normalizeWorkflowTestRunVariables(workflowTestRunVariables);

    setWorkflowActivityStatus('正在记录测试运行...');
    Promise.resolve(
      onRecordRun?.(
        latestWorkflowDraft.id,
        getWorkflowTestRunStatus(latestWorkflowDraft),
        Object.keys(inputVariables).length > 0 ? inputVariables : undefined,
      ),
    )
      .then(() => {
        setActiveWorkflowBuilderModal(null);
        setWorkflowActivityStatus('测试运行已记录');
      })
      .catch(() => setWorkflowActivityStatus('测试运行记录失败，请稍后重试'));
  };

  const handleRunWorkflowLink = () => {
    if (!latestWorkflowDraft || latestWorkflowDraft.trigger !== '从链接启动' || !isWorkflowDraftRunnable(latestWorkflowDraft)) {
      setWorkflowBuilderSaveStatus('请先发布从链接启动的工作流程');
      return;
    }

    setWorkflowBuilderSaveStatus('正在启动工作流程链接...');
    Promise.resolve(onRunWorkflowLink?.(latestWorkflowDraft.id))
      .then(() => setWorkflowBuilderSaveStatus('链接启动已记录'))
      .catch(() => setWorkflowBuilderSaveStatus('链接启动失败，请稍后重试'));
  };

  const resetWorkflowActivityFilters = () => {
    setWorkflowActivityFilter('all');
    setWorkflowActivitySourceFilter('all');
    setSelectedWorkflowActivityRunId(null);
    setWorkflowActivitySourceRefsExpanded(false);
  };

  const handleRetryWorkflowRun = (runId: string) => {
    setWorkflowActivityStatus('正在重试失败运行...');
    Promise.resolve(onRetryRun?.(runId))
      .then(() => {
        setWorkflowActivityFilter('all');
        setWorkflowActivityStatus('重试请求已记录');
      })
      .catch(() => setWorkflowActivityStatus('重试失败，请稍后再试'));
  };

  const handleOpenWorkflowFormResponse = (run: ChannelWorkflowRun) => {
    const formStep = getWorkflowFormStepForRun(run);
    const questions = formStep?.config.form?.questions ?? [];

    setSelectedWorkflowFormRunId(run.id);
    setWorkflowFormResponseDraft(
      questions.reduce<WorkflowFormResponseDraft>((draft, question) => {
        draft[question.id] = '';
        return draft;
      }, {}),
    );
    setWorkflowActivityStatus('');
    setActiveWorkflowBuilderModal('form-response');
  };

  const handleSubmitWorkflowFormResponse = () => {
    if (!selectedWorkflowFormRun || !selectedWorkflowFormStep?.config.form || !onSubmitFormResponse) {
      setWorkflowActivityStatus('表单响应提交入口暂不可用');
      return;
    }

    const questions = selectedWorkflowFormStep.config.form.questions;
    const requiredMissingQuestion = questions.find(
      (question) => question.required && !(workflowFormResponseDraft[question.id] ?? '').trim(),
    );

    if (requiredMissingQuestion) {
      setWorkflowActivityStatus(`请填写：${requiredMissingQuestion.label}`);
      return;
    }

    setWorkflowActivityStatus('正在提交表单响应...');
    Promise.resolve(
      onSubmitFormResponse(selectedWorkflowFormRun.id, {
        answers: questions.map((question) => ({
          questionId: question.id,
          value: (workflowFormResponseDraft[question.id] ?? '').trim(),
        })),
        stepId: selectedWorkflowFormStep.id,
      }),
    )
      .then(() => {
        setActiveWorkflowBuilderModal(null);
        setSelectedWorkflowFormRunId(null);
        setWorkflowActivityFilter('all');
        setWorkflowActivityStatus('表单响应已提交');
      })
      .catch(() => setWorkflowActivityStatus('表单响应提交失败，请稍后重试'));
  };

  const handleRunWorkflowAgentStep = (run: ChannelWorkflowRun) => {
    const draft = getWorkflowDraftForRun(run);
    const agentStep = draft?.stepDetails?.find((step) => step.type === 'agent_caller');

    if (!agentStep || !onRunAgentStep) {
      setWorkflowActivityStatus('Agent 步骤运行入口暂不可用');
      return;
    }

    setWorkflowActivityStatus('正在运行 Agent 步骤...');
    Promise.resolve(onRunAgentStep(run.id, agentStep.id))
      .then(() => setWorkflowActivityStatus('Agent 步骤已运行'))
      .catch(() => setWorkflowActivityStatus('Agent 步骤运行失败，请稍后重试'));
  };

  const handleOpenWorkflowCheckpoint = (run: ChannelWorkflowRun) => {
    const routes = getWorkflowOutputRoutesForRun(run);

    setSelectedWorkflowCheckpointRunId(run.id);
    setSelectedWorkflowRouteIds(routes.map((route) => route.id));
    setWorkflowActivityStatus('');
    setActiveWorkflowBuilderModal('agent-checkpoint');
  };

  const toggleSelectedWorkflowRoute = (routeId: string) => {
    setSelectedWorkflowRouteIds((current) =>
      current.includes(routeId) ? current.filter((item) => item !== routeId) : [...current, routeId],
    );
  };

  const handleSubmitWorkflowCheckpoint = (decision: 'approved' | 'needs_changes' | 'rejected') => {
    if (!selectedWorkflowCheckpointRun || !onDecideCheckpoint) {
      setWorkflowActivityStatus('Checkpoint 决策入口暂不可用');
      return;
    }

    const checkpointStep = getWorkflowCheckpointStepForRun(selectedWorkflowCheckpointRun);

    if (!checkpointStep) {
      setWorkflowActivityStatus('没有可审阅的 Agent checkpoint');
      return;
    }

    setWorkflowActivityStatus('正在提交 checkpoint 决策...');
    Promise.resolve(
      onDecideCheckpoint(selectedWorkflowCheckpointRun.id, checkpointStep.id, {
        comment:
          decision === 'approved'
            ? '批准执行选中的 Agent 建议动作。'
            : decision === 'needs_changes'
              ? '需要 Agent 补充证据后再审阅。'
              : '拒绝本次 Agent 输出路由。',
        decision,
        selectedActionSuggestionIds: decision === 'approved' ? selectedWorkflowRouteIds : [],
      }),
    )
      .then(() => {
        setActiveWorkflowBuilderModal(null);
        setSelectedWorkflowCheckpointRunId(null);
        setSelectedWorkflowRouteIds([]);
        setWorkflowActivityFilter('all');
        setWorkflowActivityStatus(
          decision === 'approved'
            ? 'Checkpoint 已批准，动作已进入路由'
            : decision === 'needs_changes'
              ? 'Checkpoint 已退回修改'
              : 'Checkpoint 已拒绝',
        );
      })
      .catch(() => setWorkflowActivityStatus('Checkpoint 决策提交失败，请稍后重试'));
  };

  const handleOpenWorkflowAgentEvaluation = (run: ChannelWorkflowRun) => {
    setSelectedWorkflowEvaluationRunId(run.id);
    setWorkflowEvaluationCritique('');
    setWorkflowEvaluationImprovement('');
    setWorkflowEvaluationRating('');
    setWorkflowEvaluationRecommendToChannel(false);
    setWorkflowActivityStatus('');
    setActiveWorkflowBuilderModal('agent-evaluation');
  };

  const handleSubmitWorkflowAgentEvaluation = () => {
    if (!selectedWorkflowEvaluationRun || !onCollectAgentEvaluation) {
      setWorkflowActivityStatus('Agent 评价入口暂不可用');
      return;
    }

    const agentRun = getWorkflowAgentRunForRun(selectedWorkflowEvaluationRun);

    if (!agentRun) {
      setWorkflowActivityStatus('没有可评价的 Agent run');
      return;
    }

    if (!workflowEvaluationRating) {
      setWorkflowActivityStatus('请选择 Agent 输出评价');
      return;
    }

    setWorkflowActivityStatus('正在提交 Agent 评价...');
    Promise.resolve(
      onCollectAgentEvaluation(selectedWorkflowEvaluationRun.id, {
        agentRunId: agentRun.id,
        critique: workflowEvaluationCritique.trim() || undefined,
        improvementSuggestion: workflowEvaluationImprovement.trim() || undefined,
        rating: workflowEvaluationRating,
        recommendation: workflowEvaluationRecommendToChannel ? 'recommend_to_channel' : undefined,
      }),
    )
      .then(() => {
        setActiveWorkflowBuilderModal(null);
        setSelectedWorkflowEvaluationRunId(null);
        setWorkflowEvaluationCritique('');
        setWorkflowEvaluationImprovement('');
        setWorkflowEvaluationRating('');
        setWorkflowEvaluationRecommendToChannel(false);
        setWorkflowActivityFilter('all');
        setWorkflowActivityStatus('Agent 评价已提交');
      })
      .catch(() => setWorkflowActivityStatus('Agent 评价提交失败，请稍后重试'));
  };

  const selectedScopeOption = workflowScopeOptions.find((option) => option.kind === workflowBuilderScopeKind);
  const workflowPublishReadChannelIds = parseWorkflowReadChannelIds(workflowBuilderReadChannelIdsDraft);
  const workflowPublishAgentStepCount = workflowBuilderStepDetails.filter((step) =>
    workflowRuntimeStepTypes.has(step.type),
  ).length;
  const workflowPublishHighRiskStepCount = workflowBuilderStepDetails.filter(
    (step) => step.config.riskLevel === 'L2' || step.config.riskLevel === 'L3' || step.config.riskLevel === 'L4',
  ).length;
  const workflowPublishHasHumanCheckpoint = workflowBuilderStepDetails.some(
    (step) => step.type === 'human_checkpoint',
  );
  const workflowPublishUnresolvedJumpTargets = getWorkflowBuilderUnresolvedJumpTargets();
  const workflowPublishJumpRouteRisks = workflowBuilderJumpRouteHints.filter((routeHint) => routeHint.risk);
  const workflowPublishJumpRouteRiskApprovalLabel =
    workflowBuilderScopeKind === 'public'
      ? '超级管理员审批'
      : workflowBuilderScopeKind === 'personal'
        ? '作者本人确认'
        : '频道管理员审批';
  const workflowPublishCandidateSourceContext =
    workflowBuilderSourceContext?.kind === 'candidate' ? workflowBuilderSourceContext.candidate : undefined;
  const workflowPublishDraftSourceContext =
    workflowBuilderSourceContext?.kind === 'draft' && workflowBuilderSourceContext.mode === 'edit'
      ? workflowBuilderSourceContext.draft
      : undefined;
  const workflowPublishOriginalDraft = workflowPublishDraftSourceContext
    ? workflowDrafts.find((draft) => draft.id === workflowPublishDraftSourceContext.id)
    : undefined;
  const workflowPublishOriginalStepOrder = workflowPublishOriginalDraft?.steps.join(' -> ');
  const workflowPublishCurrentStepOrder = workflowBuilderSteps.join(' -> ');
  const workflowPublishStepOrderSummary =
    workflowPublishOriginalStepOrder && workflowPublishOriginalStepOrder !== workflowPublishCurrentStepOrder
      ? `${workflowPublishOriginalStepOrder} 改为 ${workflowPublishCurrentStepOrder}`
      : workflowPublishCurrentStepOrder
        ? `未改变：${workflowPublishCurrentStepOrder}`
        : '尚未配置步骤';
  const workflowPublishTitleSummary =
    workflowPublishOriginalDraft && workflowPublishOriginalDraft.title.trim() !== workflowBuilderTitle.trim()
      ? `${workflowPublishOriginalDraft.title} 改为 ${workflowBuilderTitle.trim()}`
      : workflowBuilderTitle.trim();
  const workflowPublishSourceRefsSummary =
    workflowBuilderSourceRefs.length > 0 ? workflowBuilderSourceRefs.join('、') : '无来源引用';
  const workflowPublishCandidateValidationIssues = workflowPublishCandidateSourceContext?.validationIssues ?? [];
  const workflowPublishBlockingCandidateValidationIssues = workflowPublishCandidateValidationIssues.filter(
    (issue) => issue.severity === 'error',
  );
  const workflowPublishWarningCandidateValidationIssues = workflowPublishCandidateValidationIssues.filter(
    (issue) => issue.severity !== 'error',
  );
  const workflowPublishTemplateSourceRef = workflowBuilderSourceRefs.find((sourceRef) =>
    sourceRef.startsWith('workflow-template:'),
  );
  const workflowPublishTemplate =
    workflowBuilderTemplatePresets.find(
      (template) => workflowPublishTemplateSourceRef === `workflow-template:${template.id}`,
    ) ?? undefined;
  const handleOpenWorkflowTemplateImpactReview = () => {
    if (workflowPublishTemplate) {
      setSelectedWorkflowTemplateId(workflowPublishTemplate.id);
    }
    setWorkflowTemplateTab('impact');
    setActiveWorkflowBuilderModal('template-library');
  };
  const workflowPublishFirstUnresolvedJumpTarget = workflowPublishUnresolvedJumpTargets[0];
  const workflowPublishChecklistItems: WorkflowPublishChecklistItem[] = [
    ...(workflowPublishTemplate
      ? [
          createWorkflowPublishChecklistItem({
            actionLabel: '查看模板影响',
            detail: `${workflowPublishTemplate.label} · ${workflowPublishTemplate.trigger} · ${workflowPublishTemplate.steps.length} 个步骤`,
            id: 'template-publish-assumptions',
            onAction: handleOpenWorkflowTemplateImpactReview,
            reviewer: `确认：${workflowPublishJumpRouteRiskApprovalLabel}`,
            severity: 'attention',
            status: '需要确认模板假设',
            title: '模板发布确认',
          }),
        ]
      : []),
    ...(workflowPublishBlockingCandidateValidationIssues.length > 0 ||
    workflowPublishWarningCandidateValidationIssues.length > 0
      ? [
          createWorkflowPublishChecklistItem({
            actionLabel: '查看候选详情',
            detail: workflowPublishCandidateValidationIssues.map((issue) => issue.message).join('；'),
            id: 'candidate-validation',
            onAction: workflowPublishCandidateSourceContext
              ? () => setActiveWorkflowBuilderModal('workflow-generation')
              : undefined,
            reviewer:
              workflowPublishBlockingCandidateValidationIssues.length > 0
                ? '整改：回到候选详情修正目标或手动调整草稿'
                : '提醒：保留这些提醒进入发布审核',
            severity: workflowPublishBlockingCandidateValidationIssues.length > 0 ? 'blocking' : 'attention',
            status: workflowPublishBlockingCandidateValidationIssues.length > 0 ? '阻塞发布' : '建议继续确认',
            title: 'AI 候选校验',
          }),
        ]
      : []),
    ...(workflowPublishUnresolvedJumpTargets.length > 0
      ? [
          createWorkflowPublishChecklistItem({
            actionLabel: '修复跳转目标',
            detail: `${workflowPublishUnresolvedJumpTargets.length} 个目标步骤需要补齐`,
            id: 'unresolved-jump-targets',
            onAction: workflowPublishFirstUnresolvedJumpTarget
              ? () =>
                  handleOpenWorkflowJumpTargetRepair(
                    `${workflowPublishFirstUnresolvedJumpTarget.sourceStepLabel}：${workflowPublishFirstUnresolvedJumpTarget.targetStepLabel}`,
                  )
              : undefined,
            reviewer: '整改：新增目标步骤或改为选择已有步骤',
            severity: 'blocking',
            status: '阻塞发布',
            title: '待解析跳转目标',
          }),
        ]
      : []),
    ...(workflowPublishJumpRouteRisks.length > 0
      ? [
          createWorkflowPublishChecklistItem({
            detail: '整改：确认回跳或自跳不会重复执行',
            id: 'jump-route-risks',
            reviewer: `审批：${workflowPublishJumpRouteRiskApprovalLabel}`,
            severity: 'attention',
            status: `需要确认：${workflowPublishJumpRouteRisks.length} 条路径`,
            title: '跳转路径风险',
          }),
        ]
      : []),
    ...(workflowPublishHighRiskStepCount > 0
      ? [
          createWorkflowPublishChecklistItem({
            actionLabel: workflowPublishHasHumanCheckpoint ? undefined : '添加人工确认步骤',
            detail: `${workflowPublishHighRiskStepCount} 个 L2+ 节点`,
            id: 'high-risk-steps',
            onAction: workflowPublishHasHumanCheckpoint ? undefined : handleOpenWorkflowHumanCheckpointRemediation,
            reviewer: workflowPublishHasHumanCheckpoint
              ? '审批：人工确认节点已配置'
              : '整改：缺少人工确认会保留为发布审核风险',
            severity: workflowPublishHasHumanCheckpoint ? 'ready' : 'attention',
            status: workflowPublishHasHumanCheckpoint ? '已配置人工确认' : '需要补充人工确认',
            title: '高风险节点',
          }),
        ]
      : []),
  ];
  const workflowPublishBlockingCount = workflowPublishChecklistItems.filter(
    (item) => item.severity === 'blocking',
  ).length;
  const workflowPublishAttentionCount = workflowPublishChecklistItems.filter(
    (item) => item.severity === 'attention',
  ).length;
  const workflowPublishReadinessStatusClass =
    workflowPublishBlockingCount > 0
      ? 'workflow_error'
      : workflowPublishAttentionCount > 0
        ? 'awaiting_user_action'
        : 'complete';
  const workflowPublishReadinessSummary =
    workflowPublishBlockingCount > 0
      ? `先处理 ${workflowPublishBlockingCount} 个阻塞项`
      : workflowPublishAttentionCount > 0
        ? `还需确认 ${workflowPublishAttentionCount} 个发布点`
        : '可以提交发布审核';
  const workflowPublishReadinessDetail =
    workflowPublishBlockingCount > 0
      ? '先完成阻塞修复，再进入管理员或作者审批。'
      : workflowPublishAttentionCount > 0
        ? '当前没有阻塞项，但还有需要确认的风险或治理动作。'
        : '当前草稿已经满足发布审核前的基础条件。';

  const renderWorkflowActivityLog = () => {
    const activityRun = selectedWorkflowActivityRun;
    const activityDraft = activityRun ? getWorkflowDraftForRun(activityRun) : undefined;
    const activitySourceTrace = getWorkflowDraftSourceTrace(activityDraft);
    const activityAgentStep = activityRun ? getWorkflowAgentStepForRun(activityRun) : undefined;
    const activityAgentRun = activityRun ? getWorkflowAgentRunForRun(activityRun) : undefined;
    const activityCheckpointStep = activityRun ? getWorkflowCheckpointStepForRun(activityRun) : undefined;
    const activityEvaluationStep = activityRun ? getWorkflowEvaluationStepForRun(activityRun) : undefined;
    const activityEvaluationAuditEvent = activityRun ? getWorkflowEvaluationAuditEventForRun(activityRun) : undefined;
    const activityOutputRoutes = activityRun ? getWorkflowOutputRoutesForRun(activityRun) : [];
    const activityRouteAuditEvents = activityRun ? getWorkflowRouteAuditEventsForRun(activityRun) : [];
    const activityOutboxReceipts = activityRun ? getWorkflowOutboxReceiptsForRun(activityRun) : [];
    const activityRoutedTargets = activityRouteAuditEvents.flatMap((event) =>
      Array.isArray(event.metadata?.routedTargets)
        ? event.metadata.routedTargets.filter((target): target is string => typeof target === 'string')
        : [],
    );
    const activityOutputRouteTargets = activityOutputRoutes.map((route) => route.target);
    const activityOutputRouteTargetSet = new Set<string>(activityOutputRouteTargets);
    const activityRoutedTargetSet = new Set(activityRoutedTargets);
    const orderedRoutedTargets = [
      ...activityOutputRouteTargets.filter((target) => activityRoutedTargetSet.has(target)),
      ...Array.from(activityRoutedTargetSet).filter((target) => !activityOutputRouteTargetSet.has(target)),
    ];
    const activityAgentSourceRefs =
      activityRun && activityAgentRun ? getWorkflowAgentVisibleSourceRefs(activityRun, activityAgentRun) : [];
    const activityAgentPermissionScope = activityAgentStep?.config.permissionScope ?? [];
    const activityAgentSuggestedActions = activityOutputRoutes.map((route) => getWorkflowRouteLabel(route.target));
    const activityFormStep = activityRun ? getWorkflowFormStepForRun(activityRun) : undefined;

    return (
      <div className="slack-workflow-builder-canvas">
        <section className="slack-workflow-builder-card slack-workflow-activity-card" aria-label="工作流程活动日志">
          <div className="slack-workflow-builder-card-heading">
            <span>Activity log</span>
            <h2>工作流程活动日志</h2>
          </div>
          <div className="slack-workflow-activity-summary">
            <div>
              <strong>{workflowRuns.length}</strong>
              <span>最近运行</span>
            </div>
            <div>
              <strong>{workflowRuns.filter((run) => run.status === 'workflow_error').length}</strong>
              <span>错误</span>
            </div>
            <div>
              <strong>{workflowRuns.filter((run) => run.retryAvailable).length}</strong>
              <span>可重试</span>
            </div>
          </div>
          <div className="slack-workflow-activity-toolbar" aria-label="工作流程活动状态筛选">
            {workflowActivityFilters.map((filter) => (
              <button
                className={workflowActivityFilter === filter ? 'active' : undefined}
                key={filter}
                onClick={() => {
                  setWorkflowActivityFilter(filter);
                  setSelectedWorkflowActivityRunId(null);
                  setWorkflowActivitySourceRefsExpanded(false);
                }}
                type="button"
              >
                {workflowRunStatusLabels[filter]}
              </button>
            ))}
          </div>
          <div className="slack-workflow-activity-toolbar" aria-label="工作流程来源筛选" role="group">
            {workflowActivitySourceFilters.map((filter) => (
              <button
                className={workflowActivitySourceFilter === filter.id ? 'active' : undefined}
                key={filter.id}
                onClick={() => {
                  setWorkflowActivitySourceFilter(filter.id);
                  setSelectedWorkflowActivityRunId(null);
                  setWorkflowActivitySourceRefsExpanded(false);
                }}
                type="button"
              >
                {filter.label}
              </button>
            ))}
          </div>
          {isWorkflowActivityFilterActive ? (
            <div className="slack-workflow-activity-filter-summary" role="status" aria-label="活动筛选摘要">
              <span>
                {`筛选中：${workflowActivityFilterSummaryParts.join(' · ')}，${filteredWorkflowRuns.length}/${workflowRuns.length} 条`}
              </span>
              <button className="ghost-action compact-action" onClick={resetWorkflowActivityFilters} type="button">
                清空活动筛选
              </button>
            </div>
          ) : null}
          <div className="slack-workflow-operator-split">
            <div className="slack-workflow-activity-list">
              {filteredWorkflowRuns.length > 0 ? (
                filteredWorkflowRuns.map((run) => {
                  const formStep = getWorkflowFormStepForRun(run);
                  const draft = getWorkflowDraftForRun(run);
                  const checkpointStep = getWorkflowCheckpointStepForRun(run);
                  const isSelected = activityRun?.id === run.id;
                  const sourceTrace = getWorkflowDraftSourceTrace(draft);

                  return (
                    <article className={`slack-workflow-activity-row${isSelected ? ' selected' : ''}`} key={run.id}>
                      <div className="slack-workflow-activity-row-main">
                        <span className={`slack-workflow-run-status ${run.status}`}>
                          状态：{workflowRunStatusLabels[run.status]}
                        </span>
                        <h3>{run.title}</h3>
                        <p>
                          {run.trigger} · {run.startedAt}
                        </p>
                        {run.failureReason ? <p className="slack-workflow-run-error">{run.failureReason}</p> : null}
                        <div className="slack-workflow-run-steps" aria-label={`${run.title} 步骤状态`}>
                          {run.stepResults.map((step, index) => (
                            <span className={`slack-workflow-run-step ${step.status}`} key={`${run.id}-${step.step}-${index}`}>
                              <span>
                                {index + 1}. {step.step}
                              </span>
                              <small>{workflowRunStepStatusLabels[step.status]}</small>
                            </span>
                          ))}
                        </div>
                        <div className="slack-workflow-governance-summary">
                          <p>{draft ? `关联草稿：${draft.title}` : '未找到关联草稿'}</p>
                          <p>{draft ? `来源：${sourceTrace.label} · ${sourceTrace.detail}` : '来源：未知'}</p>
                          <p>{checkpointStep ? '当前等待人工审批' : '无人工审批阻塞'}</p>
                          <p>{formStep && run.status === 'awaiting_user_action' ? '当前等待表单响应' : '无表单阻塞'}</p>
                        </div>
                      </div>
                      <div className="slack-workflow-activity-row-side">
                        <span>{run.retryCount > 0 ? `重试 ${run.retryCount} 次` : '未重试'}</span>
                        <button
                          className="ghost-action compact-action"
                          onClick={() => {
                            setSelectedWorkflowActivityRunId(run.id);
                            setWorkflowActivitySourceRefsExpanded(false);
                          }}
                          type="button"
                        >
                          <Search size={14} aria-hidden="true" />
                          查看详情 {run.title}
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="slack-workflow-activity-empty">
                  <History size={18} aria-hidden="true" />
                  <strong>{isWorkflowActivityFilterActive ? '当前筛选没有匹配记录' : '暂无匹配的活动记录'}</strong>
                  <span>
                    {isWorkflowActivityFilterActive
                      ? '清空筛选后可查看全部运行记录。'
                      : '运行或重试工作流程后，会在这里看到状态、错误和审计线索。'}
                  </span>
                  {isWorkflowActivityFilterActive ? (
                    <button className="ghost-action compact-action" onClick={resetWorkflowActivityFilters} type="button">
                      清空活动筛选
                    </button>
                  ) : null}
                </div>
              )}
            </div>

            <aside className="slack-workflow-operator-panel" aria-label="运行详情">
              {activityRun ? (
                <>
                  <div className="slack-workflow-operator-header">
                    <span className={`slack-workflow-run-status ${activityRun.status}`}>
                      状态：{workflowRunStatusLabels[activityRun.status]}
                    </span>
                    <h3>{activityRun.title}</h3>
                    <p>
                      {activityRun.trigger} · {activityRun.startedAt}
                    </p>
                  </div>
                  <div className="slack-workflow-operator-actions">
                    {activityDraft?.stepDetails?.some((step) => step.type === 'agent_caller') && !activityAgentRun ? (
                      <button
                        className="ghost-action compact-action"
                        onClick={() => handleRunWorkflowAgentStep(activityRun)}
                        type="button"
                      >
                        <Zap size={14} aria-hidden="true" />
                        运行 Agent 步骤
                      </button>
                    ) : null}
                    {activityCheckpointStep ? (
                      <button
                        className="primary-action compact"
                        onClick={() => handleOpenWorkflowCheckpoint(activityRun)}
                        type="button"
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        审阅 Agent 输出
                      </button>
                    ) : null}
                    {activityEvaluationStep && activityAgentRun && !activityEvaluationAuditEvent ? (
                      <button
                        className="ghost-action compact-action"
                        onClick={() => handleOpenWorkflowAgentEvaluation(activityRun)}
                        type="button"
                      >
                        <Smile size={14} aria-hidden="true" />
                        评价 Agent 输出
                      </button>
                    ) : null}
                    {activityRun.status === 'awaiting_user_action' && activityFormStep ? (
                      <button
                        className="primary-action compact"
                        onClick={() => handleOpenWorkflowFormResponse(activityRun)}
                        type="button"
                      >
                        <FileText size={14} aria-hidden="true" />
                        填写表单响应
                      </button>
                    ) : null}
                    {activityRun.retryAvailable ? (
                      <button
                        className="ghost-action compact-action"
                        onClick={() => handleRetryWorkflowRun(activityRun.id)}
                        type="button"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        重试失败运行
                      </button>
                    ) : null}
                  </div>
                  <section className="slack-workflow-operator-section">
                    <div className="slack-workflow-operator-section-heading">
                      <h4>步骤状态</h4>
                      <span>{activityRun.stepResults.length} 条记录</span>
                    </div>
                    <div className="slack-workflow-run-steps" aria-label={`${activityRun.title} 详情步骤状态`}>
                      {activityRun.stepResults.map((step, index) => (
                        <span className={`slack-workflow-run-step ${step.status}`} key={`${activityRun.id}-detail-${step.step}-${index}`}>
                          <span>
                            {index + 1}. {step.step}
                          </span>
                          <small>{workflowRunStepStatusLabels[step.status]}</small>
                        </span>
                      ))}
                    </div>
                    {activityRun.failureReason ? <p className="slack-workflow-run-error">{activityRun.failureReason}</p> : null}
                  </section>
                  {activityDraft ? (
                    <section
                      aria-label={`${activityRun.title} 草稿来源`}
                      className="slack-workflow-operator-section"
                      role="region"
                    >
                      <div className="slack-workflow-operator-section-heading">
                        <h4>草稿来源</h4>
                        <span>{activitySourceTrace.label}</span>
                      </div>
                      <div className="slack-workflow-operator-grid">
                        <div className="slack-workflow-agent-card">
                          <span>{activitySourceTrace.label}</span>
                          <strong>{activitySourceTrace.detail}</strong>
                          {activitySourceTrace.sourceRef ? <small>{activitySourceTrace.sourceRef}</small> : null}
                          {activitySourceTrace.sourceRefs.length > 0 ? (
                            <>
                              <button
                                className="ghost-action compact-action"
                                onClick={() => setWorkflowActivitySourceRefsExpanded((expanded) => !expanded)}
                                type="button"
                              >
                                {workflowActivitySourceRefsExpanded ? '收起 sourceRefs' : '显示 sourceRefs'}
                              </button>
                              {workflowActivitySourceRefsExpanded ? (
                                <small>refs {activitySourceTrace.sourceRefs.join('、')}</small>
                              ) : null}
                            </>
                          ) : null}
                        </div>
                      </div>
                    </section>
                  ) : null}
                  {activityDraft?.stepDetails?.some((step) => step.type === 'agent_caller') ? (
                    <section className="slack-workflow-operator-section" aria-label={`${activityRun.title} Agent 活动`}>
                      <div className="slack-workflow-operator-section-heading">
                        <h4>Agent 活动</h4>
                        <span>{activityAgentRun ? '已有运行记录' : '尚未运行'}</span>
                      </div>
                      <div className="slack-workflow-operator-grid">
                        {activityAgentRun ? (
                          <div className="slack-workflow-agent-card">
                            <span>Agent run</span>
                            <strong>{activityAgentRun.id}</strong>
                            <small>
                              {activityAgentRun.status} · {activityAgentRun.riskLevel} · {activityAgentRun.approvalStatus}
                            </small>
                            {activityAgentSourceRefs.length > 0 ? <small>来源 {activityAgentSourceRefs.join('、')}</small> : null}
                            {activityAgentPermissionScope.length > 0 ? (
                              <small>权限 {activityAgentPermissionScope.join('、')}</small>
                            ) : null}
                            {activityAgentSuggestedActions.length > 0 ? (
                              <small>建议动作 {activityAgentSuggestedActions.join('、')}</small>
                            ) : null}
                            {activityAgentRun.outputSummary ? <p>{activityAgentRun.outputSummary}</p> : null}
                          </div>
                        ) : (
                          <div className="slack-workflow-agent-card">
                            <span>Agent run</span>
                            <strong>尚未运行 Agent 步骤</strong>
                          </div>
                        )}
                        {activityCheckpointStep ? (
                          <div className="slack-workflow-agent-card">
                            <span>Checkpoint</span>
                            <strong>等待人工确认</strong>
                            <small>
                              {activityCheckpointStep.config.checkpoint?.checkpointReason ?? '审阅 Agent 输出后继续。'}
                            </small>
                            {activityOutputRoutes.length > 0 ? (
                              <p>{activityOutputRoutes.map((route) => getWorkflowRouteLabel(route.target)).join('、')}</p>
                            ) : null}
                          </div>
                        ) : null}
                        {orderedRoutedTargets.length > 0 ? (
                          <div className="slack-workflow-agent-card">
                            <span>Output routed</span>
                            <strong>已路由到 {orderedRoutedTargets.map(getWorkflowRouteLabel).join('、')}</strong>
                          </div>
                        ) : null}
                        {activityEvaluationAuditEvent ? (
                          <div className="slack-workflow-agent-card">
                            <span>Agent evaluation</span>
                            <strong>评价已记录</strong>
                            <small>
                              {typeof activityEvaluationAuditEvent.metadata?.rating === 'string'
                                ? activityEvaluationAuditEvent.metadata.rating
                                : 'rating recorded'}
                              {typeof activityEvaluationAuditEvent.metadata?.recommendation === 'string'
                                ? ` · ${activityEvaluationAuditEvent.metadata.recommendation}`
                                : ''}
                            </small>
                          </div>
                        ) : null}
                      </div>
                    </section>
                  ) : null}
                  {activityOutboxReceipts.length > 0 ? (
                    <section className="slack-workflow-operator-section" aria-label={`${activityRun.title} 外部回执`}>
                      <div className="slack-workflow-operator-section-heading">
                        <h4>外部回执</h4>
                        <span>{activityOutboxReceipts.length} 条</span>
                      </div>
                      <div className="slack-workflow-operator-grid">
                        {activityOutboxReceipts.map((receipt) => (
                          <div className="slack-workflow-agent-card" key={receipt.id}>
                            <span>External receipt</span>
                            <strong>{getWorkflowExternalReceiptTitle(receipt)}</strong>
                            <small>{getWorkflowExternalReceiptMeta(receipt)}</small>
                            {getWorkflowExternalReceiptSummary(receipt) ? (
                              <p>{getWorkflowExternalReceiptSummary(receipt)}</p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null}
                </>
              ) : (
                <div className="slack-workflow-operator-empty">
                  <History size={18} aria-hidden="true" />
                  <strong>选择一条运行记录</strong>
                  <span>右侧会显示步骤状态、Agent 活动、外部回执和可执行动作。</span>
                </div>
              )}
            </aside>
          </div>
          {workflowActivityStatus ? <p className="channel-tool-draft-status">{workflowActivityStatus}</p> : null}
        </section>
      </div>
    );
  };

  const renderWorkflowBuilderModal = () => {
    if (activeWorkflowBuilderModal === 'template-library') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="工作流模板库"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>场景模板</span>
                <h2>工作流模板库</h2>
              </div>
              <button
                aria-label="关闭工作流模板库"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>当前上下文</span>
                <strong>#{channelName}</strong>
                <p>选择模板只会填充当前构建器，后续仍通过保存草稿、测试运行和发布审核推进。</p>
                <div className="slack-workflow-variable-row">
                  <code>template</code>
                  <small>{selectedWorkflowTemplate.label}</small>
                </div>
              </section>
              <div className="slack-workflow-tabbar" role="tablist" aria-label="模板库配置">
                {[
                  { id: 'recommended', label: '推荐' },
                  { id: 'triggers', label: '触发场景' },
                  { id: 'impact', label: '影响' },
                ].map((tab) => (
                  <button
                    aria-selected={workflowTemplateTab === tab.id}
                    className={workflowTemplateTab === tab.id ? 'active' : undefined}
                    key={tab.id}
                    onClick={() => setWorkflowTemplateTab(tab.id as WorkflowTemplateTab)}
                    role="tab"
                    type="button"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {workflowTemplateTab === 'recommended' ? (
                <section className="slack-workflow-detail-card">
                  <span>推荐模板</span>
                  <div className="slack-workflow-picker-list" aria-label="推荐工作流模板">
                    {workflowBuilderTemplatePresets.map((template) => (
                      <button
                        aria-pressed={selectedWorkflowTemplate.id === template.id}
                        className={`slack-workflow-picker-row${
                          selectedWorkflowTemplate.id === template.id ? ' active' : ''
                        }`}
                        key={template.id}
                        onClick={() => setSelectedWorkflowTemplateId(template.id)}
                        type="button"
                      >
                        <span className="slack-workflow-picker-row-icon">
                          <FileText size={17} aria-hidden="true" />
                        </span>
                        <span>
                          <strong>{template.label}</strong>
                          <small>{template.description}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
              {workflowTemplateTab === 'triggers' ? (
                <section className="slack-workflow-detail-card">
                  <span>触发场景</span>
                  <p>{selectedWorkflowTemplate.description}</p>
                  <div className="slack-workflow-variable-row">
                    <code>trigger</code>
                    <small>{selectedWorkflowTemplate.trigger}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>category</code>
                    <small>{selectedWorkflowTemplate.category}</small>
                  </div>
                  <ol className="channel-workflow-step-list">
                    {selectedWorkflowTemplate.steps.map((step, index) => (
                      <li key={`${selectedWorkflowTemplate.id}-${step}`}>
                        <span>{index + 1}</span>
                        <div className="channel-workflow-step-body">
                          <strong>{step}</strong>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
              {workflowTemplateTab === 'impact' ? (
                <section className="slack-workflow-detail-card">
                  <span>影响预览</span>
                  <p>模板只会填充构建器，不会保存或发布。</p>
                  <p>不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。</p>
                  <div className="slack-workflow-variable-row">
                    <code>risk</code>
                    <small>{selectedWorkflowTemplate.riskLevel}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>use</code>
                    <small>{selectedWorkflowTemplate.impact}</small>
                  </div>
                </section>
              ) : null}
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button className="primary-action compact" onClick={handleApplyWorkflowTemplate} type="button">
                应用模板
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'test-run') {
      const draft = latestWorkflowDraft;
      const testRunSummary = draft?.testRunSummary;
      const testRunStatus = draft ? getWorkflowTestRunStatus(draft) : 'complete';
      const testRunVariables = Object.entries(workflowTestRunVariables);
      const hasExternalActionStep = Boolean(
        draft?.stepDetails?.some((step) => step.type === 'external_action_request'),
      );

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="工作流测试运行"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>测试沙盒</span>
                <h2>工作流测试运行</h2>
              </div>
              <button
                aria-label="关闭工作流测试运行"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>当前草稿</span>
                <strong>{draft?.title ?? '未保存工作流程'}</strong>
                <p>触发器：{draft?.trigger ?? '未选择'}</p>
                  <div className="slack-workflow-variable-row">
                    <code>status</code>
                    <small>{workflowRunStatusLabels[testRunStatus]}</small>
                  </div>
                  {testRunSummary ? (
                    <div className="slack-workflow-variable-row">
                      <code>dry-run</code>
                      <small>
                        {testRunSummary.stepCount} 个步骤 · {testRunSummary.runtimeStepCount} 个运行节点 · 外部动作{' '}
                        {testRunSummary.externalActionCount}
                      </small>
                    </div>
                  ) : null}
                </section>
              <div className="slack-workflow-tabbar" role="tablist" aria-label="测试运行配置">
                {[
                  { id: 'scenario', label: '场景' },
                  { id: 'variables', label: '变量' },
                  { id: 'impact', label: '影响' },
                ].map((tab) => (
                  <button
                    aria-selected={workflowTestRunTab === tab.id}
                    className={workflowTestRunTab === tab.id ? 'active' : undefined}
                    key={tab.id}
                    onClick={() => setWorkflowTestRunTab(tab.id as WorkflowTestRunTab)}
                    role="tab"
                    type="button"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {workflowTestRunTab === 'scenario' ? (
                <section className="slack-workflow-detail-card">
                  <span>场景触发</span>
                  <p>使用当前已保存草稿记录一次本地测试运行，验证触发变量、条件分支和 Activity 展示。</p>
                  <div className="slack-workflow-variable-row">
                    <code>draft</code>
                    <small>{draft?.id ?? 'not-saved'}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>trigger</code>
                    <small>{draft?.trigger ?? selectedWorkflowBuilderTrigger}</small>
                  </div>
                </section>
              ) : null}
              {workflowTestRunTab === 'variables' ? (
                <section className="slack-workflow-detail-card">
                  <span>触发变量</span>
                  <p>只发送非空变量；可用变量会进入后续消息模板、条件分支和跳转判断。</p>
                  <div className="slack-workflow-schedule-grid">
                    {testRunVariables.map(([key, value]) => (
                      <label key={key}>
                        <span>{key}</span>
                        <input
                          aria-label={key}
                          onChange={(event) =>
                            setWorkflowTestRunVariables((variables) => ({
                              ...variables,
                              [key]: event.target.value,
                            }))
                          }
                          type="text"
                          value={value}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              ) : null}
              {workflowTestRunTab === 'impact' ? (
                <section className="slack-workflow-detail-card">
                  <span>影响预览</span>
                  <p>将在 Activity log 中记录本地测试运行。</p>
                  <p>不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。</p>
                  <div className="slack-workflow-variable-row">
                    <code>steps</code>
                    <small>{draft?.steps.length ?? 0} 个步骤</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>external</code>
                    <small>{hasExternalActionStep ? '外部动作会等待本地回执' : '无外部动作步骤'}</small>
                  </div>
                  {testRunSummary?.variableKeys.length ? (
                    <div className="slack-workflow-variable-row">
                      <code>variables</code>
                      <small>{testRunSummary.variableKeys.join('、')}</small>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {workflowActivityStatus ? <p className="channel-tool-draft-status">{workflowActivityStatus}</p> : null}
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button
                className="primary-action compact"
                disabled={!draft}
                onClick={handleRecordWorkflowRun}
                type="button"
              >
                记录测试运行
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'trigger-picker') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="如何开始"
            aria-modal="true"
            className="slack-workflow-picker-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Workflow Builder</span>
                <h2>如何开始</h2>
              </div>
              <button
                aria-label="关闭触发器选择"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-picker-body">
              <aside className="slack-workflow-picker-sidebar" aria-label="触发条件分类">
                <button className="active" type="button">Slack</button>
                <button type="button">外部服务</button>
                <button type="button">日程</button>
                <button type="button">Lists</button>
                <button type="button">频道事件</button>
              </aside>
              <div className="slack-workflow-picker-content">
                <label className="slack-workflow-search">
                  <Search size={15} aria-hidden="true" />
                  <input aria-label="搜索触发条件" placeholder="搜索触发条件" type="search" />
                </label>
                <div className="slack-workflow-picker-list" aria-label="触发条件">
                  {workflowBuilderTriggerRows.map((trigger) => {
                    const TriggerIcon = trigger.icon;

                    return (
                      <button
                        className="slack-workflow-picker-row"
                        key={trigger.label}
                        onClick={() => handleSelectTrigger(trigger)}
                        type="button"
                      >
                        <span className="slack-workflow-picker-row-icon">
                          <TriggerIcon size={17} aria-hidden="true" />
                        </span>
                        <span>
                          <strong>{trigger.label}</strong>
                          <small>{trigger.description}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'webhook-trigger') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="从 webhook"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>触发器</span>
                <h2>从 webhook</h2>
              </div>
              <button
                aria-label="关闭 webhook 配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('trigger-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>数据变量</span>
                <p>工作流程启动时会把外部请求中的字段作为变量传给后续步骤。</p>
                <div className="slack-workflow-variable-row">
                  <code>signal_id</code>
                  <small>字符串</small>
                </div>
                <div className="slack-workflow-variable-row">
                  <code>source_url</code>
                  <small>链接</small>
                </div>
              </section>
              <section className="slack-workflow-detail-card">
                <span>网络请求网址</span>
                <p>复制该 URL 给外部扫描器或业务系统，收到 POST 后会启动流程。</p>
                <code>https://signalhub.local/workflows/channel/{channelName}/webhook</code>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('trigger-picker')}
                type="button"
              >
                返回
              </button>
              <button
                className="primary-action compact"
                onClick={() => {
                  setSelectedWorkflowBuilderTrigger('Webhook 传入');
                  setActiveWorkflowBuilderModal(null);
                }}
                type="button"
              >
                继续
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'schedule-trigger') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="按时间表"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>触发器</span>
                <h2>按时间表</h2>
              </div>
              <button
                aria-label="关闭时间表配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('trigger-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>运行时间</span>
                <p>保存后，后端调度器只会在匹配这条规则的 tick 里启动 published 工作流。</p>
                <div className="slack-workflow-schedule-grid">
                  <label>
                    <span>开始日期</span>
                    <input
                      aria-label="开始日期"
                      onChange={(event) => updateWorkflowScheduleDate(event.target.value)}
                      type="date"
                      value={workflowScheduleDate}
                    />
                  </label>
                  <label>
                    <span>执行时间</span>
                    <input
                      aria-label="执行时间"
                      onChange={(event) => setWorkflowScheduleTime(event.target.value)}
                      type="time"
                      value={workflowScheduleTime}
                    />
                  </label>
                  <label>
                    <span>重复频率</span>
                    <select
                      aria-label="重复频率"
                      onChange={(event) =>
                        setWorkflowScheduleFrequency(event.target.value as WorkflowBuilderScheduleFrequency)
                      }
                      value={workflowScheduleFrequency}
                    >
                      <option value="once">仅一次</option>
                      <option value="hourly">每小时</option>
                      <option value="daily">每天</option>
                      <option value="weekly">每周</option>
                      <option value="monthly">每月</option>
                      <option value="yearly">每年</option>
                      <option value="cron">Cron 表达式</option>
                    </select>
                  </label>
                  {workflowScheduleFrequency === 'cron' ? (
                    <label>
                      <span>Cron 表达式</span>
                      <input
                        aria-label="Cron 表达式"
                        onChange={(event) => setWorkflowScheduleCronExpression(event.target.value)}
                        placeholder="10 11 * * 1-5"
                        type="text"
                        value={workflowScheduleCronExpression}
                      />
                    </label>
                  ) : null}
                  <label>
                    <span>时区</span>
                    <input
                      aria-label="时区"
                      onChange={(event) => setWorkflowScheduleTimezone(event.target.value)}
                      placeholder="Asia/Shanghai"
                      type="text"
                      value={workflowScheduleTimezone}
                    />
                  </label>
                  <label>
                    <span>节假日规则集</span>
                    <select
                      aria-label="节假日规则集"
                      onChange={(event) =>
                        setWorkflowScheduleHolidayCalendar(event.target.value as WorkflowBuilderHolidayCalendar)
                      }
                      value={workflowScheduleHolidayCalendar}
                    >
                      {workflowBuilderHolidayCalendarOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>外部日历源</span>
                    <input
                      aria-label="外部日历源"
                      onChange={(event) => setWorkflowScheduleHolidayCalendarSourceRef(event.target.value)}
                      placeholder="external-calendar:company-cn"
                      type="text"
                      value={workflowScheduleHolidayCalendarSourceRef}
                    />
                  </label>
                  {workflowScheduleFrequency === 'weekly' || workflowScheduleFrequency === 'monthly' ? (
                    <fieldset className="slack-workflow-schedule-fieldset">
                      <legend>运行星期</legend>
                      <div className="slack-workflow-schedule-weekdays">
                        {workflowBuilderScheduleWeekdays.map((weekday) => {
                          const value = String(weekday.value);

                          return (
                            <label key={weekday.value}>
                              <input
                                aria-label={weekday.label}
                                checked={workflowScheduleDaysOfWeek.includes(value)}
                                onChange={() => toggleWorkflowScheduleDay(value)}
                                type="checkbox"
                              />
                              <span>{weekday.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ) : null}
                  {workflowScheduleFrequency === 'monthly' ? (
                    <label>
                      <span>第几周</span>
                      <select
                        aria-label="第几周"
                        onChange={(event) => setWorkflowScheduleWeekOfMonth(event.target.value)}
                        value={workflowScheduleWeekOfMonth}
                      >
                        <option value="1">第 1 周</option>
                        <option value="2">第 2 周</option>
                        <option value="3">第 3 周</option>
                        <option value="4">第 4 周</option>
                        <option value="5">第 5 周</option>
                      </select>
                    </label>
                  ) : null}
                  <label>
                    <span>结束日期</span>
                    <input
                      aria-label="结束日期"
                      onChange={(event) => setWorkflowScheduleEndDate(event.target.value)}
                      type="date"
                      value={workflowScheduleEndDate}
                    />
                  </label>
                  <label>
                    <span>最多运行次数</span>
                    <input
                      aria-label="最多运行次数"
                      min={1}
                      onChange={(event) => setWorkflowScheduleOccurrenceCount(event.target.value)}
                      placeholder="不限制"
                      type="number"
                      value={workflowScheduleOccurrenceCount}
                    />
                  </label>
                  <fieldset className="slack-workflow-schedule-fieldset">
                    <legend>跳过日期</legend>
                    <div className="slack-workflow-schedule-skip-row">
                      <input
                        aria-label="跳过日期"
                        onChange={(event) => setWorkflowScheduleSkipDate(event.target.value)}
                        type="date"
                        value={workflowScheduleSkipDate}
                      />
                      <button
                        className="secondary-action compact"
                        onClick={addWorkflowScheduleSkipDate}
                        type="button"
                      >
                        添加跳过日期
                      </button>
                    </div>
                    {workflowScheduleSkipDates.length > 0 ? (
                      <div className="slack-workflow-schedule-skip-list" aria-label="已跳过日期">
                        {workflowScheduleSkipDates.map((date) => (
                          <button
                            className="slack-workflow-schedule-skip-chip"
                            key={date}
                            onClick={() => removeWorkflowScheduleSkipDate(date)}
                            type="button"
                          >
                            {date}
                            <X size={12} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </fieldset>
                </div>
                <div className="slack-workflow-schedule-calendar" aria-label="可视化日历规则">
                  <div className="slack-workflow-schedule-calendar-heading">
                    <button
                      aria-label="上个月"
                      className="slack-workflow-schedule-calendar-nav"
                      onClick={() => moveWorkflowScheduleCalendarMonth(-1)}
                      type="button"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <div>
                      <span>{workflowScheduleCalendar.monthLabel}</span>
                      <small>点击日期切换跳过规则</small>
                    </div>
                    <button
                      aria-label="下个月"
                      className="slack-workflow-schedule-calendar-nav"
                      onClick={() => moveWorkflowScheduleCalendarMonth(1)}
                      type="button"
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="slack-workflow-schedule-calendar-weekdays" aria-hidden="true">
                    {workflowScheduleCalendarWeekdays.map((weekday) => (
                      <span key={weekday}>{weekday}</span>
                    ))}
                  </div>
                  <div className="slack-workflow-schedule-calendar-grid">
                    {workflowScheduleCalendar.cells.map((date, index) => {
                      if (!date) {
                        return (
                          <span
                            aria-hidden="true"
                            className="slack-workflow-schedule-calendar-blank"
                            key={`blank-${index}`}
                          />
                        );
                      }

                      const isSkipped = workflowScheduleSkipDates.includes(date);
                      const isPreview = workflowSchedulePreviewDates.has(date);
                      const isStartDate = date === workflowScheduleDate;
                      const className = [
                        'slack-workflow-schedule-calendar-day',
                        isSkipped ? 'is-skipped' : '',
                        isPreview ? 'is-preview' : '',
                        isStartDate ? 'is-start' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <button
                          aria-label={`${date} ${isSkipped ? '已跳过' : '可运行'}`}
                          className={className}
                          key={date}
                          onClick={() => toggleWorkflowScheduleSkipDate(date)}
                          type="button"
                        >
                          <strong>{Number(date.slice(8))}</strong>
                          {isSkipped ? <small>跳过</small> : isPreview ? <small>预览</small> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="slack-workflow-schedule-preview" aria-label="预览运行时间">
                  <span>预览运行时间</span>
                  <div className="slack-workflow-schedule-preview-list">
                    {workflowSchedulePreviewTicks.length > 0 ? (
                      workflowSchedulePreviewTicks.map((tick) => (
                        <code key={tick}>{formatWorkflowSchedulePreviewTick(tick)}</code>
                      ))
                    ) : (
                      <small>暂无匹配运行时间</small>
                    )}
                  </div>
                </div>
              </section>
              <section className="slack-workflow-detail-card">
                <span>执行契约</span>
                <p>调度 tick 会写入幂等 sourceRef，同一个草稿在同一个 scheduledAt 只会生成一次运行记录。</p>
                <div className="slack-workflow-variable-row">
                  <code>scheduledAt</code>
                  <small>{workflowScheduleDate || 'YYYY-MM-DD'} {workflowScheduleTime || '09:00'}</small>
                </div>
                <div className="slack-workflow-variable-row">
                  <code>trigger</code>
                  <small>按时间表</small>
                </div>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('trigger-picker')}
                type="button"
              >
                返回
              </button>
              <button
                className="primary-action compact"
                onClick={handleSaveScheduleTrigger}
                type="button"
              >
                继续
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'workflow-generation') {
      const candidateRiskLevel = workflowGenerationCandidate?.riskSummary?.highestRiskLevel ?? 'L0';
      const validationIssues = workflowGenerationCandidate?.validationIssues ?? [];
      const hasBlockingValidationIssues = hasBlockingWorkflowGenerationIssues(workflowGenerationCandidate);

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="AI 生成工作流"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Workflow AI</span>
                <h2>AI 生成工作流</h2>
              </div>
              <button
                aria-label="关闭 AI 生成工作流"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <label className="slack-workflow-form-field">
                <span>工作流目标</span>
                <textarea
                  aria-label="工作流目标"
                  onChange={(event) => setWorkflowGenerationPrompt(event.target.value)}
                  placeholder="描述触发条件、需要读取的频道上下文、审批点和最终动作"
                  value={workflowGenerationPrompt}
                />
              </label>
              <section className="slack-workflow-detail-card">
                <span>生成边界</span>
                <p>生成结果只会成为候选草稿，需要应用到构建器并通过正常保存或发布审核流程。</p>
                <div className="slack-workflow-variable-row">
                  <code>scope</code>
                  <small>channel:{channelId}</small>
                </div>
              </section>
              {workflowGenerationCandidate ? (
                <section className="slack-workflow-detail-card">
                  <span>候选草稿</span>
                  <strong>{workflowGenerationCandidate.title}</strong>
                  <p>
                    {workflowGenerationCandidate.trigger} · {workflowGenerationCandidate.steps.join('、')}
                  </p>
                  <div className="slack-workflow-variable-row">
                    <code>风险：{candidateRiskLevel}</code>
                    <small>
                      {workflowGenerationCandidate.riskSummary?.requiresHumanReview ? '需要人工审阅' : '可编辑后保存'}
                    </small>
                  </div>
                  {validationIssues.length > 0 ? (
                    <div className="slack-workflow-variable-row">
                      <code>validation</code>
                      <small>{validationIssues.map((issue) => issue.message).join('；')}</small>
                    </div>
                  ) : null}
                  {hasBlockingValidationIssues ? (
                    <div className="slack-workflow-variable-row">
                      <code>blocked</code>
                      <small>存在 error 级校验问题，需调整目标后重新生成。</small>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {workflowGenerationStatus ? <p className="channel-tool-draft-status">{workflowGenerationStatus}</p> : null}
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button className="secondary-action compact" onClick={handleGenerateWorkflowCandidate} type="button">
                生成候选草稿
              </button>
              <button
                className="primary-action compact"
                disabled={!workflowGenerationCandidate || hasBlockingValidationIssues}
                onClick={handleApplyWorkflowGenerationCandidate}
                type="button"
              >
                应用到构建器
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'step-picker') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="操作"
            aria-modal="true"
            className="slack-workflow-picker-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>步骤</span>
                <h2>操作</h2>
              </div>
              <button
                aria-label="关闭步骤选择"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-picker-body">
              <aside className="slack-workflow-picker-sidebar" aria-label="步骤分类">
                <button className="active" type="button">探索</button>
                <button type="button">消息</button>
                <button type="button">SignalHub</button>
                <button type="button">Agent</button>
                <button type="button">工具</button>
                <button type="button">连接器</button>
                <button type="button">审批</button>
              </aside>
              <div className="slack-workflow-picker-content">
                <label className="slack-workflow-search">
                  <Search size={15} aria-hidden="true" />
                  <input aria-label="搜索步骤" placeholder="搜索步骤" type="search" />
                </label>
                <div className="slack-workflow-picker-list" aria-label="工作流程步骤">
                  {workflowBuilderStepRows.map((step) => {
                    const StepIcon = step.icon;

                    return (
                      <button
                        className="slack-workflow-picker-row"
                        key={step.label}
                        onClick={() => handleSelectStep(step)}
                        type="button"
                      >
                        <span className="slack-workflow-picker-row-icon">
                          <StepIcon size={17} aria-hidden="true" />
                        </span>
                        <span>
                          <strong>{step.label}</strong>
                          <small>{step.description}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'agent-step' && selectedWorkflowAgentStep) {
      const StepIcon = selectedWorkflowAgentStep.icon;

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="Agent 编排步骤"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Agent</span>
                <h2>Agent 编排步骤</h2>
              </div>
              <button
                aria-label="关闭 Agent 步骤配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span className="slack-workflow-picker-row-icon">
                  <StepIcon size={17} aria-hidden="true" />
                </span>
                <strong>{getWorkflowAgentStepSummary(selectedWorkflowAgentStep)}</strong>
                <p>{selectedWorkflowAgentStep.description}</p>
              </section>
              <section className="slack-workflow-detail-card">
                <span>契约</span>
                <div className="slack-workflow-variable-row">
                  <code>{selectedWorkflowAgentStep.agentStepType}</code>
                  <small>source refs · permission scope · audit</small>
                </div>
                <div className="slack-workflow-variable-row">
                  <code>
                    {selectedWorkflowAgentStep.agentStepType === 'context_injector' ||
                    selectedWorkflowAgentStep.agentStepType === 'evaluation_collector'
                      ? 'L1'
                      : 'L3'}
                  </code>
                  <small>
                    {selectedWorkflowAgentStep.agentStepType === 'context_injector' ||
                    selectedWorkflowAgentStep.agentStepType === 'evaluation_collector'
                      ? '记录型节点'
                      : '需要人工确认'}
                  </small>
                </div>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                返回
              </button>
              <button className="primary-action compact" onClick={handleSaveWorkflowAgentStep} type="button">
                保存 Agent 步骤
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'publish-review') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="发布工作流程"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Publish</span>
                <h2>发布工作流程</h2>
              </div>
              <button
                aria-label="关闭发布审核"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>发布前检查</span>
                <strong>确认此工作流程可以在 #{channelName} 中运行</strong>
                <p>触发器：{selectedWorkflowBuilderTrigger}</p>
                <p>步骤：{workflowBuilderSteps.length}</p>
                <p>
                  作用范围：{selectedScopeOption?.label ?? '当前频道'} ·{' '}
                  {workflowBuilderScopeKind === 'personal'
                    ? '无需管理员审批'
                    : workflowBuilderScopeKind === 'public'
                      ? '超级管理员审批'
                      : '频道管理员审批'}
                </p>
                {workflowBuilderScopeKind === 'personal' && workflowPublishReadChannelIds.length > 0 ? (
                  <p>只读频道：{workflowPublishReadChannelIds.join('、')}</p>
                ) : null}
              </section>
              {workflowPublishDraftSourceContext ? (
                <section
                  aria-label="版本更新摘要"
                  className="slack-workflow-detail-card"
                  role="region"
                >
                  <span>版本更新摘要</span>
                  <strong>更新 {workflowPublishDraftSourceContext.title}</strong>
                  <p>这次提交会更新已有工作流，当前已发布版本会保留到审核通过。</p>
                  <div className="slack-workflow-variable-row">
                    <strong>workflow draft</strong>
                    <small>{workflowPublishDraftSourceContext.id}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <strong>标题</strong>
                    <small>{workflowPublishTitleSummary}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <strong>步骤顺序</strong>
                    <small>{workflowPublishStepOrderSummary}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <strong>source refs</strong>
                    <small>{workflowPublishSourceRefsSummary}</small>
                  </div>
                </section>
              ) : null}
              {workflowPublishChecklistItems.length > 0 ? (
                <section
                  aria-label="发布审核清单"
                  className="slack-workflow-detail-card"
                  role="region"
                >
                  <span>发布审核清单</span>
                  {workflowPublishChecklistItems.map((item) => (
                    <div className="slack-workflow-variable-row" key={item.id}>
                      <strong>{item.title}</strong>
                      <small>{item.status}</small>
                      <small>{item.reviewer}</small>
                      <small>{item.detail}</small>
                      {item.actionLabel && item.onAction ? (
                        <button className="ghost-action compact-action" onClick={item.onAction} type="button">
                          {item.actionLabel}
                        </button>
                      ) : null}
                    </div>
                  ))}
                </section>
              ) : null}
              {workflowPublishTemplate ? (
                <section className="slack-workflow-detail-card">
                  <span>模板来源</span>
                  <strong>{workflowPublishTemplate.label}</strong>
                  <p>{workflowPublishTemplate.impact}</p>
                  <div className="slack-workflow-variable-row">
                    <code>sourceRef</code>
                    <small>{workflowPublishTemplateSourceRef}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>template</code>
                    <small>
                      {workflowPublishTemplate.trigger} · {workflowPublishTemplate.steps.length} 个步骤 ·{' '}
                      {workflowPublishTemplate.riskLevel}
                    </small>
                  </div>
                </section>
              ) : null}
              {workflowPublishCandidateSourceContext ? (
                <section className="slack-workflow-detail-card">
                  <span>候选上下文</span>
                  <strong>{workflowPublishCandidateSourceContext.title}</strong>
                  <p>{workflowPublishCandidateSourceContext.prompt}</p>
                  <div className="slack-workflow-variable-row">
                    <code>model run</code>
                    <small>{workflowPublishCandidateSourceContext.modelRunId}</small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>风险</code>
                    <small>
                      {workflowPublishCandidateSourceContext.riskSummary?.highestRiskLevel ?? 'L0'} ·{' '}
                      {workflowPublishCandidateSourceContext.riskSummary?.requiresHumanReview
                        ? '需要人工审阅'
                        : '可直接进入审批'}
                    </small>
                  </div>
                  <div className="slack-workflow-variable-row">
                    <code>validation</code>
                    <small>
                      {workflowPublishCandidateSourceContext.validationIssues?.length
                        ? workflowPublishCandidateSourceContext.validationIssues
                            .map((issue) => `${issue.severity}: ${issue.message}`)
                            .join('；')
                        : '暂无阻断校验问题'}
                    </small>
                  </div>
                </section>
              ) : null}
              {workflowPublishUnresolvedJumpTargets.length > 0 ? (
                <section className="slack-workflow-detail-card">
                  <span>待解析目标详情</span>
                  <p>发布审核前，请新增这些目标步骤，或把跳转规则改为选择已有步骤。</p>
                  {workflowPublishUnresolvedJumpTargets.map((target) => (
                    <div
                      className="slack-workflow-variable-row"
                      key={`${target.sourceStepLabel}-${target.targetStepLabel}`}
                    >
                      <strong>{target.sourceStepLabel}</strong>
                      <small>{target.targetStepLabel}</small>
                    </div>
                  ))}
                </section>
              ) : null}
              {workflowPublishJumpRouteRisks.length > 0 ? (
                <section className="slack-workflow-detail-card">
                  <span>跳转路径详情</span>
                  <p>已解析的回跳或自跳路径不会阻止提交，但需要在发布审核中确认不会重复执行。</p>
                  <p>审批责任：{workflowPublishJumpRouteRiskApprovalLabel}</p>
                  {workflowPublishJumpRouteRisks.map((routeHint) => (
                    <div className="slack-workflow-variable-row" key={routeHint.id}>
                      <strong>{routeHint.route}</strong>
                      <small>{routeHint.detail}</small>
                      <small className="channel-workflow-jump-route-risk">{routeHint.risk}</small>
                    </div>
                  ))}
                </section>
              ) : null}
              <section className="slack-workflow-detail-card">
                <span>治理边界</span>
                <div className="slack-workflow-variable-row">
                  <strong>Agent 编排节点</strong>
                  <small>{workflowPublishAgentStepCount}</small>
                </div>
                <div className="slack-workflow-variable-row">
                  <strong>高风险节点</strong>
                  <small>{workflowPublishHighRiskStepCount}</small>
                </div>
                <div className="slack-workflow-variable-row">
                  <strong>人工确认</strong>
                  <small>
                    {workflowPublishHasHumanCheckpoint || workflowPublishHighRiskStepCount === 0
                      ? '已满足'
                      : '需要后续补充'}
                  </small>
                </div>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button
                className="primary-action compact"
                disabled={workflowPublishBlockingCount > 0}
                onClick={handleSubmitWorkflowPublishReview}
                type="button"
              >
                提交发布审核
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'form-response' && selectedWorkflowFormRun && selectedWorkflowFormStep?.config.form) {
      const formConfig = selectedWorkflowFormStep.config.form;

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="提交工作流表单"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>表单响应</span>
                <h2>{formConfig.title}</h2>
              </div>
              <button
                aria-label="关闭工作流表单"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>{selectedWorkflowFormRun.title}</span>
                <p>此工作流程正在等待成员补充表单信息，提交后会继续进入后续步骤并写入频道记录。</p>
              </section>
              {formConfig.questions.map((question) => (
                <label className="slack-workflow-form-field" key={question.id}>
                  <span>
                    {question.label}
                    {question.required ? ' *' : ''}
                  </span>
                  {question.type === 'long_text' ? (
                    <textarea
                      aria-label={question.label}
                      onChange={(event) =>
                        setWorkflowFormResponseDraft((current) => ({
                          ...current,
                          [question.id]: event.target.value,
                        }))
                      }
                      value={workflowFormResponseDraft[question.id] ?? ''}
                    />
                  ) : question.type === 'single_select' ? (
                    <select
                      aria-label={question.label}
                      onChange={(event) =>
                        setWorkflowFormResponseDraft((current) => ({
                          ...current,
                          [question.id]: event.target.value,
                        }))
                      }
                      value={workflowFormResponseDraft[question.id] ?? ''}
                    >
                      <option value="">选择一个选项</option>
                      {(question.options ?? []).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label={question.label}
                      onChange={(event) =>
                        setWorkflowFormResponseDraft((current) => ({
                          ...current,
                          [question.id]: event.target.value,
                        }))
                      }
                      value={workflowFormResponseDraft[question.id] ?? ''}
                    />
                  )}
                </label>
              ))}
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button className="primary-action compact" onClick={handleSubmitWorkflowFormResponse} type="button">
                提交表单响应
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'agent-checkpoint' && selectedWorkflowCheckpointRun) {
      const checkpointStep = getWorkflowCheckpointStepForRun(selectedWorkflowCheckpointRun);
      const agentRun = getWorkflowAgentRunForRun(selectedWorkflowCheckpointRun);
      const routes = getWorkflowOutputRoutesForRun(selectedWorkflowCheckpointRun);

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="审阅 Agent 输出"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Checkpoint</span>
                <h2>审阅 Agent 输出</h2>
              </div>
              <button
                aria-label="关闭 Agent checkpoint"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>{checkpointStep?.config.checkpoint?.requiredReviewerRole ?? 'channel_admin'}</span>
                <strong>{checkpointStep?.config.checkpoint?.checkpointReason ?? '审阅 Agent 输出后决定下一步。'}</strong>
                {agentRun?.outputSummary ? <p>{agentRun.outputSummary}</p> : null}
              </section>
              <section className="slack-workflow-detail-card">
                <span>选择要执行的动作</span>
                <div className="slack-workflow-route-options" aria-label="Agent 建议动作">
                  {routes.map((route) => (
                    <label className="slack-workflow-route-option" key={route.id}>
                      <input
                        checked={selectedWorkflowRouteIds.includes(route.id)}
                        onChange={() => toggleSelectedWorkflowRoute(route.id)}
                        type="checkbox"
                      />
                      <span>
                        <strong>{getWorkflowRouteLabel(route.target)}</strong>
                        <small>{route.targetRef ?? route.payloadRef}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => handleSubmitWorkflowCheckpoint('rejected')}
                type="button"
              >
                拒绝
              </button>
              <button
                className="ghost-action compact-action"
                onClick={() => handleSubmitWorkflowCheckpoint('needs_changes')}
                type="button"
              >
                需要修改
              </button>
              <button
                className="primary-action compact"
                onClick={() => handleSubmitWorkflowCheckpoint('approved')}
                type="button"
              >
                批准并执行
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'agent-evaluation' && selectedWorkflowEvaluationRun) {
      const evaluationStep = getWorkflowEvaluationStepForRun(selectedWorkflowEvaluationRun);
      const agentRun = getWorkflowAgentRunForRun(selectedWorkflowEvaluationRun);
      const ratingOptions = evaluationStep?.config.evaluation?.ratingOptions ?? [
        'useful',
        'incorrect',
        'incomplete',
        'unsafe',
        'reusable',
      ];

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="评价 Agent 输出"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Agent evaluation</span>
                <h2>评价 Agent 输出</h2>
              </div>
              <button
                aria-label="关闭 Agent 评价"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>{agentRun?.id ?? 'agent-run:latest'}</span>
                <strong>{agentRun?.actor ?? 'Agent 输出'}</strong>
                {agentRun?.outputSummary ? <p>{agentRun.outputSummary}</p> : null}
              </section>
              <section className="slack-workflow-detail-card">
                <span>选择评价</span>
                <div className="slack-workflow-evaluation-options" aria-label="Agent 评价选项">
                  {ratingOptions.map((rating) => (
                    <button
                      className={workflowEvaluationRating === rating ? 'active' : undefined}
                      key={rating}
                      onClick={() => setWorkflowEvaluationRating(rating)}
                      type="button"
                    >
                      {workflowAgentEvaluationRatingLabels[rating] ?? rating}
                    </button>
                  ))}
                </div>
              </section>
              <label className="slack-workflow-form-field">
                <span>评价说明</span>
                <textarea
                  aria-label="评价说明"
                  onChange={(event) => setWorkflowEvaluationCritique(event.target.value)}
                  placeholder="补充这次输出为什么有用、哪里不准确或缺少什么"
                  value={workflowEvaluationCritique}
                />
              </label>
              <label className="slack-workflow-form-field">
                <span>改进建议</span>
                <textarea
                  aria-label="改进建议"
                  onChange={(event) => setWorkflowEvaluationImprovement(event.target.value)}
                  placeholder="写给后续 Agent 管理或改进提案的建议"
                  value={workflowEvaluationImprovement}
                />
              </label>
              <label className="slack-workflow-route-option">
                <input
                  aria-label="推荐给频道"
                  checked={workflowEvaluationRecommendToChannel}
                  onChange={(event) => setWorkflowEvaluationRecommendToChannel(event.target.checked)}
                  type="checkbox"
                />
                <span>
                  <strong>推荐给频道</strong>
                  <small>记录为 SignalHub 本地推荐信号，等待后续外部 Agent 管理系统采纳。</small>
                </span>
              </label>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal(null)}
                type="button"
              >
                取消
              </button>
              <button className="primary-action compact" onClick={handleSubmitWorkflowAgentEvaluation} type="button">
                提交评价
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'send-message-step') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="向频道发送消息"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>操作</span>
                <h2>向频道发送消息</h2>
              </div>
              <button
                aria-label="关闭发送消息配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <label className="slack-workflow-form-field">
                <span>消息内容</span>
                <textarea
                  aria-label="消息内容"
                  onChange={(event) => setSendMessageBody(event.target.value)}
                  placeholder="写下工作流程要发出的频道消息"
                  value={sendMessageBody}
                />
              </label>
              <section className="slack-workflow-detail-card">
                <span>变量</span>
                <p>把触发器或频道上下文插入消息，保存后会随草稿一起进入后端。</p>
                <div className="slack-workflow-variable-actions" aria-label="消息变量">
                  {workflowBuilderAvailableMessageVariables.map((variable) => (
                    <button
                      className="ghost-action compact-action"
                      key={variable.value}
                      onClick={() => appendSendMessageVariable(variable.value)}
                      type="button"
                    >
                      插入变量：{variable.label}
                    </button>
                  ))}
                </div>
              </section>
              <section className="slack-workflow-detail-card">
                <span>按钮</span>
                <p>可选按钮会作为消息动作保存在步骤配置中，后续可连接到 SignalHub 动作。</p>
                {!sendMessageButtonAdded ? (
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setSendMessageButtonAdded(true)}
                    type="button"
                  >
                    <Plus size={14} aria-hidden="true" />
                    添加按钮
                  </button>
                ) : (
                  <div className="slack-workflow-button-fields">
                    <label className="slack-workflow-form-field">
                      <span>按钮文字</span>
                      <input
                        aria-label="按钮文字"
                        onChange={(event) => setSendMessageButtonLabel(event.target.value)}
                        value={sendMessageButtonLabel}
                      />
                    </label>
                    <label className="slack-workflow-form-field">
                      <span>按钮值</span>
                      <input
                        aria-label="按钮值"
                        onChange={(event) => setSendMessageButtonValue(event.target.value)}
                        value={sendMessageButtonValue}
                      />
                    </label>
                  </div>
                )}
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                返回
              </button>
              <button className="primary-action compact" onClick={handleSaveSendMessageStep} type="button">
                保存
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'branch-step') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="添加分支"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>工具</span>
                <h2>添加分支</h2>
              </div>
              <button
                aria-label="关闭分支配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>Only continue if</span>
                <p>当前 v1 使用 Webhook 或调度输入里的优先级变量，后端会在运行时跳过未命中的分支路径。</p>
                <label className="slack-workflow-form-field">
                  <span>条件变量</span>
                  <input aria-label="条件变量" readOnly value="trigger.priority" />
                </label>
                <label className="slack-workflow-form-field">
                  <span>条件值</span>
                  <input
                    aria-label="条件值"
                    onChange={(event) => setWorkflowBranchConditionValue(event.target.value)}
                    value={workflowBranchConditionValue}
                  />
                </label>
              </section>
              <section className="slack-workflow-detail-card">
                <span>分支路径</span>
                <p>保存后会在画布上插入命中和否则两个路径占位，后续步骤可以拖入对应路径。</p>
                <div className="slack-workflow-question-preview">
                  <strong>判断高优先级：命中</strong>
                  <small>当 trigger.priority 等于条件值时继续。</small>
                </div>
                <div className="slack-workflow-question-preview">
                  <strong>判断高优先级：否则</strong>
                  <small>条件不满足时继续。</small>
                </div>
              </section>
              <section className="slack-workflow-detail-card">
                <span>嵌套分支图</span>
                <label className="slack-workflow-checkbox-row">
                  <input
                    aria-label="在命中路径添加嵌套分支"
                    checked={workflowBranchNestedEnabled}
                    onChange={(event) => setWorkflowBranchNestedEnabled(event.target.checked)}
                    type="checkbox"
                  />
                  <span>在命中路径添加嵌套分支</span>
                </label>
                {workflowBranchNestedEnabled ? (
                  <div className="slack-workflow-branch-graph-preview">
                    <strong>{workflowBuilderDefaultNestedBranch.label}</strong>
                    <small>当 approval.required 等于 yes 时进入请求确认路径，否则直接继续。</small>
                  </div>
                ) : null}
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                返回
              </button>
              <button className="primary-action compact" onClick={handleSaveBranchStep} type="button">
                保存分支
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'jump-step') {
      const workflowJumpTargetResolution = workflowJumpTargetStepLabel.trim()
        ? getWorkflowJumpTargetResolution(workflowJumpTargetStepLabel.trim())
        : 'pending';
      const canCreateWorkflowJumpTarget =
        Boolean(editingWorkflowJumpStepId && workflowJumpTargetStepLabel.trim()) &&
        workflowJumpTargetResolution === 'pending';

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="跳转到指定步骤"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Flow</span>
                <h2>跳转到指定步骤</h2>
              </div>
              <button
                aria-label="关闭跳转配置"
                className="icon-button"
                onClick={handleCloseWorkflowJumpStepConfig}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>目标步骤</span>
                <p>运行到此步骤后，如果条件命中，会跳到指定步骤；向前跳会跳过中间步骤，回跳会受最大次数限制。</p>
                <label className="slack-workflow-form-field">
                  <span>选择已有目标步骤</span>
                  <select
                    aria-label="选择已有目标步骤"
                    onChange={(event) => {
                      if (event.target.value) {
                        setWorkflowJumpTargetStepLabel(event.target.value);
                      }
                    }}
                    value={
                      workflowJumpTargetStepOptions.includes(workflowJumpTargetStepLabel)
                        ? workflowJumpTargetStepLabel
                        : ''
                    }
                  >
                    <option value="">手动输入或选择已有步骤</option>
                    {workflowJumpTargetStepOptions.map((step) => (
                      <option key={step} value={step}>
                        {step}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="slack-workflow-form-field">
                  <span>目标步骤名称</span>
                  <input
                    aria-label="目标步骤名称"
                    onChange={(event) => setWorkflowJumpTargetStepLabel(event.target.value)}
                    placeholder="例如：发送到 Jira"
                    value={workflowJumpTargetStepLabel}
                  />
                </label>
              </section>
              <section className="slack-workflow-detail-card">
                <span>跳转条件</span>
                <p>当前使用 Webhook 优先级作为跳转条件；不填条件值时会无条件跳转，回跳会受最大次数限制。</p>
                <label className="slack-workflow-form-field">
                  <span>跳转条件变量</span>
                  <input aria-label="跳转条件变量" readOnly value="trigger.priority" />
                </label>
                <label className="slack-workflow-form-field">
                  <span>跳转条件值</span>
                  <input
                    aria-label="跳转条件值"
                    onChange={(event) => setWorkflowJumpConditionValue(event.target.value)}
                    value={workflowJumpConditionValue}
                  />
                </label>
                <label className="slack-workflow-form-field">
                  <span>最大跳转次数</span>
                  <input
                    aria-label="最大跳转次数"
                    min={1}
                    onChange={(event) => setWorkflowJumpMaxCount(event.target.value)}
                    step={1}
                    type="number"
                    value={workflowJumpMaxCount}
                  />
                </label>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={handleCloseWorkflowJumpStepConfig}
                type="button"
              >
                返回
              </button>
              {canCreateWorkflowJumpTarget ? (
                <button
                  className="ghost-action compact-action"
                  onClick={handleCreateWorkflowJumpTargetStep}
                  type="button"
                >
                  创建目标步骤
                </button>
              ) : null}
              <button
                className="primary-action compact"
                disabled={!workflowJumpTargetStepLabel.trim()}
                onClick={handleSaveJumpStep}
                type="button"
              >
                {editingWorkflowJumpStepId ? '更新跳转规则' : '保存跳转规则'}
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'rewrite-form-field-step') {
      const selectedFieldLabel = getWorkflowRewriteFormFieldLabel(workflowRewriteFormVariableRef);

      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="改写表单字段"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>Post action</span>
                <h2>改写表单字段</h2>
              </div>
              <button
                aria-label="关闭字段改写配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>字段</span>
                <p>选择前面表单步骤收集到的字段，执行后只改写后续 post action 的变量上下文。</p>
                <label className="slack-workflow-form-field">
                  <span>要改写的表单字段</span>
                  <select
                    aria-label="要改写的表单字段"
                    onChange={(event) => handleSelectWorkflowRewriteFormField(event.target.value)}
                    value={workflowRewriteFormVariableRef}
                  >
                    {workflowBuilderFormMessageVariables.length === 0 ? (
                      <option value="">请先添加表单问题</option>
                    ) : null}
                    {workflowBuilderFormMessageVariables.map((variable) => (
                      <option key={variable.value} value={variable.value}>
                        {variable.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="slack-workflow-variable-row">
                  <code>{workflowRewriteFormVariableRef || 'form:question-id'}</code>
                  <small>{selectedFieldLabel}</small>
                </div>
              </section>
              <section className="slack-workflow-detail-card">
                <span>触发条件</span>
                <p>当前会在 post action 执行前判断 Webhook 优先级，未命中时跳过改写。</p>
                <label className="slack-workflow-form-field">
                  <span>触发条件变量</span>
                  <input aria-label="触发条件变量" readOnly value="trigger.priority" />
                </label>
                <label className="slack-workflow-form-field">
                  <span>触发条件值</span>
                  <input
                    aria-label="触发条件值"
                    onChange={(event) => setWorkflowRewriteConditionValue(event.target.value)}
                    value={workflowRewriteConditionValue}
                  />
                </label>
              </section>
              <label className="slack-workflow-form-field">
                <span>改写后的值</span>
                <textarea
                  aria-label="改写后的值"
                  onChange={(event) => setWorkflowRewriteValue(event.target.value)}
                  placeholder="例如：已复核：{{form:question-opportunity-lead}}"
                  value={workflowRewriteValue}
                />
              </label>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                返回
              </button>
              <button
                className="primary-action compact"
                disabled={!workflowRewriteFormVariableRef || !workflowRewriteValue.trim()}
                onClick={handleSaveWorkflowRewriteFormFieldStep}
                type="button"
              >
                保存字段改写
              </button>
            </footer>
          </section>
        </div>
      );
    }

    if (activeWorkflowBuilderModal === 'form-step') {
      return (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="在表单中收集信息"
            aria-modal="true"
            className="slack-workflow-detail-modal"
            role="dialog"
          >
            <header className="slack-workflow-modal-header">
              <div>
                <span>操作</span>
                <h2>在表单中收集信息</h2>
              </div>
              <button
                aria-label="关闭表单步骤配置"
                className="icon-button"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <div className="slack-workflow-form-tabs" role="tablist" aria-label="表单模板">
                <button aria-selected="true" className="active" role="tab" type="button">
                  构建你自己的
                </button>
                <button aria-selected="false" role="tab" type="button">
                  从模板开始
                </button>
              </div>
              <label className="slack-workflow-form-field">
                <span>表单标题</span>
                <input
                  aria-label="表单标题"
                  onChange={(event) => setWorkflowFormTitle(event.target.value)}
                  placeholder="例如：机会收集表单"
                  value={workflowFormTitle}
                />
              </label>
              <section className="slack-workflow-detail-card">
                <span>问题</span>
                <p>添加字段后，表单结果可以继续写入 List、Canvas 或审批队列。</p>
                {workflowFormQuestionAdded ? (
                  <div className="slack-workflow-question-preview">
                    <strong>你想提交什么机会或线索？</strong>
                    <small>简短回答</small>
                  </div>
                ) : null}
                <button
                  className="ghost-action compact-action"
                  onClick={() => setWorkflowFormQuestionAdded(true)}
                  type="button"
                >
                  <Plus size={14} aria-hidden="true" />
                  添加问题
                </button>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                type="button"
              >
                返回
              </button>
              <button className="primary-action compact" onClick={handleSaveFormStep} type="button">
                保存
              </button>
            </footer>
          </section>
        </div>
      );
    }

    return null;
  };

  return (
    <main className="slack-workflow-builder-page" aria-label="Slack Workflow Builder 工作区">
      <aside className="slack-workflow-builder-sidebar" aria-label="Workflow Builder 工具">
        <button
          className={activeWorkflowBuilderView === 'workflow' ? 'active' : undefined}
          onClick={() => setActiveWorkflowBuilderView('workflow')}
          type="button"
        >
          <Workflow size={16} aria-hidden="true" />
          工作流程
        </button>
        <button
          className={activeWorkflowBuilderView === 'activity' ? 'active' : undefined}
          onClick={() => setActiveWorkflowBuilderView('activity')}
          type="button"
        >
          <History size={16} aria-hidden="true" />
          活动日志
        </button>
        <button
          className={activeWorkflowBuilderView === 'dashboard' ? 'active' : undefined}
          onClick={() => setActiveWorkflowBuilderView('dashboard')}
          type="button"
        >
          <LayoutDashboard size={16} aria-hidden="true" />
          仪表盘
        </button>
        <button type="button">
          <Zap size={16} aria-hidden="true" />
          触发器
        </button>
        <button type="button">
          <CheckCircle2 size={16} aria-hidden="true" />
          步骤
        </button>
        <button type="button">
          <CalendarClock size={16} aria-hidden="true" />
          计划
        </button>
      </aside>
      <section className="slack-workflow-builder-main" aria-label="工作流程构建器">
        <header className="slack-workflow-builder-topbar">
          <div>
            <button className="ghost-action compact-action" onClick={onClose} type="button">
              <ChevronLeft size={15} aria-hidden="true" />
              返回频道
            </button>
            <span>Workflow Builder</span>
            <h1>工作流程构建器</h1>
            <p>#{channelName} · 可使用 {activeCanvasCount} 个 Canvas 和 {activeListCount} 个 List 作为上下文。</p>
          </div>
          <div className="slack-workflow-builder-actions">
            {activeWorkflowBuilderView === 'activity' ? (
              <button className="ghost-action compact-action" onClick={handleOpenWorkflowTestRun} type="button">
                <PlayCircle size={14} aria-hidden="true" />
                测试运行
              </button>
            ) : activeWorkflowBuilderView === 'dashboard' ? (
              <button
                className="ghost-action compact-action"
                onClick={() => setActiveWorkflowBuilderView('workflow')}
                type="button"
              >
                <Workflow size={14} aria-hidden="true" />
                打开构建器
              </button>
            ) : (
              <>
                <button
                  className="ghost-action compact-action"
                  onClick={handleOpenWorkflowTemplateLibrary}
                  type="button"
                >
                  <FileText size={14} aria-hidden="true" />
                  模板库
                </button>
                <button
                  className="ghost-action compact-action"
                  onClick={() => setActiveWorkflowBuilderModal('workflow-generation')}
                  type="button"
                >
                  <Zap size={14} aria-hidden="true" />
                  AI 生成工作流
                </button>
                <button
                  className="ghost-action compact-action"
                  onClick={() => setActiveWorkflowBuilderModal('trigger-picker')}
                  type="button"
                >
                  选择事件
                </button>
                <button
                  className="ghost-action compact-action"
                  onClick={() => setActiveWorkflowBuilderModal('step-picker')}
                  type="button"
                >
                  <Plus size={14} aria-hidden="true" />
                  增加步骤
                </button>
                <button
                  className="ghost-action compact-action"
                  onClick={() => setActiveWorkflowBuilderModal('publish-review')}
                  type="button"
                >
                  发布审核
                </button>
                {latestWorkflowDraft?.trigger === '从链接启动' &&
                isWorkflowDraftRunnable(latestWorkflowDraft) &&
                onRunWorkflowLink ? (
                  <button className="ghost-action compact-action" onClick={handleRunWorkflowLink} type="button">
                    <PlayCircle size={14} aria-hidden="true" />
                    启动工作流程链接
                  </button>
                ) : null}
                <button
                  className="primary-action compact"
                  onClick={handleSaveWorkflowDraft}
                  type="button"
                >
                  保存工作流程草稿
                </button>
              </>
            )}
            <button aria-label="关闭 Workflow Builder" className="icon-button" onClick={onClose} type="button">
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </header>
        {activeWorkflowBuilderView === 'activity' ? (
          renderWorkflowActivityLog()
        ) : activeWorkflowBuilderView === 'dashboard' ? (
          <Suspense fallback={<div className="channel-main-loading">正在加载工作流看板...</div>}>
            <SignalHubWorkflowDashboard
              auditEvents={auditEvents}
              channelMembers={channelMembers}
              currentActorId={currentActorId}
              workflowDrafts={workflowDrafts}
              workflowOutboxItems={workflowOutboxItems}
              workflowRuns={workflowRuns}
              onDisableWorkflow={handleDisableWorkflowDraft}
              onOpenBuilder={(item, mode = 'edit') => {
                if (!item) {
                  setActiveWorkflowBuilderView('workflow');
                  return;
                }

                applyWorkflowBuilderSource(item, mode);
              }}
              onOpenRunActivity={(runId) => {
                setSelectedWorkflowActivityRunId(runId ?? null);
                setActiveWorkflowBuilderView('activity');
              }}
            />
          </Suspense>
        ) : (
          <div className="slack-workflow-builder-canvas">
            {workflowBuilderSourceContext ? (
              <section className="slack-workflow-builder-card" aria-label="工作流来源上下文">
                <div className="slack-workflow-builder-card-heading">
                  <span>来源</span>
                  <h2>工作流来源上下文</h2>
                </div>
                {workflowBuilderSourceContext.kind === 'candidate' ? (
                  <>
                    <div className="slack-workflow-builder-context-summary">
                      <strong>{workflowBuilderSourceContext.candidate.title}</strong>
                      <span className="slack-workflow-run-status in_progress">
                        风险 {workflowBuilderSourceContext.candidate.riskSummary?.highestRiskLevel ?? 'L0'}
                      </span>
                    </div>
                    <p className="channel-tool-draft-status">
                      当前草稿来自 AI 候选，编辑后可以直接进入发布审核，不需要回到候选列表重新确认。
                    </p>
                    <p className="slack-workflow-operator-copy">{workflowBuilderSourceContext.candidate.prompt}</p>
                    <div className="slack-workflow-variable-row">
                      <code>model run</code>
                      <small>{workflowBuilderSourceContext.candidate.modelRunId}</small>
                    </div>
                    <div className="slack-workflow-variable-row">
                      <code>source refs</code>
                      <small>{workflowBuilderSourceContext.candidate.sourceRefs.join('、')}</small>
                    </div>
                    <div className="slack-workflow-variable-row">
                      <code>validation</code>
                      <small>
                        {workflowBuilderSourceContext.candidate.validationIssues?.length
                          ? workflowBuilderSourceContext.candidate.validationIssues
                              .map((issue) => `${issue.severity}: ${issue.message}`)
                              .join('；')
                          : '暂无阻断校验问题'}
                      </small>
                    </div>
                    <div className="slack-workflow-builder-context-actions">
                      <button
                        className="ghost-action compact-action"
                        onClick={() => setActiveWorkflowBuilderModal('workflow-generation')}
                        type="button"
                      >
                        查看候选详情
                      </button>
                      <button
                        className="primary-action compact"
                        onClick={() => setActiveWorkflowBuilderModal('publish-review')}
                        type="button"
                      >
                        进入发布审核
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="slack-workflow-builder-context-summary">
                      <strong>
                        {workflowBuilderSourceContext.mode === 'duplicate'
                          ? `复制自 ${workflowBuilderSourceContext.draft.title}`
                          : `正在编辑 ${workflowBuilderSourceContext.draft.title}`}
                      </strong>
                      <span className="slack-workflow-run-status complete">
                        {workflowBuilderSourceContext.draft.status}
                      </span>
                    </div>
                    <p className="channel-tool-draft-status">
                      {workflowBuilderSourceContext.mode === 'duplicate'
                        ? '这是一个独立副本，保存后会作为新草稿进入当前频道。'
                        : '当前正在编辑已有工作流，保存或发布审核会更新这份草稿。'}
                    </p>
                    <div className="slack-workflow-variable-row">
                      <code>trigger</code>
                      <small>{workflowBuilderSourceContext.draft.trigger}</small>
                    </div>
                    <div className="slack-workflow-variable-row">
                      <code>scope</code>
                      <small>{workflowBuilderSourceContext.draft.scope?.label ?? '当前频道工作流'}</small>
                    </div>
                    <div className="slack-workflow-variable-row">
                      <code>source refs</code>
                      <small>{workflowBuilderSourceContext.draft.sourceRefs.join('、')}</small>
                    </div>
                  </>
                )}
              </section>
            ) : null}
            <section className="slack-workflow-builder-card" aria-label="工作流发布准备">
              <div className="slack-workflow-builder-card-heading">
                <span>发布</span>
                <h2>工作流发布准备</h2>
              </div>
              <div className="slack-workflow-builder-context-summary">
                <strong>{workflowPublishReadinessSummary}</strong>
                <span className={`slack-workflow-run-status ${workflowPublishReadinessStatusClass}`}>
                  {workflowPublishBlockingCount > 0
                    ? '需要先修复'
                    : workflowPublishAttentionCount > 0
                      ? '待确认'
                      : '已准备好'}
                </span>
              </div>
              <p className="channel-tool-draft-status">{workflowPublishReadinessDetail}</p>
              <div className="slack-workflow-variable-row">
                <code>scope</code>
                <small>
                  {selectedScopeOption?.label ?? '当前频道'} ·{' '}
                  {workflowBuilderScopeKind === 'personal'
                    ? '无需管理员审批'
                    : workflowBuilderScopeKind === 'public'
                      ? '超级管理员审批'
                      : '频道管理员审批'}
                  {workflowBuilderScopeKind === 'personal' && workflowPublishReadChannelIds.length > 0
                    ? ` · 只读 ${workflowPublishReadChannelIds.join('、')}`
                    : ''}
                </small>
              </div>
              <div className="slack-workflow-variable-row">
                <code>governance</code>
                <small>
                  Agent 节点 {workflowPublishAgentStepCount} · 高风险 {workflowPublishHighRiskStepCount} · 人工确认
                  {workflowPublishHasHumanCheckpoint || workflowPublishHighRiskStepCount === 0
                    ? ' 已满足'
                    : ' 待补充'}
                </small>
              </div>
              {workflowPublishChecklistItems.length > 0 ? (
                <div className="slack-workflow-builder-readiness-list">
                  {workflowPublishChecklistItems.map((item) => (
                    <div className="slack-workflow-builder-readiness-row" key={item.id}>
                      <div className="slack-workflow-builder-readiness-copy">
                        <div className="slack-workflow-builder-context-summary">
                          <strong>{item.title}</strong>
                          <span
                            className={`slack-workflow-run-status ${
                              item.severity === 'blocking'
                                ? 'workflow_error'
                                : item.severity === 'attention'
                                  ? 'awaiting_user_action'
                                  : 'complete'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p>{item.reviewer}</p>
                        <small>{item.detail}</small>
                      </div>
                      {item.actionLabel && item.onAction ? (
                        <button className="ghost-action compact-action" onClick={item.onAction} type="button">
                          {item.actionLabel}
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="slack-workflow-builder-context-actions">
                {workflowBuilderSourceContext?.kind === 'candidate' ? (
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setActiveWorkflowBuilderModal('workflow-generation')}
                    type="button"
                  >
                    查看候选详情
                  </button>
                ) : null}
                <button
                  className="primary-action compact"
                  onClick={() => setActiveWorkflowBuilderModal('publish-review')}
                  type="button"
                >
                  进入发布审核
                </button>
              </div>
            </section>
            <section className="slack-workflow-builder-card" aria-label="工作流程名称">
              <div className="slack-workflow-builder-card-heading">
                <span>名称</span>
                <h2>工作流程名称</h2>
              </div>
              <label className="slack-workflow-form-field">
                <span>名称</span>
                <input
                  aria-label="工作流程名称"
                  onChange={(event) => setWorkflowBuilderTitle(event.target.value)}
                  value={workflowBuilderTitle}
                />
              </label>
            </section>
            <section className="slack-workflow-builder-card" aria-label="工作流程作用范围">
              <div className="slack-workflow-builder-card-heading">
                <span>范围</span>
                <h2>工作流程作用范围</h2>
              </div>
              <div className="channel-workflow-trigger-grid workflow-scope-grid">
                {workflowScopeOptions.map((option) => (
                  <button
                    className={workflowBuilderScopeKind === option.kind ? 'active' : undefined}
                    key={option.kind}
                    onClick={() => setWorkflowBuilderScopeKind(option.kind)}
                    type="button"
                  >
                    <strong>{option.label}</strong>
                    <small>{option.detail}</small>
                  </button>
                ))}
              </div>
              <p className="channel-tool-draft-status">
                已选择范围：
                {workflowBuilderScopeKind === 'personal'
                  ? '个人频道内私有'
                  : workflowBuilderScopeKind === 'public'
                    ? '公开跨频道，等待超级管理员审批'
                    : '当前频道，等待频道管理员审批'}
              </p>
              <div className="workflow-execution-permission-block" aria-label="工作流执行权限" role="group">
                <div className="workflow-execution-permission-heading">
                  <strong>执行权限</strong>
                  <small>
                    {workflowBuilderExecutionActorIds.length > 0
                      ? getWorkflowActorNames(workflowBuilderExecutionActorIds)
                      : '分享范围内成员'}
                  </small>
                </div>
                <div className="workflow-execution-member-grid">
                  {workflowHumanMembers.map((member) => (
                    <button
                      className={workflowBuilderExecutionActorIds.includes(member.id) ? 'active' : undefined}
                      key={member.id}
                      onClick={() => handleToggleWorkflowExecutionActor(member.id)}
                      type="button"
                    >
                      <strong>{member.name}</strong>
                      <small>{member.role}</small>
                    </button>
                  ))}
                </div>
              </div>
              {workflowBuilderScopeKind === 'personal' ? (
                <label className="slack-workflow-form-field">
                  <span>只读频道</span>
                  <input
                    aria-label="个人工作流只读频道"
                    onChange={(event) => setWorkflowBuilderReadChannelIdsDraft(event.target.value)}
                    placeholder="channel-sales"
                    value={workflowBuilderReadChannelIdsDraft}
                  />
                </label>
              ) : null}
            </section>
            <section className="slack-workflow-builder-card" aria-label="工作流程触发器">
              <div className="slack-workflow-builder-card-heading">
                <span>触发器</span>
                <h2>选择工作流程开始方式</h2>
              </div>
              <div className="channel-workflow-trigger-grid">
                {workflowBuilderTriggerOptions.map((trigger) => (
                  <button
                    className={selectedWorkflowBuilderTrigger === trigger ? 'active' : undefined}
                    key={trigger}
                    onClick={() => {
                      if (trigger === '按时间表') {
                        setActiveWorkflowBuilderModal('schedule-trigger');
                        return;
                      }

                      setSelectedWorkflowBuilderTrigger(trigger);
                    }}
                    type="button"
                  >
                    {trigger}
                  </button>
                ))}
              </div>
              <p className="channel-tool-draft-status">已选择触发器：{selectedWorkflowBuilderTrigger}</p>
              {selectedWorkflowBuilderTrigger === '按时间表' && workflowScheduleConfig ? (
                <p className="channel-tool-draft-status">{getWorkflowScheduleSummary(workflowScheduleConfig)}</p>
              ) : null}
            </section>
            <section className="slack-workflow-builder-card" aria-label="工作流程步骤">
              <div className="slack-workflow-builder-card-heading">
                <span>步骤</span>
                <h2>频道自动化动作</h2>
              </div>
              <ol className="channel-workflow-step-list" aria-label="工作流程步骤顺序">
                {workflowBuilderSteps.map((step, index) => {
                  const jumpTargetStatus = getWorkflowBuilderStepJumpTargetStatus(step);
                  const stepItemClassName = [
                    draggedWorkflowStepIndex === index ? 'dragging' : '',
                    workflowStepDragOverIndex === index && draggedWorkflowStepIndex !== index ? 'drag-over' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <li
                      aria-label={`第 ${index + 1} 步：${step}`}
                      className={stepItemClassName || undefined}
                      draggable
                      key={`${step}-${index}`}
                      onDragEnd={clearWorkflowStepDragState}
                      onDragLeave={() =>
                        setWorkflowStepDragOverIndex((current) => (current === index ? null : current))
                      }
                      onDragOver={(event) => handleWorkflowStepDragOver(event, index)}
                      onDragStart={(event) => handleWorkflowStepDragStart(event, index)}
                      onDrop={(event) => handleWorkflowStepDrop(event, index)}
                    >
                      <span className="channel-workflow-step-index">{index + 1}</span>
                      <div className="channel-workflow-step-body">
                        <strong>{step}</strong>
                        {jumpTargetStatus ? (
                          jumpTargetStatus.resolution === 'pending' ? (
                            <button
                              className="channel-workflow-step-status"
                              onClick={() => handleOpenWorkflowJumpTargetRepair(step)}
                              type="button"
                            >
                              <RotateCcw size={12} aria-hidden="true" />
                              {jumpTargetStatus.label}
                            </button>
                          ) : (
                            <small>{jumpTargetStatus.label}</small>
                          )
                        ) : null}
                      </div>
                      <div
                        className="channel-workflow-step-actions"
                        aria-label={`调整步骤：${step}`}
                        role="group"
                      >
                        <button
                          aria-label={`上移步骤：${step}`}
                          disabled={index === 0}
                          onClick={() => handleMoveWorkflowBuilderStep(index, index - 1)}
                          title="上移步骤"
                          type="button"
                        >
                          <ArrowUp size={14} aria-hidden="true" />
                        </button>
                        <button
                          aria-label={`下移步骤：${step}`}
                          disabled={index === workflowBuilderSteps.length - 1}
                          onClick={() => handleMoveWorkflowBuilderStep(index, index + 1)}
                          title="下移步骤"
                          type="button"
                        >
                          <ArrowDown size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              {workflowStepReorderStatus ? (
                <p className="channel-tool-draft-status" role="status">
                  {workflowStepReorderStatus}
                </p>
              ) : null}
              {workflowBuilderJumpRouteHints.length > 0 ? (
                <section className="channel-workflow-jump-routes" aria-label="跳转路径">
                  <div className="channel-workflow-jump-routes-heading">
                    <strong>跳转路径</strong>
                    <small>按当前步骤顺序实时计算</small>
                  </div>
                  <div className="channel-workflow-jump-route-list">
                    {workflowBuilderJumpRouteHints.map((routeHint) => (
                      <article key={routeHint.id}>
                        <strong>{routeHint.route}</strong>
                        <p>{routeHint.title}</p>
                        <small>{routeHint.detail}</small>
                        {routeHint.risk ? (
                          <small className="channel-workflow-jump-route-risk">{routeHint.risk}</small>
                        ) : null}
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
              {workflowBuilderStepDetails.length > 0 ? (
                <div className="workflow-step-execution-permissions" aria-label="步骤执行权限" role="group">
                  {workflowBuilderStepDetails.map((step) => {
                    const stepActorIds = getWorkflowStepExecutionActorIds(step);

                    return (
                      <article key={step.id}>
                        <div className="workflow-execution-permission-heading">
                          <strong>{step.label} 权限</strong>
                          <small>
                            {stepActorIds.length > 0
                              ? getWorkflowActorNames(stepActorIds)
                              : '继承工作流执行权限'}
                          </small>
                        </div>
                        <div className="workflow-execution-member-grid compact">
                          {workflowHumanMembers.map((member) => (
                            <button
                              className={stepActorIds.includes(member.id) ? 'active' : undefined}
                              key={`${step.id}-${member.id}`}
                              onClick={() => handleToggleWorkflowStepExecutionActor(step.id, member.id)}
                              type="button"
                            >
                              <strong>{member.name}</strong>
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : null}
              {workflowNestedBranchGraphs.length > 0 ? (
                <div className="slack-workflow-branch-graph" aria-label="嵌套分支图">
                  <span>嵌套分支图</span>
                  {workflowNestedBranchGraphs.map(({ branch, rootLabel }) => (
                    <div className="slack-workflow-branch-graph-node" key={`${rootLabel}-${branch.id}`}>
                      <strong>{rootLabel}</strong>
                      <small>命中路径</small>
                      <div>
                        <strong>{branch.label}</strong>
                        <small>
                          {branch.condition.variableRef} {branch.condition.operator} {branch.condition.value}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {workflowBuilderSaveStatus && (
                <p className="channel-tool-draft-status">{workflowBuilderSaveStatus}</p>
              )}
            </section>
            <Suspense fallback={<div className="channel-main-loading">正在加载个人 Agent Builder...</div>}>
              <PersonalAgentBuilderView fallbackChannel={{ id: channelId, name: channelName }} />
            </Suspense>
          </div>
        )}
      </section>
      {renderWorkflowBuilderModal()}
    </main>
  );
}

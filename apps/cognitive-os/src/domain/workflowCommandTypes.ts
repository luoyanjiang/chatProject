import type { ActionItem, AuditEvent } from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';

export type WorkflowOpenView =
  | 'channels'
  | 'actions'
  | 'ideas'
  | 'knowledge'
  | 'review'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'jobs';

export type WorkflowEffect =
  | {
      type: 'focus_idea';
      ideaId: string;
    }
  | {
      type: 'open_view';
      view: WorkflowOpenView;
    };

export interface WorkflowCommandResult<Patch> {
  patch: Patch;
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  idempotentReplay?: boolean;
  outboxItems: WorkflowOutboxItem[];
}

export const upsertById = <T extends { id: string }>(rows: T[], row: T) =>
  rows.some((item) => item.id === row.id) ? rows.map((item) => (item.id === row.id ? row : item)) : [row, ...rows];

export const upsertManyById = <T extends { id: string }>(rows: T[], nextRows: T[]) =>
  nextRows.reduce((currentRows, row) => upsertById(currentRows, row), rows);

export const uniqueStrings = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

export const compactAuditIdPart = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

export const highRiskApprovalLevels = new Set<ActionItem['riskLevel']>(['L2', 'L3', 'L4']);

export type WorkflowTemplateId = 'daily_insight' | 'delivery_callback_review' | 'opportunity_intake';

export interface WorkflowTemplateDefinition {
  description: string;
  id: WorkflowTemplateId;
  label: string;
  priority: ActionItem['priority'];
  riskLevel: ActionItem['riskLevel'];
  sourceRefs: string[];
}

export const workflowTemplateRegistry: WorkflowTemplateDefinition[] = [
  {
    description: '汇总频道讨论、信号变化和历史差异，生成需要管理员确认的每日洞察发布动作。',
    id: 'daily_insight',
    label: '每日洞察发布',
    priority: 'P1',
    riskLevel: 'L1',
    sourceRefs: ['workflow:daily-insight', 'stage:daily-summary'],
  },
  {
    description: '把已浮现的信号、讨论和文档线索转成机会接收清单，等待频道负责人判断是否进入机会流程。',
    id: 'opportunity_intake',
    label: '机会接收',
    priority: 'P1',
    riskLevel: 'L1',
    sourceRefs: ['workflow:opportunity-intake', 'stage:idea-pool'],
  },
  {
    description: '收集 DeliveryHub 或项目管理系统回调，组织交付结果、风险偏差和复盘动作确认。',
    id: 'delivery_callback_review',
    label: '交付回调复盘',
    priority: 'P0',
    riskLevel: 'L2',
    sourceRefs: ['workflow:delivery-callback-review', 'stage:post-launch-review'],
  },
];

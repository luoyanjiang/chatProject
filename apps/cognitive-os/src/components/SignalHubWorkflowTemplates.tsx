import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  FileText,
  GitBranch,
  Hash,
  MessageSquareText,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Smile,
  Sparkles,
  Timer,
  Workflow,
  X,
} from 'lucide-react';
import type { ActionItem } from '../domain/types';
import type {
  WorkflowTemplateDefinition,
  WorkflowTemplateId,
} from '../domain/workflowCommands';

type WorkflowBuilderTriggerId = 'shortcut' | 'schedule' | 'reaction' | 'webhook' | 'keyword' | 'list-update';
type WorkflowBuilderStepId = 'send-message' | 'collect-form' | 'update-list' | 'create-canvas' | 'request-approval';

const workflowBuilderTriggers: Array<{
  description: string;
  icon: typeof Workflow;
  id: WorkflowBuilderTriggerId;
  label: string;
}> = [
  {
    description: '频道成员从快捷方式菜单中手动启动。',
    icon: Sparkles,
    id: 'shortcut',
    label: '来自快捷方式',
  },
  {
    description: '按每天、每周或自定义节奏自动运行。',
    icon: Timer,
    id: 'schedule',
    label: '按时间表',
  },
  {
    description: '当有人用指定表情回应消息时触发。',
    icon: Smile,
    id: 'reaction',
    label: '当有人使用表情回应',
  },
  {
    description: '由外部系统 webhook 传入 payload。',
    icon: RefreshCw,
    id: 'webhook',
    label: 'Webhook 传入',
  },
  {
    description: '匹配频道消息里的关键字和风险词。',
    icon: Hash,
    id: 'keyword',
    label: '关键字消息',
  },
  {
    description: '当频道 List 条目更新时同步后续动作。',
    icon: FileText,
    id: 'list-update',
    label: 'List 更新',
  },
];

const workflowBuilderSteps: Array<{
  description: string;
  icon: typeof Workflow;
  id: WorkflowBuilderStepId;
  label: string;
}> = [
  {
    description: '向当前频道发送结构化消息或按钮。',
    icon: Send,
    id: 'send-message',
    label: '向频道发送消息',
  },
  {
    description: '用表单收集上下文、证据和负责人。',
    icon: MessageSquareText,
    id: 'collect-form',
    label: '在表单中收集信息',
  },
  {
    description: '把输出写入现有频道 List。',
    icon: FileText,
    id: 'update-list',
    label: '更新 List 项',
  },
  {
    description: '把结果写入频道画板块。',
    icon: FileText,
    id: 'create-canvas',
    label: '写入画板',
  },
  {
    description: '生成需要频道管理员确认的行动意图。',
    icon: Settings,
    id: 'request-approval',
    label: '请求审批',
  },
];

function findQueuedWorkflowTemplateAction(actions: ActionItem[], templateId: WorkflowTemplateId) {
  const templateRef = `workflow-template:${templateId}`;

  return actions.find(
    (action) => action.origin?.type === 'WorkflowTemplate' && action.origin.sourceRefs.includes(templateRef),
  );
}

export function SignalHubWorkflowTemplates({
  actions,
  onOpenBuilder,
  templates,
  onQueueTemplate,
}: {
  actions: ActionItem[];
  onOpenBuilder?: () => void;
  templates: WorkflowTemplateDefinition[];
  onQueueTemplate: (templateId: WorkflowTemplateId) => void;
}) {
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [builderPanel, setBuilderPanel] = useState<'canvas' | 'trigger' | 'step' | 'publish'>('canvas');
  const [selectedTriggerId, setSelectedTriggerId] = useState<WorkflowBuilderTriggerId>('shortcut');
  const [selectedTemplateId, setSelectedTemplateId] = useState<WorkflowTemplateId | undefined>(templates[0]?.id);
  const [selectedStepIds, setSelectedStepIds] = useState<WorkflowBuilderStepId[]>(['send-message', 'request-approval']);
  const [builderStatus, setBuilderStatus] = useState('');
  const selectedTrigger = workflowBuilderTriggers.find((trigger) => trigger.id === selectedTriggerId) ?? workflowBuilderTriggers[0];
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId) ?? templates[0];
  const selectedSteps = useMemo(
    () => selectedStepIds.map((stepId) => workflowBuilderSteps.find((step) => step.id === stepId)).filter(Boolean),
    [selectedStepIds],
  );
  const canPublish = Boolean(selectedTemplate && selectedTrigger && selectedSteps.length > 0);
  const handleToggleBuilderStep = (stepId: WorkflowBuilderStepId) => {
    setSelectedStepIds((current) => {
      if (current.includes(stepId)) {
        return current.length === 1 ? current : current.filter((candidate) => candidate !== stepId);
      }

      return [...current, stepId];
    });
  };
  const handlePublishBuilderWorkflow = () => {
    if (!selectedTemplate) {
      return;
    }

    onQueueTemplate(selectedTemplate.id);
    setBuilderStatus(`已发布并排队：${selectedTemplate.label}`);
    setBuilderPanel('canvas');
  };

  return (
    <section className="signalhub-workflow-templates" aria-label="SignalHub 工作流模板">
      <div className="signalhub-workflow-template-heading">
        <div>
          <span className="module-kicker">
            <GitBranch size={14} aria-hidden="true" />
            频道工作流
          </span>
          <h3>工作流模板</h3>
          <p>把频道讨论里的高频协作流程先排成可审计意图，后续再交给行动队列或外部系统确认。</p>
        </div>
        <button
          className="secondary-action compact"
          onClick={() => {
            if (onOpenBuilder) {
              onOpenBuilder();
              return;
            }

            setIsBuilderOpen((current) => !current);
            setBuilderPanel('canvas');
          }}
          type="button"
        >
          {isBuilderOpen ? (
            <>
              <X size={14} aria-hidden="true" />
              关闭构建器
            </>
          ) : (
            <>
              <Workflow size={14} aria-hidden="true" />
              打开工作流程构建器
            </>
          )}
        </button>
      </div>
      {isBuilderOpen && (
        <section className="signalhub-workflow-builder" aria-label="Slack 式工作流程构建器">
          <div className="workflow-builder-topbar">
            <div>
              <span>Workflow Builder</span>
              <strong>{selectedTemplate?.label ?? '选择一个模板'}</strong>
            </div>
            <div className="workflow-builder-topbar-actions">
              {builderPanel !== 'canvas' && (
                <button className="ghost-action compact-action" onClick={() => setBuilderPanel('canvas')} type="button">
                  <ChevronLeft size={14} aria-hidden="true" />
                  返回画布
                </button>
              )}
              <button
                className="primary-action compact-action"
                disabled={!canPublish}
                onClick={() => setBuilderPanel('publish')}
                type="button"
              >
                发布工作流程
              </button>
            </div>
          </div>

          {builderPanel === 'canvas' && (
            <div className="workflow-builder-canvas">
              <button className="workflow-builder-node trigger" onClick={() => setBuilderPanel('trigger')} type="button">
                <span>触发器</span>
                <strong>{selectedTrigger.label}</strong>
                <small>{selectedTrigger.description}</small>
              </button>
              <ol className="workflow-builder-step-stack" aria-label="工作流程步骤">
                {selectedSteps.map((step, index) => {
                  if (!step) {
                    return null;
                  }

                  const Icon = step.icon;

                  return (
                    <li key={step.id}>
                      <span>{index + 1}</span>
                      <button onClick={() => setBuilderPanel('step')} type="button">
                        <Icon size={15} aria-hidden="true" />
                        <strong>{step.label}</strong>
                        <small>{step.description}</small>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <button className="workflow-builder-add-step" onClick={() => setBuilderPanel('step')} type="button">
                <Plus size={15} aria-hidden="true" />
                添加步骤
              </button>
              <div className="workflow-builder-variable-preview" aria-label="变量预览">
                <strong>变量</strong>
                <span>{'{{channel.name}}'}</span>
                <span>{'{{message.text}}'}</span>
                <span>{'{{actor.name}}'}</span>
              </div>
              {builderStatus && <p className="workflow-builder-status">{builderStatus}</p>}
            </div>
          )}

          {builderPanel === 'trigger' && (
            <div className="workflow-builder-picker" aria-label="选择触发器">
              <div className="workflow-builder-picker-heading">
                <strong>如何开始</strong>
                <span>选择一个 Slack 式触发条件，发布后会转成 SignalHub 的可审计意图。</span>
              </div>
              <div className="workflow-builder-option-grid">
                {workflowBuilderTriggers.map((trigger) => {
                  const Icon = trigger.icon;

                  return (
                    <button
                      className={selectedTriggerId === trigger.id ? 'active' : undefined}
                      key={trigger.id}
                      onClick={() => {
                        setSelectedTriggerId(trigger.id);
                        setBuilderPanel('canvas');
                      }}
                      type="button"
                    >
                      <Icon size={16} aria-hidden="true" />
                      <strong>{trigger.label}</strong>
                      <small>{trigger.description}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {builderPanel === 'step' && (
            <div className="workflow-builder-picker" aria-label="选择步骤">
              <div className="workflow-builder-picker-heading">
                <strong>添加操作</strong>
                <span>选择要加入此工作流程的动作，现有画板、List 和审批能力会被保留。</span>
              </div>
              <div className="workflow-builder-option-grid">
                {workflowBuilderSteps.map((step) => {
                  const Icon = step.icon;

                  return (
                    <button
                      className={selectedStepIds.includes(step.id) ? 'active' : undefined}
                      key={step.id}
                      onClick={() => handleToggleBuilderStep(step.id)}
                      type="button"
                    >
                      <Icon size={16} aria-hidden="true" />
                      <strong>{step.label}</strong>
                      <small>{step.description}</small>
                    </button>
                  );
                })}
              </div>
              <button className="primary-action compact-action" onClick={() => setBuilderPanel('canvas')} type="button">
                完成步骤选择
              </button>
            </div>
          )}

          {builderPanel === 'publish' && (
            <div className="workflow-builder-publish" aria-label="发布工作流程复核">
              <strong>发布工作流程</strong>
              <p>发布会把此配置映射到现有 SignalHub 工作流模板队列，并保留频道管理员确认边界。</p>
              <label>
                <span>模板</span>
                <select
                  aria-label="选择发布模板"
                  onChange={(event) => setSelectedTemplateId(event.target.value as WorkflowTemplateId)}
                  value={selectedTemplate?.id}
                >
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="workflow-builder-publish-summary">
                <span>{`触发器：${selectedTrigger.label}`}</span>
                <span>{`步骤：${selectedSteps.map((step) => step?.label).join(' / ')}`}</span>
                <span>{`风险：${selectedTemplate?.riskLevel ?? 'L1'}`}</span>
              </div>
              <div className="workflow-builder-publish-actions">
                <button className="ghost-action compact-action" onClick={() => setBuilderPanel('canvas')} type="button">
                  继续编辑
                </button>
                <button className="primary-action compact-action" disabled={!canPublish} onClick={handlePublishBuilderWorkflow} type="button">
                  确认发布并排队
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <div className="signalhub-workflow-template-grid">
        {templates.map((template) => {
          const queuedAction = findQueuedWorkflowTemplateAction(actions, template.id);
          const isQueued = Boolean(queuedAction);

          return (
            <article className={isQueued ? 'workflow-template-card queued' : 'workflow-template-card'} key={template.id}>
              <div>
                <strong>{template.label}</strong>
                <p>{template.description}</p>
              </div>
              <div className="workflow-template-meta" aria-label={`${template.label} 模板属性`}>
                <span>{template.priority}</span>
                <span>{template.riskLevel}</span>
                <span>{isQueued ? queuedAction?.status : '可启动'}</span>
              </div>
              <button
                className={isQueued ? 'secondary-action compact' : 'primary-action compact'}
                disabled={isQueued}
                onClick={() => onQueueTemplate(template.id)}
                type="button"
              >
                {isQueued ? (
                  <>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    {`已排队：${template.label}`}
                  </>
                ) : (
                  <>
                    <PlayCircle size={14} aria-hidden="true" />
                    {`启动模板：${template.label}`}
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

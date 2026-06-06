import { CheckCircle2, GitBranch, PlayCircle } from 'lucide-react';
import type { ActionItem } from '../domain/types';
import type {
  WorkflowTemplateDefinition,
  WorkflowTemplateId,
} from '../domain/workflowCommands';

function findQueuedWorkflowTemplateAction(actions: ActionItem[], templateId: WorkflowTemplateId) {
  const templateRef = `workflow-template:${templateId}`;

  return actions.find(
    (action) => action.origin?.type === 'WorkflowTemplate' && action.origin.sourceRefs.includes(templateRef),
  );
}

export function SignalHubWorkflowTemplates({
  actions,
  templates,
  onQueueTemplate,
}: {
  actions: ActionItem[];
  templates: WorkflowTemplateDefinition[];
  onQueueTemplate: (templateId: WorkflowTemplateId) => void;
}) {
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
      </div>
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

import type {
  ProjectManagementAutomationPreview,
  ProjectManagementAutomationRule,
} from '../../domain/projectManagementAutomation';

const targetLabelByTarget: Record<ProjectManagementAutomationRule['actionTarget'], string> = {
  external_delivery_system: '外部执行系统',
  ontocore_learning: 'OntoCore 知识回流',
  project_channel: '项目频道',
  project_management_committee: '项目管理委员会',
};

export function ProjectAutomationCenter({
  preview,
  rules,
}: {
  preview: ProjectManagementAutomationPreview;
  rules: ProjectManagementAutomationRule[];
}) {
  return (
    <section aria-label="项目自动化中心" className="project-automation-center">
      <div className="project-execution-heading">
        <div>
          <h3>项目自动化</h3>
          <p>把项目生命周期事件和受控动作包转成可试运行、可审批、可审计的自动化规则。</p>
        </div>
        <strong>{preview.summary.requiresApproval} 个需确认</strong>
      </div>
      <section aria-label="自动化规则" className="project-automation-rules">
        {rules.map((rule) => (
          <article key={rule.id}>
            <span>{rule.enabled ? '已启用' : '已停用'}</span>
            <strong>{rule.name}</strong>
            <small>
              {rule.triggerKind} -&gt; {targetLabelByTarget[rule.actionTarget]}
            </small>
          </article>
        ))}
      </section>
      <section aria-label="自动化试运行" className="project-automation-preview">
        {preview.rows.length > 0 ? (
          preview.rows.map((row) => (
            <article key={`${row.ruleId}:${row.packetId}`}>
              <div>
                <strong>{row.projectTitle}</strong>
                <span>{row.ruleName}</span>
              </div>
              <small>{targetLabelByTarget[row.target]}</small>
              <em>{row.status === 'requires_human_confirmation' ? '等待人工确认' : '可执行'}</em>
              {row.status === 'ready' ? (
                <button aria-label={`直接执行：${row.projectTitle}`} className="secondary-action compact" type="button">
                  执行
                </button>
              ) : null}
            </article>
          ))
        ) : (
          <p>当前规则没有匹配的动作包。</p>
        )}
      </section>
    </section>
  );
}

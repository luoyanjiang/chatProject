import type {
  ProjectManagementExternalMappingValidation,
} from '../../domain/projectManagementExternalMapping';
import type { ProjectManagementTargetSystem } from '../../domain/types';

const targetSystemLabelByKey: Record<ProjectManagementTargetSystem, string> = {
  feishu: '飞书项目/多维表格',
  generic: '通用外部系统',
  jira: 'Jira',
  linear: 'Linear',
  plane: 'Plane',
};

export function ProjectExternalMappingPanel({
  dryRunSummary,
  targetSystem,
  validation,
}: {
  dryRunSummary: {
    documentCount: number;
    itemCount: number;
    projectName: string;
    sourceRefs: string[];
  };
  targetSystem: ProjectManagementTargetSystem;
  validation: ProjectManagementExternalMappingValidation;
}) {
  const visibleSourceRefs = dryRunSummary.sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://'));

  return (
    <section aria-label="执行系统映射" className="project-external-mapping-panel">
      <div className="project-execution-heading">
        <div>
          <h3>执行系统映射</h3>
          <p>在交接前验证字段、修复缺口，并用脱敏来源做一次试运行。</p>
        </div>
        <strong>{targetSystemLabelByKey[targetSystem]}</strong>
      </div>
      <div className="project-external-mapping-layout">
        <section aria-label="映射健康" className={`project-external-mapping-health status-${validation.status}`}>
          <span>{validation.status === 'ready' ? '配置可用' : '需要修复'}</span>
          <strong>{validation.missingFields.length} 个字段缺失</strong>
          <small>
            {validation.status === 'ready'
              ? '可以先试运行，人工确认后再提交外部系统。'
              : '修复完成前只允许生成动作包，不会写入外部系统。'}
          </small>
        </section>
        <section aria-label="映射修复建议" className="project-external-mapping-repairs">
          {validation.repairGuidance.map((guidance) => (
            <article key={guidance}>
              <strong>{guidance}</strong>
            </article>
          ))}
        </section>
        <section aria-label="映射试运行摘要" className="project-external-mapping-dry-run">
          <span>{dryRunSummary.projectName}</span>
          <strong>
            {dryRunSummary.itemCount} 个需求 · {dryRunSummary.documentCount} 份文档
          </strong>
          <small>{visibleSourceRefs.join('、') || '暂无可展示来源引用'}</small>
        </section>
      </div>
    </section>
  );
}

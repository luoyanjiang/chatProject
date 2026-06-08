import { PackageCheck } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { projectStatusReadinessTone } from './connectorOperationsModel';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function ProjectStatusCallbackPanel({
  projects,
  summary,
  onOpenProjectReview,
}: {
  projects: WorkerOperationsOverview['projectStatusProjects'];
  summary: WorkerOperationsOverview['projectStatusSummary'];
  onOpenProjectReview: (ideaId: string) => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader
        icon={PackageCheck}
        title="项目状态回写"
        detail={`${summary.callbacksReceived} 次回写`}
      />
      <div className="connector-job-summary">
        <div>
          <span>已同步项目</span>
          <strong>{summary.syncedProjects}</strong>
        </div>
        <div>
          <span>复盘就绪</span>
          <strong>{summary.readyForReview}</strong>
        </div>
        <div>
          <span>阻塞/失败</span>
          <strong>{summary.blockedOrFailed}</strong>
        </div>
        <div>
          <span>等待回写</span>
          <strong>{summary.waitingForCallback}</strong>
        </div>
        <div>
          <span>回写超时</span>
          <strong>{summary.callbackOverdue}</strong>
        </div>
        <div>
          <span>工单完成</span>
          <strong>
            {summary.completedWorkOrders}/{summary.totalWorkOrders}
          </strong>
        </div>
        <div>
          <span>文档同步</span>
          <strong>{summary.documentSyncRate}%</strong>
        </div>
        <div>
          <span>最近回写</span>
          <strong>{summary.latestCallbackAt ?? '暂无'}</strong>
        </div>
        <div>
          <span>轮询运行</span>
          <strong>{summary.pollingRuns}</strong>
        </div>
        <div>
          <span>轮询失败</span>
          <strong>{summary.pollingFailures}</strong>
        </div>
        <div>
          <span>最近轮询</span>
          <strong>{summary.latestPollingRunAt ?? '暂无'}</strong>
        </div>
      </div>
      <div className="connector-job-meta">
        <span>来源 Plane / Jira / 飞书 callback / Jira polling</span>
        <span>就绪口径 外部项目 + 工单 + 文档</span>
        <span>处理角色 项目交接管理员</span>
      </div>
      {projects.length === 0 ? (
        <p className="body-copy">暂无项目状态明细。外部项目完成同步或收到 callback 后会显示项目、工单、文档和下一步动作。</p>
      ) : (
        <div className="worker-cycle-list">
          {projects.map((project) => (
            <article className="connector-job-row" key={project.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{project.externalProjectId ?? project.id}</h3>
                    <p>
                      {project.targetSystem} · {project.latestCallbackAt ?? '等待回写'}
                    </p>
                  </div>
                  <Badge tone={projectStatusReadinessTone[project.readiness]}>{project.readiness}</Badge>
                </div>
                <div className="connector-job-meta">
                  <span>状态 {project.status}</span>
                  <span>
                    工单 {project.completedWorkOrders}/{project.totalWorkOrders}
                  </span>
                  <span>文档 {project.documentSyncRate}%</span>
                  <span>{project.nextAction}</span>
                  {project.blockedReason && <span>原因 {project.blockedReason}</span>}
                </div>
              </div>
              <div className="workflow-actions connector-job-actions">
                <button
                  className="secondary-action"
                  disabled={!project.ideaId}
                  onClick={() => project.ideaId && onOpenProjectReview(project.ideaId)}
                  type="button"
                >
                  打开复盘
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

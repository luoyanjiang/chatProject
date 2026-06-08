import { ArrowRight, ListChecks } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import {
  connectorJobStatusOptions,
  connectorJobTone,
  type ConnectorJobRecord,
} from './connectorOperationsModel';
import type {
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementTargetSystem,
} from '../domain/types';

export function ConnectorJobListPanel({
  readinessByTarget,
  records,
  statusFilter,
  summary,
  onFailJob,
  onOpenPipeline,
  onRetryJob,
  onRunJob,
  onStatusFilterChange,
}: {
  readinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  records: ConnectorJobRecord[];
  statusFilter: ProjectManagementConnectorJobStatus | 'all';
  summary: ProjectManagementConnectorJobSummary;
  onFailJob: (jobKey: string) => void;
  onOpenPipeline: () => void;
  onRetryJob: (jobKey: string) => void;
  onRunJob: (jobKey: string) => void;
  onStatusFilterChange: (status: ProjectManagementConnectorJobStatus | 'all') => void;
}) {
  const hasJobs = summary.total > 0;

  return (
    <div className="panel wide">
      <PanelHeader icon={ListChecks} title="作业列表" detail={statusFilter === 'all' ? '全部状态' : statusFilter} />
      <div className="segmented" role="group" aria-label="连接器作业状态筛选">
        {connectorJobStatusOptions.map((option) => (
          <button
            className={statusFilter === option.key ? 'segment active' : 'segment'}
            key={option.key}
            onClick={() => onStatusFilterChange(option.key)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>

      {!hasJobs && (
        <div className="empty-state">
          <strong>暂无连接器作业</strong>
          <p>先在项目交接中把交接包加入目标项目系统队列。</p>
          <button className="primary-action" onClick={onOpenPipeline} type="button">
            打开项目交接
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {hasJobs && records.length === 0 && <p className="notice-text">当前筛选下没有作业。</p>}

      {records.length > 0 && (
        <div className="connector-job-list">
          {records.map((record) => {
            const { job, request } = record;
            const readiness = readinessByTarget[job.targetSystem];
            const canRun = job.status === 'queued' && readiness.canRunLive;
            const canSimulate = job.status === 'queued' && readiness.canRunMock;
            const canRetry = job.status === 'failed' && job.retryable;
            const canReplay = job.status === 'blocked' || job.status === 'dead_letter';
            const projectName = request?.body.project.name ?? job.adapterPayloadId;
            const targetName = request?.body.displayName ?? job.targetSystem;

            return (
              <article className="connector-job-row" key={record.key}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{projectName}</h3>
                      <p>
                        {targetName} · {job.idempotencyKey}
                      </p>
                    </div>
                    <Badge tone={connectorJobTone[job.status]}>{job.status}</Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>
                      尝试 {job.attempt}/{job.maxAttempts}
                    </span>
                    <span>请求 {job.requestId}</span>
                    <span>更新 {job.updatedAt}</span>
                    <span>配置 {readiness.status}</span>
                    <span>下次运行 {job.nextRunAt ?? '无'}</span>
                    {job.replayedAt && <span>重放 {job.replayedAt}</span>}
                    <span>外部项目 {job.receipt?.externalProjectId ?? '待生成'}</span>
                    <span>错误 {job.lastErrorMessage ?? '无'}</span>
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button className="secondary-action" disabled={!canRun} onClick={() => onRunJob(record.key)} type="button">
                    {readiness.canRunLive ? '运行' : '配置后运行'}
                  </button>
                  <button className="ghost-action" disabled={!canSimulate} onClick={() => onFailJob(record.key)} type="button">
                    模拟失败
                  </button>
                  <button
                    className="secondary-action"
                    disabled={!canRetry && !canReplay}
                    onClick={() => onRetryJob(record.key)}
                    type="button"
                  >
                    {canReplay ? '重放' : '重试'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

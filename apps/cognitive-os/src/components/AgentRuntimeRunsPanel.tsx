import { Bot } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import type { AgentRoleTemplate, AgentRuntimeRun, AgentTraceProjection } from '../domain/types';

export function AgentRuntimeRunsPanel({
  agentRoleTemplates,
  agentRuntimeRuns,
  agentTraceProjection,
  operationsOverview,
}: {
  agentRoleTemplates: AgentRoleTemplate[];
  agentRuntimeRuns: AgentRuntimeRun[];
  agentTraceProjection: AgentTraceProjection;
  operationsOverview: WorkerOperationsOverview;
}) {
  return (
    <div className="panel wide">
      <PanelHeader
        icon={Bot}
        title="Agent Runtime Runs"
        detail={`${operationsOverview.agentRuntimeSummary.total} 次运行`}
      />
      <div className="connector-job-summary">
        <div>
          <span>成功</span>
          <strong>{operationsOverview.agentRuntimeSummary.succeeded}</strong>
        </div>
        <div>
          <span>失败</span>
          <strong>{operationsOverview.agentRuntimeSummary.failed}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>{operationsOverview.agentRuntimeSummary.blocked}</strong>
        </div>
        <div>
          <span>运行中</span>
          <strong>{operationsOverview.agentRuntimeSummary.running}</strong>
        </div>
      </div>
      <div className="connector-job-meta">
        <span>AgentTrace {agentTraceProjection.total}</span>
        <span>高风险 {agentTraceProjection.highRiskCount}</span>
        <span>需审批 {agentTraceProjection.approvalRequiredCount}</span>
        <span>角色模板 {agentRoleTemplates.length}</span>
        <span>最新 {agentTraceProjection.latestTraceId ?? '无'}</span>
      </div>
      <div className="connector-config-meta">
        {agentRoleTemplates.slice(0, 7).map((template) => (
          <span key={template.id}>
            {template.name} · {template.defaultMode} · ≤{template.maxRiskLevel}
          </span>
        ))}
      </div>
      {agentRuntimeRuns.length === 0 ? (
        <p className="body-copy">暂无 Agent Runtime 记录。AI 摘要、讨论介入和 Idea 调研会在这里形成可回放流水。</p>
      ) : (
        <div className="worker-cycle-list">
          {agentRuntimeRuns.slice(0, 4).map((run) => {
            const trace = agentTraceProjection.traces.find((item) => item.runId === run.id);

            return (
              <article className="connector-job-row" key={run.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{trace?.agentRole ?? run.taskKind}</h3>
                      <p>
                        {run.actor} · {run.startedAt}
                      </p>
                    </div>
                    <Badge tone={run.status === 'succeeded' ? 'positive' : run.status === 'failed' ? 'warn' : 'accent'}>
                      {run.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>{run.channelId ?? run.ideaId ?? 'workspace'}</span>
                    <span>输入 {run.inputRefs.length}</span>
                    <span>输出 {run.outputRefs.length}</span>
                    {(run.researchArtifacts?.length ?? 0) > 0 && <span>产物 {run.researchArtifacts?.length}</span>}
                    <span>工具 {trace?.toolCalls.length ?? 0}</span>
                    <span>风险 {run.riskLevel}</span>
                    <span>审批 {trace?.policy.requiresApproval ? '需要' : run.approvalStatus}</span>
                    <span>{trace?.handoffMetadata.nextAction ?? '等待下一步'}</span>
                  </div>
                  {run.outputSummary && <p className="body-copy compact">{run.outputSummary}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

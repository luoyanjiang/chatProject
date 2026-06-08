import { Gauge } from 'lucide-react';

import { PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function InnovationOperationsOverviewPanel({
  operationsOverview,
  source,
}: {
  operationsOverview: WorkerOperationsOverview;
  source: 'backend' | 'local';
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Gauge} title="创新运营总览" detail={operationsOverview.health} />
      <div className="connector-job-summary">
        <div>
          <span>Signals</span>
          <strong>{operationsOverview.innovationSummary.signals.total}</strong>
        </div>
        <div>
          <span>高热受限</span>
          <strong>{operationsOverview.innovationSummary.signals.restricted}</strong>
        </div>
        <div>
          <span>Opportunities</span>
          <strong>{operationsOverview.innovationSummary.opportunities.total}</strong>
        </div>
        <div>
          <span>知识交互失败</span>
          <strong>{operationsOverview.innovationSummary.knowledgeInteractions.failed}</strong>
        </div>
        <div>
          <span>AgentTrace</span>
          <strong>{operationsOverview.innovationSummary.agentTraces.total}</strong>
        </div>
      </div>
      <div className="connector-job-meta">
        <span>创新数据源 {source === 'backend' ? '后端 read model' : '本地投影'}</span>
        <span>待人审 Signal {operationsOverview.innovationSummary.signals.pendingHumanReview}</span>
        <span>可立项机会 {operationsOverview.innovationSummary.opportunities.readyForProject}</span>
        <span>项目中 {operationsOverview.innovationSummary.opportunities.inProject}</span>
        <span>复盘中 {operationsOverview.innovationSummary.opportunities.reviewing}</span>
        <span>知识待处理 {operationsOverview.innovationSummary.knowledgeInteractions.pending}</span>
        <span>Agent 高风险 {operationsOverview.innovationSummary.agentTraces.highRisk}</span>
        <span>Agent 需审批 {operationsOverview.innovationSummary.agentTraces.approvalRequired}</span>
      </div>
    </div>
  );
}

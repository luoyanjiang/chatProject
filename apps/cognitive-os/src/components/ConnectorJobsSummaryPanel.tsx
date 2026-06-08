import { Clock } from 'lucide-react';

import { PanelHeader } from './commonUi';
import type { ProjectManagementConnectorJobSummary } from '../domain/types';

export function ConnectorJobsSummaryPanel({
  summary,
}: {
  summary: ProjectManagementConnectorJobSummary;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Clock} title="Connector Jobs" detail={`${summary.total} 个异步作业`} />
      <div className="connector-job-summary">
        <div>
          <span>排队</span>
          <strong>{summary.queued}</strong>
        </div>
        <div>
          <span>失败</span>
          <strong>{summary.failed}</strong>
        </div>
        <div>
          <span>可重试</span>
          <strong>{summary.retryable}</strong>
        </div>
        <div>
          <span>完成</span>
          <strong>{summary.succeeded}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>{summary.blocked}</strong>
        </div>
        <div>
          <span>死信</span>
          <strong>{summary.deadLetter}</strong>
        </div>
        <div>
          <span>下次重试</span>
          <strong>{summary.nextRetryAt ?? '无'}</strong>
        </div>
      </div>
      <p className="body-copy">
        外部项目系统的推送不再是一次性按钮，而是可观察、可重试、可审计的异步作业。
      </p>
    </div>
  );
}

import { useState } from 'react';
import type { ProjectExecutionModel, ProjectExecutionWorkItem } from '../../domain/projectExecutionModel';

const statusLabelByStatus: Record<ProjectExecutionWorkItem['status'], string> = {
  blocked: '阻塞',
  done: '完成',
  in_progress: '进行中',
  not_started: '未开始',
};

export function ProjectExecutionWorkbench({
  model,
  onOpenProjectChannel,
}: {
  model: ProjectExecutionModel;
  onOpenProjectChannel?: (projectId: string) => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<string | undefined>();
  const allItems = model.boardColumns.flatMap((column) => column.items);
  const selectedItem = allItems.find((item) => item.id === selectedItemId);
  const renderItemButton = (item: ProjectExecutionWorkItem) => (
    <button
      aria-label={`查看执行工作项：${item.title}`}
      className="project-execution-item-button"
      key={item.id}
      onClick={() => setSelectedItemId(item.id)}
      type="button"
    >
      <strong>{item.title}</strong>
      <span>{item.projectTitle}</span>
      <small>
        {item.kind} · {item.priority}
      </small>
    </button>
  );

  return (
    <section aria-label="项目执行工作台" className="project-execution-workbench">
      <div className="project-execution-heading">
        <div>
          <h3>项目执行</h3>
          <p>用轻量执行视图承接已立项项目；复杂执行真相可回流自 Jira、飞书项目或 DeliveryHub。</p>
        </div>
        <strong>{model.summary.completionPercent}%</strong>
      </div>
      <div aria-label="执行视图" className="project-execution-viewbar" role="toolbar">
        <button aria-pressed="true" type="button">
          列表
        </button>
        <button aria-pressed="false" type="button">
          看板
        </button>
        <button aria-pressed="false" type="button">
          时间线
        </button>
      </div>
      <div className="project-execution-summary">
        <article>
          <span>总工作项</span>
          <strong>{model.summary.total}</strong>
        </article>
        <article>
          <span>进行中</span>
          <strong>{model.summary.inProgress}</strong>
        </article>
        <article>
          <span>阻塞</span>
          <strong>{model.summary.blocked}</strong>
        </article>
        <article>
          <span>逾期</span>
          <strong>{model.summary.overdue}</strong>
        </article>
      </div>
      <div className={`project-execution-layout${selectedItem ? ' with-detail' : ''}`}>
        <section aria-label="执行看板摘要" className="project-execution-board">
          {model.boardColumns.map((column) => (
            <article aria-label={`执行列：${column.label}`} key={column.status}>
              <div>
                <span>{column.label}</span>
                <strong>{column.count}</strong>
              </div>
              {column.items.slice(0, 4).map(renderItemButton)}
            </article>
          ))}
        </section>
        <section aria-label="执行时间线" className="project-execution-timeline">
          {model.timeline.slice(0, 8).map((item) => (
            <article key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.lane}</span>
              <small>
                {item.startDate ?? '未排期'} - {item.dueDate ?? '未定'} · {statusLabelByStatus[item.status]}
              </small>
            </article>
          ))}
        </section>
        {selectedItem ? (
          <aside aria-label="执行工作项详情" className="project-execution-detail">
            <div>
              <span>{selectedItem.projectTitle}</span>
              <h3>{selectedItem.title}</h3>
            </div>
            <dl>
              <div>
                <dt>类型</dt>
                <dd>{selectedItem.kind}</dd>
              </div>
              <div>
                <dt>状态</dt>
                <dd>{statusLabelByStatus[selectedItem.status]}</dd>
              </div>
              <div>
                <dt>负责人</dt>
                <dd>{selectedItem.ownerId ?? selectedItem.assigneeId ?? '未设置'}</dd>
              </div>
              <div>
                <dt>来源</dt>
                <dd>{selectedItem.sourceRefs.slice(0, 2).join('、')}</dd>
              </div>
            </dl>
            <button
              aria-label={`打开项目频道：${selectedItem.projectTitle}`}
              className="secondary-action compact"
              onClick={() => onOpenProjectChannel?.(selectedItem.projectId)}
              type="button"
            >
              打开项目频道
            </button>
          </aside>
        ) : null}
      </div>
    </section>
  );
}

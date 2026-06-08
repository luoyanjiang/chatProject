import { DatabaseZap } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { BackendResourceDescriptor } from '../domain/backendResources';

export function BackendApiBoundaryPanel({
  resources,
}: {
  resources: BackendResourceDescriptor[];
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={DatabaseZap} title="后端 API 边界" detail={`${resources.length} 个资源集合`} />
      <p className="body-copy">当前 localStorage snapshot 已拆成真实后端可落库的资源集合；替换为后端时优先保持这些聚合根和命令边界。</p>
      <div className="connector-config-grid">
        {resources.map((resource) => (
          <article className="connector-config-card" key={resource.key}>
            <div className="connector-config-heading">
              <div>
                <h3>{resource.collectionName}</h3>
                <p>
                  {resource.aggregateRoot} · {resource.writeModel}
                </p>
              </div>
              <Badge
                tone={
                  resource.writeModel === 'append_only_audit'
                    ? 'accent'
                    : resource.writeModel === 'approval_required'
                      ? 'warn'
                      : 'neutral'
                }
              >
                {resource.count}
              </Badge>
            </div>
            <div className="connector-config-meta">
              <span>父级 {resource.parentKey ?? 'workspace'}</span>
              <span>列表 {resource.endpoints.list}</span>
              <span>详情 {resource.endpoints.detail ?? '无'}</span>
            </div>
            <p>{resource.persistenceNote}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

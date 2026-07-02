import type { ProjectManagementSavedView } from '../../domain/projectManagementSavedViews';

export function ProjectSavedViewBar({
  activeViewId,
  ariaLabel = '项目保存视图',
  buttonLabelPrefix = '项目保存视图',
  currentLabel,
  onSelectView,
  views,
}: {
  activeViewId: string;
  ariaLabel?: string;
  buttonLabelPrefix?: string;
  currentLabel?: string;
  onSelectView: (viewId: string) => void;
  views: ProjectManagementSavedView[];
}) {
  return (
    <div aria-label={ariaLabel} className="project-saved-view-bar" role="toolbar">
      {views.map((view) => (
        <button
          aria-label={`${buttonLabelPrefix}：${view.label}，${view.count} 项`}
          aria-pressed={activeViewId === view.id}
          key={view.id}
          onClick={() => onSelectView(view.id)}
          title={view.description}
          type="button"
        >
          <span>{view.label}</span>
          <strong>{view.count}</strong>
        </button>
      ))}
      {currentLabel ? <small>当前视图：{currentLabel}</small> : null}
    </div>
  );
}

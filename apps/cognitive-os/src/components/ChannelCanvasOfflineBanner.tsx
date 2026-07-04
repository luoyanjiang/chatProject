import { CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import {
  getAppOfflineSyncBannerContent,
  type AppOfflineSyncState,
} from '../domain/appOfflineSyncModel';

/**
 * 文档区顶部离线提示条（Task 3.5）：
 * 离线＝琥珀色「已离线 · 更改持续保存在本地快照…」+ 待同步计数；
 * 重连中＝按序同步进行时；同步完成＝短暂的绿色回执。
 * 仅 backend 模式渲染（mock 模式本地快照即真相，不显示）。
 */
export function ChannelCanvasOfflineBanner({
  onRetrySync,
  state,
}: {
  /** 浏览器在线但仍处离线态（如初始离线快照回退）时的手动重试入口。 */
  onRetrySync?: () => void;
  state: AppOfflineSyncState;
}) {
  const content = getAppOfflineSyncBannerContent(state);
  if (!content) {
    return null;
  }

  return (
    <div
      aria-label="文档离线同步状态"
      className={`slack-canvas-offline-banner tone-${content.tone}`}
      role="status"
    >
      {content.tone === 'offline' ? (
        <CloudOff size={14} aria-hidden="true" />
      ) : content.tone === 'reconnecting' ? (
        <RefreshCw size={14} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={14} aria-hidden="true" />
      )}
      <span className="slack-canvas-offline-banner-message">{content.message}</span>
      <em className="slack-canvas-offline-banner-count">{content.pendingLabel}</em>
      {content.showRetryAction && onRetrySync ? (
        <button onClick={onRetrySync} type="button">
          立即同步
        </button>
      ) : null}
    </div>
  );
}

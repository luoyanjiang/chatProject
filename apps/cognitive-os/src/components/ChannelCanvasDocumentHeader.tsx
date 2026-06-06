import type { ChannelCanvas } from '../domain/types';
import { Badge } from './commonUi';
import { normalizeChannelDocumentTitle } from './channelWorkArtifactModel';

const channelCanvasPurposeLabel: Record<ChannelCanvas['purpose'], string> = {
  custom: '自定义文档',
  idea_validation: 'Idea 验证',
  opportunity_discovery: '机会发现',
  post_launch_review: '复盘学习',
  project_handoff: '立项交接',
};

export function ChannelCanvasDocumentHeader({
  blockCount,
  canvas,
  showPurpose = true,
  showUpdatedAt = true,
  title,
  useCanvasStatusTone = true,
  onChangeTitle,
}: {
  blockCount: number;
  canvas: ChannelCanvas;
  showPurpose?: boolean;
  showUpdatedAt?: boolean;
  title: string;
  useCanvasStatusTone?: boolean;
  onChangeTitle: (title: string) => void;
}) {
  const saveTone = useCanvasStatusTone && canvas.status !== 'active' ? 'neutral' : 'positive';

  return (
    <header className="slack-canvas-document-header">
      <span className="slack-canvas-document-icon" aria-hidden="true">文</span>
      {showPurpose ? <span>{channelCanvasPurposeLabel[canvas.purpose]}</span> : null}
      <h3 aria-label={title}>
        <input
          aria-label="文档标题"
          className="slack-canvas-title-input"
          onChange={(event) => onChangeTitle(event.target.value)}
          value={normalizeChannelDocumentTitle(canvas.title)}
        />
      </h3>
      <div className="slack-canvas-meta">
        <Badge tone={saveTone}>自动保存</Badge>
        <span>{blockCount} 个内容块</span>
        {showUpdatedAt ? <span>更新于 {canvas.updatedAt.slice(0, 10)}</span> : null}
      </div>
    </header>
  );
}

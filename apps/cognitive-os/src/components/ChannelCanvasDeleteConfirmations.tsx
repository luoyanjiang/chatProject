import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDeleteConfirmations({
  deleteBlockCandidate,
  deleteCanvasCandidate,
  onCancelDeleteBlocks,
  onCancelDeleteCanvas,
  onConfirmDeleteBlocks,
  onConfirmDeleteCanvas,
}: {
  deleteBlockCandidate?: ChannelCanvasBlock[];
  deleteCanvasCandidate?: ChannelCanvas;
  onCancelDeleteBlocks: () => void;
  onCancelDeleteCanvas: () => void;
  onConfirmDeleteBlocks: (blockIds: string[]) => void;
  onConfirmDeleteCanvas: (canvasId: string) => void;
}) {
  const deleteCanvasTitle = deleteCanvasCandidate ? formatChannelDocumentTitle(deleteCanvasCandidate.title) : '';
  const deleteBlockLabel =
    deleteBlockCandidate && deleteBlockCandidate.length > 1
      ? `${deleteBlockCandidate.length} 个块`
      : deleteBlockCandidate?.[0]?.title.trim() || '无标题块';

  return (
    <>
      {deleteCanvasCandidate ? (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={`确认删除文档：${deleteCanvasTitle}`}
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>删除“{deleteCanvasTitle}”？</h4>
            <p>删除后，这个文档和文档内的内容块会从当前频道移除。相关讨论、来源消息和审计记录仍会保留。</p>
            <div className="slack-list-confirmation-actions">
              <button className="ghost-action compact-action" onClick={onCancelDeleteCanvas} type="button">
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => onConfirmDeleteCanvas(deleteCanvasCandidate.id)}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {deleteBlockCandidate ? (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={
              deleteBlockCandidate.length > 1
                ? `确认删除 ${deleteBlockCandidate.length} 个块`
                : `确认删除块：${deleteBlockLabel}`
            }
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>{deleteBlockCandidate.length > 1 ? `删除选中的 ${deleteBlockCandidate.length} 个块？` : `删除“${deleteBlockLabel}”块？`}</h4>
            <p>删除后，选中的文档块会从当前文档移除。来源消息、讨论和审计记录仍会保留。</p>
            <div className="slack-list-confirmation-actions">
              <button className="ghost-action compact-action" onClick={onCancelDeleteBlocks} type="button">
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => onConfirmDeleteBlocks(deleteBlockCandidate.map((block) => block.id))}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

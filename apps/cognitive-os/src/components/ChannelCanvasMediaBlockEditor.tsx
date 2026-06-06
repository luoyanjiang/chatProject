import { useRef, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent } from 'react';
import { Image as ImageIcon, Paperclip, Upload } from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';
import {
  channelCanvasMediaFallbackDataUrl,
  clampChannelCanvasImageDisplayHeight,
  clampChannelCanvasImageDisplayWidth,
  createChannelCanvasMediaPayloadFromFile,
  defaultChannelCanvasImageDisplayHeight,
  defaultChannelCanvasImageDisplayWidth,
  formatChannelCanvasFileSize,
  parseChannelCanvasMediaPayload,
  serializeChannelCanvasMediaPayload,
} from './channelCanvasMediaModel';

export function ChannelCanvasMediaBlockEditor({
  block,
  blockTitle,
  isEditing,
  onSelect,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  isEditing: boolean;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body' | 'title'>>) => void;
}) {
  const isImageBlock = block.kind === 'image';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const payload = parseChannelCanvasMediaPayload(block.body);
  const inputLabel = `选择${isImageBlock ? '图片' : '附件'}：${blockTitle}`;
  const emptyTitle = isImageBlock ? '插入图片' : '插入附件';
  const emptyHint = isImageBlock ? '选择图片文件，或直接把剪贴板图片粘贴到文档。' : '选择要附加到当前文档的文件。';
  const imageDisplayWidth = clampChannelCanvasImageDisplayWidth(
    payload?.displayWidth ?? defaultChannelCanvasImageDisplayWidth,
  );
  const imageDisplayHeight = clampChannelCanvasImageDisplayHeight(
    payload?.displayHeight ?? defaultChannelCanvasImageDisplayHeight,
  );

  const handleFileChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }

    const mediaPayload = await createChannelCanvasMediaPayloadFromFile(file);
    onUpdateBlock(block.id, {
      body: serializeChannelCanvasMediaPayload(mediaPayload),
      title: file.name || block.title || (isImageBlock ? '图片' : '附件'),
    });
  };

  const handleUploadButtonClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const fileInput = fileInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (typeof fileInput?.showPicker === 'function') {
      fileInput.showPicker();
      return;
    }

    fileInput?.click();
  };

  const handleResizePointerDown =
    (mode: 'corner' | 'height' | 'width') => (event: PointerEvent<HTMLButtonElement>) => {
      if (!payload || !isImageBlock) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startY = event.clientY;
      const startWidth = imageDisplayWidth;
      const startHeight = imageDisplayHeight;
      const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
        const nextWidth =
          mode === 'width' || mode === 'corner'
            ? clampChannelCanvasImageDisplayWidth(startWidth + moveEvent.clientX - startX)
            : startWidth;
        const nextHeight =
          mode === 'height' || mode === 'corner'
            ? clampChannelCanvasImageDisplayHeight(startHeight + moveEvent.clientY - startY)
            : startHeight;

        onUpdateBlock(block.id, {
          body: serializeChannelCanvasMediaPayload({
            ...payload,
            displayHeight: nextHeight,
            displayWidth: nextWidth,
          }),
        });
      };
      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp, { once: true });
    };

  return (
    <div className={`slack-canvas-media-block ${isImageBlock ? 'image' : 'attachment'}`} onFocus={onSelect}>
      <input
        accept={isImageBlock ? 'image/*' : undefined}
        aria-label={inputLabel}
        className="slack-canvas-media-file-input"
        onChange={(event) => void handleFileChange(event.target.files)}
        ref={fileInputRef}
        type="file"
      />
      {payload ? (
        isImageBlock ? (
          <figure
            aria-label={`图片：${payload.name}`}
            className="slack-canvas-image-figure"
            style={
              {
                '--slack-canvas-image-height': `${imageDisplayHeight}px`,
                '--slack-canvas-image-width': `${imageDisplayWidth}px`,
              } as CSSProperties
            }
          >
            <div className="slack-canvas-image-frame">
              <img alt={payload.name} src={payload.dataUrl || channelCanvasMediaFallbackDataUrl(payload)} />
              {isEditing ? (
                <>
                  <button
                    aria-label="拖拽调整图片宽度"
                    className="slack-canvas-image-resize-handle width"
                    onPointerDown={handleResizePointerDown('width')}
                    title="拖拽调整图片宽度"
                    type="button"
                  />
                  <button
                    aria-label="拖拽调整图片高度"
                    className="slack-canvas-image-resize-handle height"
                    onPointerDown={handleResizePointerDown('height')}
                    title="拖拽调整图片高度"
                    type="button"
                  />
                  <button
                    aria-label="拖拽调整图片宽高"
                    className="slack-canvas-image-resize-handle corner"
                    onPointerDown={handleResizePointerDown('corner')}
                    title="拖拽调整图片宽高"
                    type="button"
                  />
                </>
              ) : null}
            </div>
            <div className="slack-canvas-media-actions">
              <button className="ghost-action compact-action" onClick={handleUploadButtonClick} type="button">
                更换图片
              </button>
            </div>
          </figure>
        ) : (
          <div className="slack-canvas-attachment-row">
            <a
              aria-label={`附件：${payload.name}`}
              className="slack-canvas-attachment-card"
              download={payload.name}
              href={payload.dataUrl || channelCanvasMediaFallbackDataUrl(payload)}
            >
              <Paperclip size={18} aria-hidden="true" />
              <span>
                <strong>{payload.name}</strong>
                <small>
                  {payload.mimeType} · {formatChannelCanvasFileSize(payload.size)}
                </small>
              </span>
            </a>
            <button className="ghost-action compact-action" onClick={handleUploadButtonClick} type="button">
              更换附件
            </button>
          </div>
        )
      ) : (
        <div className="slack-canvas-media-empty">
          {isImageBlock ? <ImageIcon size={20} aria-hidden="true" /> : <Paperclip size={20} aria-hidden="true" />}
          <span>
            <strong>{emptyTitle}</strong>
            <small>{emptyHint}</small>
          </span>
          <button
            aria-label={`上传${isImageBlock ? '图片' : '附件'}：${blockTitle}`}
            className="secondary-action compact-action"
            onClick={handleUploadButtonClick}
            type="button"
          >
            <Upload size={14} aria-hidden="true" />
            上传{isImageBlock ? '图片' : '附件'}
          </button>
        </div>
      )}
    </div>
  );
}

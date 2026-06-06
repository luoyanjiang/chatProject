import type { ChangeEvent } from 'react';
import type { ChannelCanvasBlockKind } from '../domain/types';

export const directChannelCanvasImageInputId = 'channel-canvas-direct-image-input';
export const directChannelCanvasAttachmentInputId = 'channel-canvas-direct-attachment-input';

type ChannelCanvasDirectMediaKind = Extract<ChannelCanvasBlockKind, 'attachment' | 'image'>;

export function ChannelCanvasDirectMediaFileInputs({
  onChange,
}: {
  onChange: (kind: ChannelCanvasDirectMediaKind) => (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <>
      <input
        accept="image/*"
        aria-label="选择要插入的图片"
        className="slack-canvas-media-file-input"
        id={directChannelCanvasImageInputId}
        onChange={onChange('image')}
        type="file"
      />
      <input
        aria-label="选择要插入的附件"
        className="slack-canvas-media-file-input"
        id={directChannelCanvasAttachmentInputId}
        onChange={onChange('attachment')}
        type="file"
      />
    </>
  );
}

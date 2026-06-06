import type { ClipboardEvent, ReactNode } from 'react';
import type { ChannelCanvas } from '../domain/types';
import { ChannelCanvasDocumentHeader } from './ChannelCanvasDocumentHeader';

export function ChannelCanvasDocumentArticle({
  blockCount,
  canvas,
  children,
  sourceRefs,
  title,
  onChangeTitle,
  onPaste,
}: {
  blockCount: number;
  canvas: ChannelCanvas;
  children: ReactNode;
  sourceRefs: string[];
  title: string;
  onChangeTitle: (title: string) => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
}) {
  return (
    <article className="slack-canvas-document wide" aria-label={`${title} 文档`} onPaste={onPaste}>
      <ChannelCanvasDocumentHeader
        blockCount={blockCount}
        canvas={canvas}
        title={title}
        onChangeTitle={onChangeTitle}
      />

      <div className="artifact-ref-row" aria-label={`${title} 来源`}>
        {sourceRefs.slice(0, 5).map((ref) => (
          <span key={ref}>{ref}</span>
        ))}
      </div>

      {children}
    </article>
  );
}

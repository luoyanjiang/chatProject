export type ChannelCanvasBlockLineSelectionSegment = {
  blockId: string;
  height: number;
  left: number;
  top: number;
  width: number;
};

export function ChannelCanvasBlockLineSelectionOverlay({
  blockId,
  segment,
}: {
  blockId: string;
  segment?: ChannelCanvasBlockLineSelectionSegment;
}) {
  if (!segment) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="slack-canvas-block-line-selection"
      data-canvas-block-line-selection-id={blockId}
      style={{
        height: segment.height,
        left: segment.left,
        top: segment.top,
        width: segment.width,
      }}
    />
  );
}

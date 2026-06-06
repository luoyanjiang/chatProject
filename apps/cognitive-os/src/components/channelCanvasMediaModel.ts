import type { ChannelCanvasBlock } from '../domain/types';

export type ChannelCanvasMediaPayload = {
  dataUrl: string;
  displayHeight?: number;
  displayWidth?: number;
  mimeType: string;
  name: string;
  size: number;
};

export const channelCanvasMediaFallbackDataUrl = (file: { mimeType?: string; name?: string; type?: string }) =>
  `data:${file.type || file.mimeType || 'application/octet-stream'};name=${encodeURIComponent(file.name || 'file')};base64,`;

export const parseChannelCanvasMediaPayload = (body: string): ChannelCanvasMediaPayload | undefined => {
  try {
    const parsed = JSON.parse(body) as Partial<ChannelCanvasMediaPayload>;
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
      return undefined;
    }

    return {
      dataUrl: typeof parsed.dataUrl === 'string' ? parsed.dataUrl : '',
      displayHeight:
        typeof parsed.displayHeight === 'number' && Number.isFinite(parsed.displayHeight)
          ? parsed.displayHeight
          : undefined,
      displayWidth:
        typeof parsed.displayWidth === 'number' && Number.isFinite(parsed.displayWidth)
          ? parsed.displayWidth
          : undefined,
      mimeType: typeof parsed.mimeType === 'string' && parsed.mimeType ? parsed.mimeType : 'application/octet-stream',
      name: parsed.name,
      size: typeof parsed.size === 'number' && Number.isFinite(parsed.size) ? parsed.size : 0,
    };
  } catch {
    return undefined;
  }
};

export const serializeChannelCanvasMediaPayload = (payload: ChannelCanvasMediaPayload) => JSON.stringify(payload);

export const formatChannelCanvasFileSize = (size: number) => {
  if (!Number.isFinite(size) || size <= 0) {
    return '大小未知';
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

export const defaultChannelCanvasImageDisplayWidth = 640;
export const defaultChannelCanvasImageDisplayHeight = 360;

const minChannelCanvasImageDisplayWidth = 180;
const minChannelCanvasImageDisplayHeight = 120;
const maxChannelCanvasImageDisplayWidth = 2400;
const maxChannelCanvasImageDisplayHeight = 900;

export const clampChannelCanvasImageDisplayWidth = (width: number) =>
  Math.min(maxChannelCanvasImageDisplayWidth, Math.max(minChannelCanvasImageDisplayWidth, Math.round(width)));

export const clampChannelCanvasImageDisplayHeight = (height: number) =>
  Math.min(maxChannelCanvasImageDisplayHeight, Math.max(minChannelCanvasImageDisplayHeight, Math.round(height)));

const readChannelCanvasFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve(channelCanvasMediaFallbackDataUrl(file));
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      resolve(typeof reader.result === 'string' ? reader.result : channelCanvasMediaFallbackDataUrl(file));
    });
    reader.addEventListener('error', () => {
      resolve(channelCanvasMediaFallbackDataUrl(file));
    });
    reader.readAsDataURL(file);
  });

export const createChannelCanvasMediaPayloadFromFile = async (file: File): Promise<ChannelCanvasMediaPayload> => ({
  dataUrl: await readChannelCanvasFileAsDataUrl(file),
  mimeType: file.type || 'application/octet-stream',
  name: file.name || '未命名文件',
  size: file.size,
});

export const getChannelCanvasPastedImageFiles = (clipboardData: DataTransfer | null | undefined) => {
  if (!clipboardData) {
    return [];
  }

  const filesFromItems = Array.from(clipboardData.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));

  if (filesFromItems.length > 0) {
    return filesFromItems;
  }

  return Array.from(clipboardData.files ?? []).filter((file) => file.type.startsWith('image/'));
};

export const getChannelCanvasMediaExportText = (block: ChannelCanvasBlock) => {
  const payload = parseChannelCanvasMediaPayload(block.body);
  if (!payload) {
    return block.kind === 'image' ? '图片未选择' : '附件未选择';
  }

  const kindLabel = block.kind === 'image' ? '图片' : '附件';
  return `${kindLabel}：${payload.name} (${payload.mimeType}, ${formatChannelCanvasFileSize(payload.size)})`;
};

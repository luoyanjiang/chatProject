import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';
import { getChannelCanvasMediaExportText } from './channelCanvasMediaModel';
import {
  escapeChannelCanvasRichText,
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';

export type ChannelCanvasExportFormat = 'image' | 'pdf' | 'word';

export const sanitizeChannelCanvasExportFileName = (value: string) => {
  const normalizedValue = value.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-');
  return normalizedValue || '未命名文档';
};

export const getChannelCanvasExportLines = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const title = formatChannelDocumentTitle(canvas.title);
  return [
    title,
    '',
    ...blocks.flatMap((block) => {
      const blockTitle = formatChannelDocumentTitle(block.title, '无标题块');
      const bodyText =
        block.kind === 'image' || block.kind === 'attachment'
          ? getChannelCanvasMediaExportText(block)
          : stripChannelCanvasHtmlToText(block.body);
      return [blockTitle, bodyText, ''].filter((line) => line.length > 0);
    }),
  ];
};

const escapeChannelCanvasPdfText = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const createChannelCanvasPdfBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const lines = getChannelCanvasExportLines(canvas, blocks)
    .map((line) => escapeChannelCanvasPdfText(line))
    .slice(0, 38);
  const stream = lines
    .map((line, index) => `BT /F1 ${index === 0 ? 18 : 11} Tf 48 ${790 - index * 19} Td (${line}) Tj ET`)
    .join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
};

const createChannelCanvasWordBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const title = formatChannelDocumentTitle(canvas.title);
  const body = blocks
    .map((block) => {
      const blockTitle = formatChannelDocumentTitle(block.title, '无标题块');
      const blockBody =
        block.kind === 'image' || block.kind === 'attachment'
          ? escapeChannelCanvasRichText(getChannelCanvasMediaExportText(block))
          : sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(block.body));
      return `<section><h2>${escapeChannelCanvasRichText(blockTitle)}</h2><div>${blockBody}</div></section>`;
    })
    .join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeChannelCanvasRichText(title)}</title></head><body><h1>${escapeChannelCanvasRichText(title)}</h1>${body}</body></html>`;
  return new Blob([html], { type: 'application/msword' });
};

const createChannelCanvasImageBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const lines = getChannelCanvasExportLines(canvas, blocks).slice(0, 32);
  const height = Math.max(260, 90 + lines.length * 24);
  const text = lines
    .map(
      (line, index) =>
        `<text x="44" y="${62 + index * 24}" class="${index === 0 ? 'title' : 'body'}">${escapeChannelCanvasRichText(line)}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}"><style>.title{font:700 28px Arial,sans-serif;fill:#0f172a}.body{font:500 16px Arial,sans-serif;fill:#334155}</style><rect width="960" height="${height}" rx="18" fill="#ffffff"/><rect x="24" y="24" width="912" height="${height - 48}" rx="14" fill="#f8fbfa" stroke="#d9e4df"/>${text}</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
};

export const createChannelCanvasExportBlob = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
) => {
  if (format === 'word') {
    return createChannelCanvasWordBlob(canvas, blocks);
  }
  if (format === 'pdf') {
    return createChannelCanvasPdfBlob(canvas, blocks);
  }

  return createChannelCanvasImageBlob(canvas, blocks);
};

export const downloadChannelCanvasDocument = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
) => {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }

  const extensionByFormat: Record<ChannelCanvasExportFormat, string> = {
    image: 'svg',
    pdf: 'pdf',
    word: 'doc',
  };
  const blob = createChannelCanvasExportBlob(canvas, blocks, format);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${sanitizeChannelCanvasExportFileName(formatChannelDocumentTitle(canvas.title))}.${extensionByFormat[format]}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL?.(objectUrl);
};

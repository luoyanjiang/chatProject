import type { ChannelCanvas, ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';
import { getChannelCanvasMediaExportText, parseChannelCanvasMediaPayload } from './channelCanvasMediaModel';
import { getChannelCanvasListRefId, isChannelCanvasListBlock, isChannelCanvasMediaBlock } from './channelCanvasBlockModel';
import { parseChannelCanvasTodoItems, isChannelCanvasTodoBlock } from './channelCanvasTodoModel';
import { isChannelCanvasTableBlock, parseChannelCanvasTableBody } from './channelCanvasTableModel';
import {
  escapeChannelCanvasRichText,
  formatChannelCanvasRichTextBody,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';

export type ChannelCanvasExportFormat = 'image' | 'markdown' | 'pdf' | 'docx';

export type ChannelCanvasSemanticExportOptions = {
  creatorLabel?: string;
  lastEditorLabel?: string;
  listItems?: ChannelListItem[];
  lists?: ChannelList[];
  pathSegments?: string[];
};

type ExportTextRun = {
  bold?: boolean;
  break?: number;
  color?: string;
  italic?: boolean;
  strike?: boolean;
  text: string;
  underline?: boolean;
};

type ExportParagraph = {
  index?: number;
  kind: 'bullet' | 'heading3' | 'heading4' | 'numbered' | 'paragraph' | 'quote';
  runs: ExportTextRun[];
};

type ExportSection =
  | {
      kind: 'media';
      payloadText: string;
      sourceRefs: string[];
      title: string;
    }
  | {
      kind: 'paragraphs';
      paragraphs: ExportParagraph[];
      sourceRefs: string[];
      title: string;
    }
  | {
      kind: 'table';
      rows: string[][];
      sourceRefs: string[];
      title: string;
    }
  | {
      items: Array<{ checked: boolean; text: string }>;
      kind: 'todos';
      sourceRefs: string[];
      title: string;
    };

const channelCanvasPdfMarginMm = 12;
const channelCanvasDocxMimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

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

const formatMarkdownRuns = (runs: ExportTextRun[]) =>
  runs
    .map((run) => {
      if (run.break) {
        return '\n'.repeat(run.break);
      }

      let text = run.text;
      if (!text.trim()) {
        return text;
      }
      if (run.strike) {
        text = `~~${text}~~`;
      }
      if (run.italic) {
        text = `*${text}*`;
      }
      if (run.bold) {
        text = `**${text}**`;
      }
      return text;
    })
    .join('');

const formatMarkdownTableCell = (cell: string) => cell.replaceAll('|', '｜').replace(/\r?\n/g, '<br>') || ' ';

const formatMarkdownTable = (rows: string[][]) => {
  const [headerRow, ...bodyRows] = rows.length > 0 ? rows : [['列 1', '列 2']];
  return [
    `| ${headerRow.map(formatMarkdownTableCell).join(' | ')} |`,
    `| ${headerRow.map(() => '---').join(' | ')} |`,
    ...bodyRows.map((row) => `| ${row.map(formatMarkdownTableCell).join(' | ')} |`),
  ].join('\n');
};

/**
 * 语义化 Markdown 导出：块标题→`##`、body 内 h3/h4→`##`/`###`、todo→`- [ ]`、
 * 表格→MD 表格、引用→`>`；块 sourceRefs 收敛为文末脚注列表（`[^n]: ref`）。
 */
export const getChannelCanvasExportMarkdown = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  options?: ChannelCanvasSemanticExportOptions,
) => {
  const title = formatChannelDocumentTitle(canvas.title);
  const footnoteRefs: string[] = [];
  const buildFootnoteMarkers = (sourceRefs: string[]) =>
    sourceRefs
      .map((sourceRef) => {
        const existingIndex = footnoteRefs.indexOf(sourceRef);
        const footnoteIndex = existingIndex >= 0 ? existingIndex : footnoteRefs.push(sourceRef) - 1;
        return `[^${footnoteIndex + 1}]`;
      })
      .join('');

  const sectionsMarkdown = getChannelCanvasExportSections(canvas, blocks, options).map((section) => {
    const heading = `## ${section.title}${buildFootnoteMarkers(section.sourceRefs)}`;
    if (section.kind === 'media') {
      return `${heading}\n\n${section.payloadText}`;
    }
    if (section.kind === 'table') {
      return `${heading}\n\n${formatMarkdownTable(section.rows)}`;
    }
    if (section.kind === 'todos') {
      const todoLines = section.items.map((item) => `- [${item.checked ? 'x' : ' '}] ${item.text || '待补充'}`);
      return `${heading}\n\n${todoLines.join('\n')}`;
    }

    const paragraphLines = section.paragraphs.map((paragraph) => {
      const text = formatMarkdownRuns(paragraph.runs);
      if (paragraph.kind === 'heading3') {
        return `## ${text}`;
      }
      if (paragraph.kind === 'heading4') {
        return `### ${text}`;
      }
      if (paragraph.kind === 'quote') {
        return `> ${text.replace(/\n+/g, '\n> ')}`;
      }
      if (paragraph.kind === 'bullet') {
        return `- ${text}`;
      }
      if (paragraph.kind === 'numbered') {
        return `${paragraph.index}. ${text}`;
      }
      return text;
    });
    return `${heading}\n\n${paragraphLines.join('\n') || '空内容'}`;
  });

  const footnotes =
    footnoteRefs.length > 0
      ? `## 来源\n\n${footnoteRefs.map((sourceRef, index) => `[^${index + 1}]: ${sourceRef}`).join('\n')}`
      : '';

  return [`# ${title}`, ...sectionsMarkdown, footnotes].filter(Boolean).join('\n\n').trim();
};

const createChannelCanvasMarkdownBlob = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  options?: ChannelCanvasSemanticExportOptions,
) => new Blob([getChannelCanvasExportMarkdown(canvas, blocks, options)], { type: 'text/markdown;charset=utf-8' });

const createChannelCanvasImageBlob = (canvas: ChannelCanvas, blocks: ChannelCanvasBlock[]) => {
  const lines = getChannelCanvasExportLines(canvas, blocks).slice(0, 32);
  const height = Math.max(260, 90 + lines.length * 24);
  const text = lines
    .map(
      (line, index) =>
        `<text x="44" y="${62 + index * 24}" class="${index === 0 ? 'title' : 'body'}">${escapeChannelCanvasRichText(line)}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}"><style>.title{font:700 28px Arial,sans-serif;fill:#0f172a}.body{font:500 16px Arial,sans-serif;fill:#334155}</style><rect width="960" height="${height}" rx="18" fill="#ffffff"/><rect x="24" y="24" width="912" height="${height - 48}" rx="14" fill="#fbf8fc" stroke="#e3d7e8"/>${text}</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
};

const encodeChannelCanvasPdfUnicodeText = (value: string) => {
  let hex = 'FEFF';
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (typeof codePoint !== 'number') {
      continue;
    }
    if (codePoint <= 0xffff) {
      hex += codePoint.toString(16).toUpperCase().padStart(4, '0');
      continue;
    }

    const normalized = codePoint - 0x10000;
    const highSurrogate = 0xd800 + (normalized >> 10);
    const lowSurrogate = 0xdc00 + (normalized & 0x3ff);
    hex += highSurrogate.toString(16).toUpperCase().padStart(4, '0');
    hex += lowSurrogate.toString(16).toUpperCase().padStart(4, '0');
  }

  return `<${hex}>`;
};

const wrapChannelCanvasExportLine = (value: string, maxLength: number) => {
  if (!value) {
    return [''];
  }

  const lines: string[] = [];
  let currentLine = '';
  let currentLineLength = 0;

  for (const character of Array.from(value)) {
    const characterLength = /[\u3400-\u9fff]/.test(character) ? 2 : 1;
    if (currentLine && currentLineLength + characterLength > maxLength) {
      lines.push(currentLine);
      currentLine = character;
      currentLineLength = characterLength;
      continue;
    }

    currentLine += character;
    currentLineLength += characterLength;
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
};

const collectInlineRuns = (node: Node, marks: Omit<ExportTextRun, 'break' | 'text'> = {}): ExportTextRun[] => {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    return text ? [{ ...marks, text }] : [];
  }

  if (!(node instanceof Element)) {
    return [];
  }

  if (node.tagName === 'BR') {
    return [{ ...marks, break: 1, text: '' }];
  }

  const styleColor = node instanceof HTMLElement ? node.style.color?.trim() : '';
  const nextMarks: Omit<ExportTextRun, 'break' | 'text'> = {
    ...marks,
    ...(node.tagName === 'B' || node.tagName === 'STRONG' ? { bold: true } : {}),
    ...(node.tagName === 'EM' || node.tagName === 'I' ? { italic: true } : {}),
    ...(node.tagName === 'S' || node.tagName === 'STRIKE' ? { strike: true } : {}),
    ...(node.tagName === 'U' ? { underline: true } : {}),
    ...(styleColor || node.getAttribute('color') ? { color: (styleColor || node.getAttribute('color') || '').replace(/^rgb\(([^)]+)\)$/, (_m, inner) => {
      const [red, green, blue] = inner.split(',').map((part: string) => Number(part.trim()));
      return [red, green, blue]
        .map((part) => Math.max(0, Math.min(255, Number.isFinite(part) ? part : 0)).toString(16).padStart(2, '0'))
        .join('');
    }).replace('#', '') } : {}),
  };

  return Array.from(node.childNodes).flatMap((child) => collectInlineRuns(child, nextMarks));
};

const getRichTextParagraphs = (body: string): ExportParagraph[] => {
  if (typeof document === 'undefined') {
    return stripChannelCanvasHtmlToText(body)
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => ({ kind: 'paragraph' as const, runs: [{ text: line }] }));
  }

  const container = document.createElement('div');
  container.innerHTML = formatChannelCanvasRichTextBody(body);
  const paragraphs: ExportParagraph[] = [];

  const pushParagraph = (kind: ExportParagraph['kind'], runs: ExportTextRun[], index?: number) => {
    const hasVisibleText = runs.some((run) => run.text.trim().length > 0 || run.break);
    if (!hasVisibleText) {
      return;
    }

    paragraphs.push({ kind, runs, ...(typeof index === 'number' ? { index } : {}) });
  };

  Array.from(container.childNodes).forEach((node) => {
    if (node instanceof Element && (node.tagName === 'UL' || node.tagName === 'OL')) {
      Array.from(node.children).forEach((item, index) => {
        pushParagraph(node.tagName === 'UL' ? 'bullet' : 'numbered', collectInlineRuns(item), index + 1);
      });
      return;
    }

    if (node instanceof Element && node.tagName === 'H3') {
      pushParagraph('heading3', collectInlineRuns(node));
      return;
    }

    if (node instanceof Element && node.tagName === 'H4') {
      pushParagraph('heading4', collectInlineRuns(node));
      return;
    }

    if (node instanceof Element && node.tagName === 'BLOCKQUOTE') {
      pushParagraph('quote', collectInlineRuns(node));
      return;
    }

    if (node instanceof Element && (node.tagName === 'DIV' || node.tagName === 'P')) {
      pushParagraph('paragraph', collectInlineRuns(node));
      return;
    }

    pushParagraph('paragraph', collectInlineRuns(node));
  });

  return paragraphs.length > 0 ? paragraphs : [{ kind: 'paragraph', runs: [{ text: stripChannelCanvasHtmlToText(body) }] }];
};

const formatListCellValue = (value: string | number | boolean | null | undefined) => {
  if (value === null || typeof value === 'undefined') {
    return '';
  }
  if (typeof value === 'boolean') {
    return value ? '是' : '否';
  }
  return String(value);
};

const getEmbeddedListRows = (
  block: ChannelCanvasBlock,
  options?: ChannelCanvasSemanticExportOptions,
): string[][] | undefined => {
  const listId = getChannelCanvasListRefId(block.body);
  const list = options?.lists?.find((candidate) => candidate.id === listId);
  if (!list) {
    return undefined;
  }

  const columns = [
    '名称',
    '状态',
    ...list.fields.filter((field) => field.id !== 'name').map((field) => field.label),
  ];
  const rows = (options?.listItems ?? [])
    .filter((item) => item.listId === list.id)
    .sort((left, right) => left.order - right.order)
    .map((item) => [
      item.title,
      item.status,
      ...list.fields
        .filter((field) => field.id !== 'name')
        .map((field) => formatListCellValue(item.fieldValues[field.id])),
    ]);

  return [columns, ...rows];
};

const getChannelCanvasExportSections = (
  _canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  options?: ChannelCanvasSemanticExportOptions,
): ExportSection[] =>
  blocks.map((block) => {
    const title = formatChannelDocumentTitle(block.title, '无标题块');
    const sourceRefs = block.sourceRefs;
    if (isChannelCanvasMediaBlock(block)) {
      return {
        kind: 'media',
        payloadText: getChannelCanvasMediaExportText(block),
        sourceRefs,
        title,
      };
    }
    if (isChannelCanvasListBlock(block)) {
      return {
        kind: 'table',
        rows: getEmbeddedListRows(block, options) ?? [['嵌入 List'], [formatChannelDocumentTitle(block.title, '未命名 List')]],
        sourceRefs,
        title,
      };
    }
    if (isChannelCanvasTableBlock(block)) {
      return {
        kind: 'table',
        rows: parseChannelCanvasTableBody(block.body),
        sourceRefs,
        title,
      };
    }
    if (isChannelCanvasTodoBlock(block)) {
      return {
        items: parseChannelCanvasTodoItems(block.body),
        kind: 'todos',
        sourceRefs,
        title,
      };
    }

    return {
      kind: 'paragraphs',
      paragraphs: getRichTextParagraphs(block.body),
      sourceRefs,
      title,
    };
  });

const createChannelCanvasPdfBlob = (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  options?: ChannelCanvasSemanticExportOptions,
) => {
  const title = formatChannelDocumentTitle(canvas.title);
  const headerLines: Array<{ fontSize: number; indent?: number; text: string }> = [];
  const pathLabel = options?.pathSegments?.filter(Boolean).join(' / ');
  if (pathLabel) {
    headerLines.push({ fontSize: 10, text: pathLabel });
  }
  headerLines.push({ fontSize: 22, text: title });
  headerLines.push({
    fontSize: 11,
    text: `${blocks.length} 个内容块 · 创建人 ${options?.creatorLabel ?? canvas.createdBy} · 最后修改 ${
      options?.lastEditorLabel ?? canvas.updatedBy ?? canvas.createdBy
    } · 更新于 ${canvas.updatedAt.slice(0, 10)}`,
  });

  const sectionLines = getChannelCanvasExportSections(canvas, blocks, options).flatMap((section) => {
    if (section.kind === 'media') {
      return [
        { fontSize: 15, text: section.title },
        { fontSize: 11, indent: 10, text: section.payloadText },
        { fontSize: 8, text: ' ' },
      ];
    }
    if (section.kind === 'table') {
      return [
        { fontSize: 15, text: section.title },
        ...section.rows.map((row, index) => ({
          fontSize: 11,
          indent: 10,
          text: index === 0 ? row.join('  |  ') : row.map((cell) => cell || ' ').join('  |  '),
        })),
        { fontSize: 8, text: ' ' },
      ];
    }
    if (section.kind === 'todos') {
      return [
        { fontSize: 15, text: section.title },
        ...section.items.map((item) => ({
          fontSize: 11,
          indent: 10,
          text: `${item.checked ? '☑' : '☐'} ${item.text || '待补充'}`,
        })),
        { fontSize: 8, text: ' ' },
      ];
    }

    return [
      { fontSize: 15, text: section.title },
      ...section.paragraphs.flatMap((paragraph) => {
        const paragraphText = paragraph.runs
          .map((run) => `${run.break ? '\n'.repeat(run.break) : ''}${run.text}`)
          .join('');
        if (paragraph.kind === 'heading3') {
          return [{ fontSize: 14, text: paragraphText }];
        }
        if (paragraph.kind === 'heading4') {
          return [{ fontSize: 12, text: paragraphText }];
        }
        if (paragraph.kind === 'quote') {
          return [{ fontSize: 11, indent: 12, text: `> ${paragraphText}` }];
        }
        const prefix = paragraph.kind === 'bullet' ? '• ' : paragraph.kind === 'numbered' ? `${paragraph.index}. ` : '';
        return [{ fontSize: 11, indent: paragraph.kind === 'paragraph' ? 0 : 10, text: `${prefix}${paragraphText}` }];
      }),
      { fontSize: 8, text: ' ' },
    ];
  });

  const layoutLines = [...headerLines, { fontSize: 8, text: ' ' }, ...sectionLines];
  const pages: string[] = [];
  let currentPage = '';
  let currentY = 800;

  const pushStream = (fontSize: number, text: string, indent = 0) => {
    const maxLength = Math.max(10, Math.floor((34 * 11) / Math.max(fontSize, 10)));
    const wrappedLines = text
      .split('\n')
      .flatMap((line) => wrapChannelCanvasExportLine(line, maxLength));

    for (const line of wrappedLines) {
      if (currentY < 52) {
        pages.push(currentPage);
        currentPage = '';
        currentY = 800;
      }

      if (!line.trim()) {
        currentY -= fontSize + 6;
        continue;
      }

      currentPage += `BT /F1 ${fontSize} Tf 1 0 0 1 ${48 + indent} ${currentY} Tm ${encodeChannelCanvasPdfUnicodeText(
        line,
      )} Tj ET\n`;
      currentY -= fontSize + 7;
    }
  };

  layoutLines.forEach((line) => pushStream(line.fontSize, line.text, line.indent));
  if (currentPage) {
    pages.push(currentPage);
  }

  const pageCount = Math.max(1, pages.length);
  const firstPageObjectIndex = 3;
  const fontObjectIndex = firstPageObjectIndex + pageCount * 2;
  const cidFontObjectIndex = fontObjectIndex + 1;
  const pageObjectIndexes = Array.from({ length: pageCount }, (_, index) => firstPageObjectIndex + index * 2);
  const contentObjectIndexes = pageObjectIndexes.map((pageObjectIndex) => pageObjectIndex + 1);
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    `2 0 obj << /Type /Pages /Kids [${pageObjectIndexes.map((index) => `${index} 0 R`).join(' ')}] /Count ${pageCount} >> endobj`,
    ...pages.flatMap((stream, index) => [
      `${pageObjectIndexes[index]} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjectIndex} 0 R >> >> /Contents ${contentObjectIndexes[index]} 0 R >> endobj`,
      `${contentObjectIndexes[index]} 0 obj << /Length ${stream.length} >> stream\n${stream}endstream endobj`,
    ]),
    `${fontObjectIndex} 0 obj << /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [${cidFontObjectIndex} 0 R] >> endobj`,
    `${cidFontObjectIndex} 0 obj << /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /DW 1000 >> endobj`,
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

const dataUrlToBytes = (dataUrl: string) => {
  const base64Payload = dataUrl.split(',')[1];
  if (!base64Payload || typeof atob !== 'function') {
    return undefined;
  }

  const decoded = atob(base64Payload);
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
};

const mapMediaMimeTypeToDocxImageType = (mimeType: string): 'bmp' | 'gif' | 'jpg' | 'png' | undefined => {
  if (mimeType.includes('svg')) {
    return undefined;
  }
  if (mimeType.includes('gif')) {
    return 'gif';
  }
  if (mimeType.includes('bmp')) {
    return 'bmp';
  }
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
    return 'jpg';
  }
  return 'png';
};

const createChannelCanvasDocxBlob = async (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  options?: ChannelCanvasSemanticExportOptions,
) => {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    ImageRun,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    UnderlineType,
    WidthType,
    convertMillimetersToTwip,
  } = await import('docx');

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  const title = formatChannelDocumentTitle(canvas.title);
  const pathLabel = options?.pathSegments?.filter(Boolean).join(' / ');

  if (pathLabel) {
    children.push(
      new Paragraph({
        children: [new TextRun({ color: '64748B', size: 18, text: pathLabel })],
        spacing: { after: 120 },
      }),
    );
  }

  children.push(
    new Paragraph({
      children: [new TextRun({ bold: true, size: 36, text: title })],
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
  );
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          color: '475569',
          size: 20,
          text: `${blocks.length} 个内容块 · 创建人 ${options?.creatorLabel ?? canvas.createdBy} · 最后修改 ${
            options?.lastEditorLabel ?? canvas.updatedBy ?? canvas.createdBy
          } · 更新于 ${canvas.updatedAt.slice(0, 10)}`,
        }),
      ],
      spacing: { after: 240 },
    }),
  );

  const createTextRuns = (runs: ExportTextRun[]) =>
    runs.flatMap((run) => {
      if (run.break) {
        return [new TextRun({ break: run.break, text: '' })];
      }
      return [
        new TextRun({
          ...(run.bold ? { bold: true } : {}),
          ...(run.color ? { color: run.color } : {}),
          ...(run.italic ? { italics: true } : {}),
          ...(run.strike ? { strike: true } : {}),
          ...(run.underline ? { underline: { type: UnderlineType.SINGLE } } : {}),
          text: run.text,
        }),
      ];
    });

  for (const section of getChannelCanvasExportSections(canvas, blocks, options)) {
    children.push(
      new Paragraph({
        children: [new TextRun({ bold: true, size: 26, text: section.title })],
        heading: HeadingLevel.HEADING_2,
        spacing: { after: 120, before: 180 },
      }),
    );

    if (section.kind === 'paragraphs') {
      section.paragraphs.forEach((paragraph) => {
        if (paragraph.kind === 'heading3' || paragraph.kind === 'heading4') {
          children.push(
            new Paragraph({
              children: createTextRuns(
                paragraph.runs.map((run) => ({ ...run, bold: true })),
              ),
              heading: paragraph.kind === 'heading3' ? HeadingLevel.HEADING_3 : HeadingLevel.HEADING_4,
              spacing: { after: 100, before: 140 },
            }),
          );
          return;
        }
        if (paragraph.kind === 'quote') {
          children.push(
            new Paragraph({
              alignment: AlignmentType.LEFT,
              children: createTextRuns(paragraph.runs.map((run) => ({ ...run, italic: true }))),
              indent: { left: 360 },
              spacing: { after: 100 },
            }),
          );
          return;
        }
        const runs =
          paragraph.kind === 'numbered'
            ? [{ bold: true, text: `${paragraph.index}. ` }, ...paragraph.runs]
            : paragraph.runs;
        children.push(
          new Paragraph({
            ...(paragraph.kind === 'bullet' ? { bullet: { level: 0 } } : {}),
            alignment: AlignmentType.LEFT,
            children: createTextRuns(runs),
            spacing: { after: 100 },
          }),
        );
      });
      continue;
    }

    if (section.kind === 'todos') {
      section.items.forEach((item) => {
        children.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            bullet: { level: 0 },
            children: [new TextRun({ text: `${item.checked ? '☑' : '☐'} ${item.text || '待补充'}` })],
            spacing: { after: 100 },
          }),
        );
      });
      continue;
    }

    if (section.kind === 'table') {
      children.push(
        new Table({
          rows: section.rows.map(
            (row, rowIndex) =>
              new TableRow({
                children: row.map(
                  (cell) =>
                    new TableCell({
                      borders: {
                        bottom: { color: 'D8CCE2', style: BorderStyle.SINGLE, size: 1 },
                        left: { color: 'D8CCE2', style: BorderStyle.SINGLE, size: 1 },
                        right: { color: 'D8CCE2', style: BorderStyle.SINGLE, size: 1 },
                        top: { color: 'D8CCE2', style: BorderStyle.SINGLE, size: 1 },
                      },
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              ...(rowIndex === 0 ? { bold: true } : {}),
                              text: cell || ' ',
                            }),
                          ],
                        }),
                      ],
                    }),
                ),
              }),
          ),
          width: { size: 100, type: WidthType.PERCENTAGE },
        }),
      );
      continue;
    }

    const mediaBlock = blocks.find((block) => formatChannelDocumentTitle(block.title, '无标题块') === section.title);
    const payload = mediaBlock ? parseChannelCanvasMediaPayload(mediaBlock.body) : undefined;
    const imageBytes = payload?.dataUrl ? dataUrlToBytes(payload.dataUrl) : undefined;
    const imageType = payload ? mapMediaMimeTypeToDocxImageType(payload.mimeType) : undefined;
    if (payload && imageBytes && imageType && payload.mimeType.startsWith('image/')) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: imageBytes,
              transformation: {
                height: Math.min(payload.displayHeight ?? 320, 420),
                width: Math.min(payload.displayWidth ?? 640, 520),
              },
              type: imageType,
            }),
          ],
          spacing: { after: 120 },
        }),
      );
    }
    children.push(
      new Paragraph({
        children: [new TextRun({ color: '475569', text: section.payloadText })],
        spacing: { after: 120 },
      }),
    );
  }

  const documentFile = new Document({
    creator: 'SignalHub',
    description: `${title} 文档导出`,
    sections: [
      {
        properties: {
          page: {
            margin: {
              bottom: convertMillimetersToTwip(channelCanvasPdfMarginMm),
              left: convertMillimetersToTwip(channelCanvasPdfMarginMm),
              right: convertMillimetersToTwip(channelCanvasPdfMarginMm),
              top: convertMillimetersToTwip(channelCanvasPdfMarginMm),
            },
          },
        },
        children,
      },
    ],
    title,
  });

  return Packer.toBlob(documentFile);
};

/** 长图导出的截图根节点：文档正文（普通与最大化路径共用同一 class）。 */
export const channelCanvasDocumentImageExportSelector = '.slack-canvas-document';

/**
 * 用 html2canvas 把渲染中的文档节点整体截为长图（PNG）。
 * 拿不到 blob 时返回 undefined，调用方回退到 SVG 文本快照。
 */
export const captureChannelCanvasDocumentImageBlob = async (documentNode: HTMLElement) => {
  const { default: html2canvas } = await import('html2canvas');
  const renderedCanvas = await html2canvas(documentNode, {
    backgroundColor: '#ffffff',
    logging: false,
    useCORS: true,
  });

  if (typeof renderedCanvas.toBlob === 'function') {
    return await new Promise<Blob | undefined>((resolve) => {
      renderedCanvas.toBlob((blob) => resolve(blob ?? undefined), 'image/png');
    });
  }

  const bytes = dataUrlToBytes(renderedCanvas.toDataURL('image/png'));
  return bytes ? new Blob([bytes], { type: 'image/png' }) : undefined;
};

/**
 * 长图导出：优先截取当前渲染的文档节点（html2canvas），
 * 无 DOM 节点或截图失败（如 jsdom）时回退到 SVG 文本快照，保证导出永不空手。
 */
const createChannelCanvasImageExport = async (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
): Promise<{ blob: Blob; extension: 'png' | 'svg' }> => {
  if (typeof document !== 'undefined') {
    const documentNode = document.querySelector<HTMLElement>(channelCanvasDocumentImageExportSelector);
    if (documentNode) {
      try {
        const capturedBlob = await captureChannelCanvasDocumentImageBlob(documentNode);
        if (capturedBlob) {
          return { blob: capturedBlob, extension: 'png' };
        }
      } catch {
        // html2canvas 在受限环境（如 jsdom）会失败，回退 SVG 快照。
      }
    }
  }

  return { blob: createChannelCanvasImageBlob(canvas, blocks), extension: 'svg' };
};

export const createChannelCanvasExportBlob = async (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
  options?: ChannelCanvasSemanticExportOptions,
) => {
  if (format === 'docx') {
    return createChannelCanvasDocxBlob(canvas, blocks, options);
  }
  if (format === 'markdown') {
    return createChannelCanvasMarkdownBlob(canvas, blocks, options);
  }
  if (format === 'pdf') {
    return createChannelCanvasPdfBlob(canvas, blocks, options);
  }

  return (await createChannelCanvasImageExport(canvas, blocks)).blob;
};

export const downloadChannelCanvasDocument = async (
  canvas: ChannelCanvas,
  blocks: ChannelCanvasBlock[],
  format: ChannelCanvasExportFormat,
  options?: ChannelCanvasSemanticExportOptions,
) => {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }

  const title = formatChannelDocumentTitle(canvas.title);
  let blob: Blob;
  let extension: string;
  if (format === 'image') {
    const imageExport = await createChannelCanvasImageExport(canvas, blocks);
    blob = imageExport.blob;
    extension = imageExport.extension;
  } else {
    blob = await createChannelCanvasExportBlob(canvas, blocks, format, options);
    extension = format === 'markdown' ? 'md' : format;
  }
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${sanitizeChannelCanvasExportFileName(title)}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL?.(objectUrl);
};

export const channelCanvasDocxExportMimeType = channelCanvasDocxMimeType;

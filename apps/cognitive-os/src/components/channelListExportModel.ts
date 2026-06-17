import type { ChannelList, ChannelListItem } from '../domain/types';

export type ChannelListExportFormat = 'xls' | 'xlsx';

const textEncoder = new TextEncoder();
const toArrayBuffer = (bytes: Uint8Array) => {
  const copied = new Uint8Array(bytes.byteLength);
  copied.set(bytes);
  return copied.buffer;
};

export const sanitizeChannelListExportFileName = (value: string) => {
  const normalizedValue = value.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-');
  return normalizedValue || '未命名表格';
};

const escapeXml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const formatCellValue = (value: string | number | boolean | null | undefined) => {
  if (value === null || typeof value === 'undefined') {
    return '';
  }
  if (typeof value === 'boolean') {
    return value ? '是' : '否';
  }
  return String(value);
};

const getChannelListExportColumns = (list: ChannelList) => [
  { id: 'title', label: '名称' },
  { id: 'status', label: '状态' },
  ...list.fields.filter((field) => field.id !== 'name').map((field) => ({ id: field.id, label: field.label })),
];

const getChannelListExportRows = (list: ChannelList, items: ChannelListItem[]) => {
  const columns = getChannelListExportColumns(list);
  return items
    .filter((item) => item.listId === list.id)
    .sort((left, right) => left.order - right.order)
    .map((item) =>
      columns.map((column) => {
        if (column.id === 'title') {
          return formatCellValue(item.title);
        }
        if (column.id === 'status') {
          return formatCellValue(item.status);
        }

        return formatCellValue(item.fieldValues[column.id]);
      }),
    );
};

const createChannelListXlsBlob = (list: ChannelList, items: ChannelListItem[]) => {
  const columns = getChannelListExportColumns(list);
  const rows = getChannelListExportRows(list, items);
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><table><caption>${escapeXml(
    list.title,
  )}</caption><thead><tr>${columns
    .map((column) => `<th>${escapeXml(column.label)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></body></html>`;

  return new Blob([html], { type: 'application/vnd.ms-excel' });
};

const crc32Table = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let current = index;
    for (let bit = 0; bit < 8; bit += 1) {
      current = (current & 1) === 1 ? 0xedb88320 ^ (current >>> 1) : current >>> 1;
    }
    table[index] = current >>> 0;
  }
  return table;
})();

const getCrc32 = (bytes: Uint8Array) => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = crc32Table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const createZipStored = (entries: Array<{ name: string; content: string }>) => {
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const fileNameBytes = textEncoder.encode(entry.name);
    const contentBytes = textEncoder.encode(entry.content);
    const crc = getCrc32(contentBytes);

    const localHeader = new Uint8Array(30 + fileNameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, contentBytes.length, true);
    localView.setUint32(22, contentBytes.length, true);
    localView.setUint16(26, fileNameBytes.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(fileNameBytes, 30);

    const centralHeader = new Uint8Array(46 + fileNameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, contentBytes.length, true);
    centralView.setUint32(24, contentBytes.length, true);
    centralView.setUint16(28, fileNameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(fileNameBytes, 46);

    localChunks.push(localHeader, contentBytes);
    centralChunks.push(centralHeader);
    offset += localHeader.length + contentBytes.length;
  }

  const centralDirectorySize = centralChunks.reduce((total, chunk) => total + chunk.length, 0);
  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralDirectorySize, true);
  endView.setUint32(16, offset, true);
  endView.setUint16(20, 0, true);

  return new Blob(
    [...localChunks, ...centralChunks, endRecord].map((chunk) => toArrayBuffer(chunk)),
    {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  );
};

const createChannelListXlsxBlob = (list: ChannelList, items: ChannelListItem[]) => {
  const columns = getChannelListExportColumns(list);
  const rows = getChannelListExportRows(list, items);
  const sheetName = (list.title.trim() || 'List').slice(0, 28);
  const cellName = (columnIndex: number, rowIndex: number) => {
    let index = columnIndex;
    let columnName = '';
    while (index >= 0) {
      columnName = String.fromCharCode(65 + (index % 26)) + columnName;
      index = Math.floor(index / 26) - 1;
    }
    return `${columnName}${rowIndex + 1}`;
  };
  const headerCells = columns
    .map(
      (column, index) =>
        `<c r="${cellName(index, 0)}" t="inlineStr"><is><t>${escapeXml(column.label)}</t></is></c>`,
    )
    .join('');
  const bodyRows = rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 2}">${row
          .map(
            (cell, columnIndex) =>
              `<c r="${cellName(columnIndex, rowIndex + 1)}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`,
          )
          .join('')}</row>`,
    )
    .join('');

  const entries = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
        '</workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/styles.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="1"><font><sz val="11"/><name val="Arial"/></font></fonts>' +
        '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
        '<borders count="1"><border/></borders>' +
        '<cellStyleXfs count="1"><xf/></cellStyleXfs>' +
        '<cellXfs count="1"><xf/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        '</styleSheet>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetData><row r="1">${headerCells}</row>${bodyRows}</sheetData>` +
        '</worksheet>',
    },
  ];

  return createZipStored(entries);
};

export const createChannelListExportBlob = (
  list: ChannelList,
  items: ChannelListItem[],
  format: ChannelListExportFormat,
) => (format === 'xlsx' ? createChannelListXlsxBlob(list, items) : createChannelListXlsBlob(list, items));

export const downloadChannelListExport = (
  list: ChannelList,
  items: ChannelListItem[],
  format: ChannelListExportFormat,
) => {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }

  const blob = createChannelListExportBlob(list, items, format);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${sanitizeChannelListExportFileName(list.title)}.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL?.(objectUrl);
};

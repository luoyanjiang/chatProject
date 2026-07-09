export const channelCanvasTextColorOptions = [
  { color: '#0f172a', label: '黑色' },
  { color: '#0f766e', label: '绿色' },
  { color: '#2563eb', label: '蓝色' },
  { color: '#b45309', label: '橙色' },
  { color: '#be123c', label: '红色' },
  { color: '#7c3aed', label: '紫色' },
];

export const escapeChannelCanvasRichText = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const legacyProjectBrdTemplateGuidance =
  'AI 可根据频道讨论、已有 Canvas 文档、List、数据分析、用户调研、市场调研和竞对调研辅助补齐。本模板块为项目立项固定块，不建议删除。';

export const stripLegacyProjectBrdTemplateGuidance = (value: string) =>
  value
    .replaceAll(`\n\n${legacyProjectBrdTemplateGuidance}`, '')
    .replaceAll(`\n${legacyProjectBrdTemplateGuidance}`, '')
    .replaceAll(legacyProjectBrdTemplateGuidance, '')
    .trimEnd();

export const sanitizeChannelCanvasRichTextHtml = (html: string) => {
  if (typeof document === 'undefined') {
    return escapeChannelCanvasRichText(html);
  }

  const allowedTags = new Set([
    'B',
    'BLOCKQUOTE',
    'BR',
    'DIV',
    'EM',
    'FONT',
    'H3',
    'H4',
    'I',
    'LI',
    'MARK',
    'OL',
    'P',
    'S',
    'SPAN',
    'STRIKE',
    'STRONG',
    'U',
    'UL',
  ]);
  const container = document.createElement('div');
  container.innerHTML = html;
  container.querySelectorAll('script, style').forEach((node) => node.remove());
  Array.from(container.querySelectorAll('*')).forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      const textNode = document.createTextNode(element.textContent ?? '');
      element.replaceWith(textNode);
      return;
    }

    Array.from(element.attributes).forEach((attribute) => {
      const attributeName = attribute.name.toLowerCase();
      const isAllowedStyle =
        attributeName === 'style' &&
        element instanceof HTMLElement &&
        /(^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6}|rgb\([^)]+\))\s*;?\s*$/.test(element.getAttribute('style') ?? '');
      const isAllowedColor = attributeName === 'color' && element.tagName === 'FONT';
      const isAllowedCommentId = attributeName === 'data-comment-id' && element.tagName === 'MARK';
      const isAllowedClass =
        attributeName === 'class' &&
        element.tagName === 'MARK' &&
        (element.getAttribute('class') ?? '')
          .split(/\s+/)
          .every((className) => className === 'slack-canvas-annotation-mark');

      if (!isAllowedStyle && !isAllowedColor && !isAllowedCommentId && !isAllowedClass) {
        element.removeAttribute(attribute.name);
      }
    });
  });

  return container.innerHTML;
};

const normalizeLegacyChannelCanvasTextLine = (line: string) => line.replace(/^-\s*\[[ xX]\]\s*/, '');

export const formatChannelCanvasRichTextBody = (body: string) => {
  const bodyWithoutLegacyGuidance = stripLegacyProjectBrdTemplateGuidance(body);
  const normalizedBody = bodyWithoutLegacyGuidance.trim();
  if (!normalizedBody) {
    return '';
  }

  if (/<\/?[a-z][\s\S]*>/i.test(normalizedBody)) {
    return sanitizeChannelCanvasRichTextHtml(normalizedBody);
  }

  const lines = bodyWithoutLegacyGuidance.split('\n');
  const bulletLines = lines.filter((line) => /^-\s+(?!\[[ xX]\])/.test(line.trim()));
  if (bulletLines.length === lines.length && bulletLines.length > 0) {
    return `<ul>${lines
      .map((line) => `<li>${escapeChannelCanvasRichText(line.trim().replace(/^-\s+/, ''))}</li>`)
      .join('')}</ul>`;
  }

  return sanitizeChannelCanvasRichTextHtml(
    lines
      .map((line) => escapeChannelCanvasRichText(normalizeLegacyChannelCanvasTextLine(line)))
      .join('<br>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/_([^_]+)_/g, '<em>$1</em>'),
  );
};

export const stripChannelCanvasHtmlToText = (value: string) => {
  if (!value.trim()) {
    return '';
  }

  if (typeof document === 'undefined') {
    return value.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  }

  const container = document.createElement('div');
  container.innerHTML = formatChannelCanvasRichTextBody(value);
  return container.textContent ?? '';
};

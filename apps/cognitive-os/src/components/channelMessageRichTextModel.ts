export const escapeChannelMessageRichText = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const legacyInlinePattern = /(\*\*[^*]+\*\*|_[^_\n]+_|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)\s]+\)|<u>[\s\S]+?<\/u>)/i;

const isSafeMessageHref = (value: string) => /^(https?:\/\/|mailto:)/i.test(value.trim());

const convertLegacyInlineRichText = (value: string) =>
  escapeChannelMessageRichText(value)
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)/gi, '<a href="$2">$1</a>')
    .replace(/&lt;u&gt;([\s\S]+?)&lt;\/u&gt;/gi, '<u>$1</u>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/_([^_\n]+)_/g, '<em>$1</em>');

const formatLegacyPlainText = (body: string) => {
  const lines = body.split(/\r?\n/);
  const htmlParts: string[] = [];
  let activeList: 'ol' | 'ul' | undefined;

  const closeList = () => {
    if (!activeList) {
      return;
    }

    htmlParts.push(`</${activeList}>`);
    activeList = undefined;
  };

  const openList = (listType: 'ol' | 'ul') => {
    if (activeList === listType) {
      return;
    }

    closeList();
    if (htmlParts.length > 0) {
      htmlParts.push('<br>');
    }
    activeList = listType;
    htmlParts.push(`<${listType}>`);
  };

  lines.forEach((line, index) => {
    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    const unorderedMatch = line.match(/^\s*-\s+(.+)$/);
    const quoteMatch = line.match(/^\s*>\s+(.+)$/);

    if (orderedMatch) {
      openList('ol');
      htmlParts.push(`<li>${convertLegacyInlineRichText(orderedMatch[1])}</li>`);
      return;
    }

    if (unorderedMatch) {
      openList('ul');
      htmlParts.push(`<li>${convertLegacyInlineRichText(unorderedMatch[1])}</li>`);
      return;
    }

    closeList();
    if (index > 0 && htmlParts[htmlParts.length - 1] !== '<br>') {
      htmlParts.push('<br>');
    }

    if (quoteMatch) {
      htmlParts.push(`<blockquote>${convertLegacyInlineRichText(quoteMatch[1])}</blockquote>`);
      return;
    }

    htmlParts.push(convertLegacyInlineRichText(line));
  });
  closeList();

  return htmlParts.join('');
};

const convertLegacyInlineTextNodes = (html: string) => {
  if (typeof document === 'undefined') {
    return html;
  }

  const container = document.createElement('div');
  container.innerHTML = html;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parentTagName = node.parentElement?.tagName;
    if (node instanceof Text && parentTagName !== 'A' && parentTagName !== 'CODE' && parentTagName !== 'PRE') {
      textNodes.push(node);
    }
  }

  textNodes.forEach((node) => {
    const value = node.textContent ?? '';
    if (!legacyInlinePattern.test(value)) {
      return;
    }

    const template = document.createElement('template');
    template.innerHTML = convertLegacyInlineRichText(value);
    node.replaceWith(template.content);
  });

  return container.innerHTML;
};

export const sanitizeChannelMessageRichTextHtml = (html: string) => {
  if (typeof document === 'undefined') {
    return escapeChannelMessageRichText(html);
  }

  const allowedTags = new Set([
    'A',
    'B',
    'BLOCKQUOTE',
    'BR',
    'CODE',
    'DIV',
    'EM',
    'I',
    'LI',
    'OL',
    'P',
    'SPAN',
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

    if (element.tagName === 'A') {
      const href = element.getAttribute('href') ?? '';
      if (!isSafeMessageHref(href)) {
        const textNode = document.createTextNode(element.textContent ?? '');
        element.replaceWith(textNode);
        return;
      }
    }

    Array.from(element.attributes).forEach((attribute) => {
      const attributeName = attribute.name.toLowerCase();
      const isAllowedHref = element.tagName === 'A' && attributeName === 'href';

      if (!isAllowedHref) {
        element.removeAttribute(attribute.name);
      }
    });

    if (element.tagName === 'A') {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noreferrer');
    }
  });

  return container.innerHTML;
};

export const formatChannelMessageRichTextBody = (body: string) => {
  const normalizedBody = body.trim();
  if (!normalizedBody) {
    return '';
  }

  if (/<\/?[a-z][\s\S]*>/i.test(normalizedBody)) {
    return sanitizeChannelMessageRichTextHtml(convertLegacyInlineTextNodes(normalizedBody));
  }

  return sanitizeChannelMessageRichTextHtml(formatLegacyPlainText(body));
};

export const stripChannelMessageHtmlToText = (value: string) => {
  if (!value.trim()) {
    return '';
  }

  if (typeof document === 'undefined') {
    return value.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  }

  const container = document.createElement('div');
  container.innerHTML = formatChannelMessageRichTextBody(value);
  return container.textContent ?? '';
};

export const isChannelMessageRichTextBody = (value: string) =>
  /<\/?(a|b|blockquote|br|code|div|em|i|li|ol|p|span|strong|u|ul)(\s|>|\/)/i.test(value) ||
  legacyInlinePattern.test(value) ||
  /^\s*(?:[-*]|\d+\.|>)\s+/m.test(value);

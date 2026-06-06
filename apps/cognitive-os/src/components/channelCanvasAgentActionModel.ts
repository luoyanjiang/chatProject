import type { ChannelCanvas, ChannelCanvasBlock, ManagedAgentDefinition } from '../domain/types';
import {
  channelCanvasRoleAgentProfiles,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  escapeChannelCanvasRichText,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';

export type ChannelCanvasAgentActionContext = {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
};

const getChannelCanvasAgentContextSummary = (blocks: ChannelCanvasBlock[]) =>
  blocks
    .slice(0, 4)
    .map((block) => `${formatChannelDocumentTitle(block.title, '无标题块')}：${stripChannelCanvasHtmlToText(block.body).slice(0, 48)}`)
    .filter((line) => !line.endsWith('：'))
    .join('；');

export const createChannelCanvasRoleAgentActionBody = (
  roleKey: ChannelCanvasRoleAgentKey,
  userPrompt: string,
  { blocks, canvas }: ChannelCanvasAgentActionContext,
) => {
  const profile = channelCanvasRoleAgentProfiles[roleKey];
  const canvasTitle = formatChannelDocumentTitle(canvas.title);
  const contextSummary = getChannelCanvasAgentContextSummary(blocks);

  return sanitizeChannelCanvasRichTextHtml(
    [
      `<p>从${profile.label.replace(' Agent', '')}视角，我会围绕《${escapeChannelCanvasRichText(canvasTitle)}》${profile.focus}。</p>`,
      `<p><strong>你的指令：</strong>${escapeChannelCanvasRichText(userPrompt.trim() || profile.prompt)}</p>`,
      '<ul>',
      `<li>待补充：${profile.focus}。</li>`,
      `<li>建议动作：${profile.prompt}</li>`,
      `<li>当前上下文：${escapeChannelCanvasRichText(contextSummary || '暂无可引用内容，请先补充核心段落。')}</li>`,
      '</ul>',
    ].join(''),
  );
};

export const createChannelCanvasManagedAgentActionBody = (
  agent: ManagedAgentDefinition,
  userPrompt: string,
  { blocks, canvas }: ChannelCanvasAgentActionContext,
) => {
  const canvasTitle = formatChannelDocumentTitle(canvas.title);
  const contextSummary = getChannelCanvasAgentContextSummary(blocks);

  return sanitizeChannelCanvasRichTextHtml(
    [
      `<p>从${escapeChannelCanvasRichText(agent.name)}视角，我会围绕《${escapeChannelCanvasRichText(canvasTitle)}》${escapeChannelCanvasRichText(agent.responsibility)}。</p>`,
      `<p><strong>你的指令：</strong>${escapeChannelCanvasRichText(userPrompt.trim())}</p>`,
      '<ul>',
      `<li>职责范围：${escapeChannelCanvasRichText(agent.responsibility)}</li>`,
      `<li>可用范围：${escapeChannelCanvasRichText(agent.scope)}</li>`,
      `<li>当前上下文：${escapeChannelCanvasRichText(contextSummary || '暂无可引用内容，请先补充核心段落。')}</li>`,
      '</ul>',
    ].join(''),
  );
};

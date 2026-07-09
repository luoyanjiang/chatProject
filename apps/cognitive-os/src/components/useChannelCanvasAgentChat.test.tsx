/**
 * @vitest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type {
  CognitiveOsBackendDocumentAgentDraftResponse,
  CognitiveOsOntoCoreResolveResult,
} from '../domain/backendApi';
import type { DocumentAgentBusinessContext } from '../domain/documentAgentBusinessContext';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { useChannelCanvasAgentChat } from './useChannelCanvasAgentChat';

const canvas: ChannelCanvas = {
  channelId: 'channel-sales',
  createdAt: '2026-07-01T08:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'canvas-channel-sales-idea_validation',
  purpose: 'idea_validation',
  sourceRefs: [],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-07-01T08:00:00.000Z',
};

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '<p>验证假设正文</p>',
  canvasId: canvas.id,
  channelId: canvas.channelId,
  createdAt: '2026-07-01T08:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-first',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: ['message:msg-1'],
  title: '验证假设',
  updatedAt: '2026-07-01T08:00:00.000Z',
  ...patch,
});

const renderAgentChatHook = (options?: {
  blocks?: ChannelCanvasBlock[];
  businessContext?: DocumentAgentBusinessContext;
  documentAgentApi?: { generateDocumentAgentDraft: (request: unknown) => Promise<CognitiveOsBackendDocumentAgentDraftResponse> };
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
}) => {
  const onCreateBlock = vi.fn().mockReturnValue('block-created');
  const onRecordAgentDraftApplied = vi.fn();
  const onUpdateBlock = vi.fn();
  const selectSingleBlock = vi.fn();
  const { result } = renderHook(() =>
    useChannelCanvasAgentChat({
      activeCanvas: canvas,
      activeCanvasBlocks: options?.blocks ?? [createBlock({})],
      activeCanvasTitle: canvas.title,
      businessContext: options?.businessContext,
      documentAgentApi: options?.documentAgentApi as never,
      onCreateBlock,
      onRecordAgentDraftApplied,
      onResolveOntoCoreRefs: options?.onResolveOntoCoreRefs,
      onUpdateBlock,
      selectSingleBlock,
    }),
  );

  return { onCreateBlock, onRecordAgentDraftApplied, onUpdateBlock, result, selectSingleBlock };
};

const createOntoCoreResolvedEntity = () => ({
  rid: 'store-workbench',
  objectTypeRid: 'ObjectType.Workbench',
  ontologyRid: 'Ontology.SignalHub',
  primaryKey: 'store-workbench',
  displayName: '门店销售工作台',
  summary: '统一客户意向、库存匹配和跟进动作。',
  keyProps: [{ label: '负责人', value: '门店运营' }],
  url: 'https://ontocore.example/store-workbench',
  asOf: '2026-07-01T00:00:00.000Z',
  markings: [],
});

const generateBackendDraft = (harness: ReturnType<typeof renderAgentChatHook>, prompt = '补充预算委员会复述材料') =>
  (async () => {
    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt(prompt);
    });
    await act(async () => {
      await harness.result.current.handleGenerateAgentDocumentContent();
    });
  })();

const generateLocalDraft = async (harness: ReturnType<typeof renderAgentChatHook>, prompt = '帮我补充预算委员会复述材料') => {
  act(() => {
    harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
  });
  act(() => {
    harness.result.current.handleChangeAgentChatPrompt(prompt);
  });
  await act(async () => {
    await harness.result.current.handleGenerateAgentDocumentContent();
  });
};

describe('useChannelCanvasAgentChat preview flow', () => {
  it('produces a pending preview instead of writing blocks when generating', async () => {
    const harness = renderAgentChatHook();

    await generateLocalDraft(harness);

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.onUpdateBlock).not.toHaveBeenCalled();
    expect(harness.onRecordAgentDraftApplied).not.toHaveBeenCalled();

    const preview = harness.result.current.agentDraftPreview;
    expect(preview?.status).toBe('ready');
    expect(preview?.canvasId).toBe(canvas.id);
    expect(preview?.draftBody).toContain('从产品经理视角');
    expect(preview?.prompt).toBe('帮我补充预算委员会复述材料');
    expect(preview?.sourceRefs).toContain('agent:document-agent-product_manager');
    expect(preview?.targetBlockId).toBeUndefined();

    const agentChat = harness.result.current.agentChat;
    expect(agentChat?.message).toContain('草案');
    expect(agentChat?.message).not.toContain('已写入文档');
    expect(agentChat?.messages.some((message) => message.text.includes('已写入文档'))).toBe(false);
    expect(agentChat?.messages.some((message) => message.text.includes('已生成草案'))).toBe(true);
    expect(agentChat?.latestOutput?.confirmationState).toBe('pending_human_confirmation');
  });

  it('writes the draft as a new block with agent source refs on insert confirmation', async () => {
    const harness = renderAgentChatHook();
    await generateLocalDraft(harness);
    const preview = harness.result.current.agentDraftPreview;

    act(() => {
      harness.result.current.handleApplyAgentDraftPreview('insert_below');
    });

    expect(harness.onCreateBlock).toHaveBeenCalledWith(canvas.id, 'note');
    expect(harness.onUpdateBlock).toHaveBeenCalledTimes(1);
    const [blockId, patch] = harness.onUpdateBlock.mock.calls[0] as [string, Record<string, unknown>];
    expect(blockId).toBe('block-created');
    expect(patch.title).toBe('产品经理 Agent 产出');
    expect(String(patch.body)).toContain('从产品经理视角');
    expect(patch.sourceRefs).toEqual(
      expect.arrayContaining(['agent:document-agent-product_manager', `agent-draft:${preview?.id}`]),
    );
    expect(harness.selectSingleBlock).toHaveBeenCalledWith('block-created');

    expect(harness.onRecordAgentDraftApplied).toHaveBeenCalledWith(
      expect.objectContaining({
        agentLabel: '产品经理 Agent',
        blockId: 'block-created',
        canvasId: canvas.id,
        draftId: preview?.id,
        mode: 'insert_below',
        sourceRefs: expect.arrayContaining([`agent-draft:${preview?.id}`]),
      }),
    );

    expect(harness.result.current.agentDraftPreview?.status).toBe('applied');
    expect(harness.result.current.agentDraftPreview?.appliedBlockId).toBe('block-created');
    const agentChat = harness.result.current.agentChat;
    expect(agentChat?.message).toContain('已写入文档');
    expect(agentChat?.latestOutput?.confirmationState).toBe('confirmed');
    expect(agentChat?.latestOutput?.sourceRefs).toContain('canvas-block:block-created');
  });

  it('replaces the target block body and merges source refs in replace mode', async () => {
    const targetBlock = createBlock({});
    const harness = renderAgentChatHook({ blocks: [targetBlock] });

    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt('把这段改写得更聚焦');
    });
    await act(async () => {
      await harness.result.current.handleGenerateAgentDocumentContent({ targetBlockId: targetBlock.id });
    });

    expect(harness.result.current.agentDraftPreview?.targetBlockId).toBe(targetBlock.id);

    act(() => {
      harness.result.current.handleApplyAgentDraftPreview('replace');
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    const [blockId, patch] = harness.onUpdateBlock.mock.calls[0] as [string, Record<string, unknown>];
    expect(blockId).toBe(targetBlock.id);
    expect(String(patch.body)).toContain('从产品经理视角');
    expect(patch.sourceRefs).toEqual(expect.arrayContaining(['message:msg-1', 'agent:document-agent-product_manager']));
    expect(harness.onRecordAgentDraftApplied).toHaveBeenCalledWith(expect.objectContaining({ mode: 'replace' }));
    expect(harness.result.current.agentDraftPreview?.appliedMode).toBe('replace');
  });

  it('discards the draft without any document writes', async () => {
    const harness = renderAgentChatHook();
    await generateLocalDraft(harness);

    act(() => {
      harness.result.current.handleDiscardAgentDraftPreview();
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.onUpdateBlock).not.toHaveBeenCalled();
    expect(harness.onRecordAgentDraftApplied).not.toHaveBeenCalled();
    expect(harness.result.current.agentDraftPreview?.status).toBe('discarded');
    expect(harness.result.current.agentChat?.latestOutput?.confirmationState).toBe('rejected');
    expect(harness.result.current.agentChat?.message).toContain('已丢弃草案');
  });

  it('regenerates the draft back into a pending preview without writing', async () => {
    const harness = renderAgentChatHook();
    await generateLocalDraft(harness);

    await act(async () => {
      await harness.result.current.handleRegenerateAgentDraftPreview();
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.result.current.agentDraftPreview?.status).toBe('ready');
    expect(harness.result.current.agentDraftPreview?.draftBody).toContain('从产品经理视角');
    expect(harness.result.current.agentChat?.latestOutput?.confirmationState).toBe('pending_human_confirmation');
  });

  it('keeps the preview in generating state while the backend draft is in flight', async () => {
    let resolveDraft: (response: CognitiveOsBackendDocumentAgentDraftResponse) => void = () => undefined;
    const generateDocumentAgentDraft = vi.fn(
      () =>
        new Promise<CognitiveOsBackendDocumentAgentDraftResponse>((resolve) => {
          resolveDraft = resolve;
        }),
    );
    const harness = renderAgentChatHook({ documentAgentApi: { generateDocumentAgentDraft } });

    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt('补充预算委员会复述材料');
    });
    let generatePromise: Promise<void> = Promise.resolve();
    act(() => {
      generatePromise = harness.result.current.handleGenerateAgentDocumentContent();
    });

    await waitFor(() => expect(harness.result.current.agentDraftPreview?.status).toBe('generating'));
    expect(harness.result.current.agentChat?.status).toBe('generating');

    await act(async () => {
      resolveDraft({
        content: '<p><strong>ChatGPT 已补充：</strong>预算委员会需要能复述的成功指标。</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      });
      await generatePromise;
    });

    expect(harness.result.current.agentDraftPreview?.status).toBe('ready');
    expect(harness.result.current.agentDraftPreview?.draftBody).toContain('ChatGPT 已补充');
    expect(harness.onCreateBlock).not.toHaveBeenCalled();
  });

  it('rewrites a block selection into a replace preview with the default document agent', async () => {
    const targetBlock = createBlock({ body: '<p>市场机会巨大，用户都会买单，收益很高。</p>' });
    const harness = renderAgentChatHook({ blocks: [targetBlock] });

    await act(async () => {
      await harness.result.current.handleRewriteAgentDocumentSelection({
        blockId: targetBlock.id,
        selectedText: '用户都会买单',
      });
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.onUpdateBlock).not.toHaveBeenCalled();

    const preview = harness.result.current.agentDraftPreview;
    expect(preview?.status).toBe('ready');
    expect(preview?.targetBlockId).toBe(targetBlock.id);
    expect(preview?.roleKey).toBe('product_manager');
    expect(preview?.prompt).toContain('改写');
    expect(preview?.prompt).toContain('用户都会买单');
    expect(preview?.prompt).toContain('市场机会巨大');
    expect(preview?.prompt).toContain('验证假设');
    expect(preview?.sourceRefs).toContain('agent:document-agent-product_manager');

    const agentChat = harness.result.current.agentChat;
    expect(agentChat?.roleKey).toBe('product_manager');
    expect(agentChat?.status).toBe('generated');
    expect(agentChat?.latestOutput?.confirmationState).toBe('pending_human_confirmation');

    act(() => {
      harness.result.current.handleApplyAgentDraftPreview('replace');
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    const [blockId] = harness.onUpdateBlock.mock.calls[0] as [string];
    expect(blockId).toBe(targetBlock.id);
    expect(harness.onRecordAgentDraftApplied).toHaveBeenCalledWith(expect.objectContaining({ mode: 'replace' }));
  });

  it('ignores rewrite requests for unknown blocks or blank selections', async () => {
    const harness = renderAgentChatHook();

    await act(async () => {
      await harness.result.current.handleRewriteAgentDocumentSelection({
        blockId: 'block-missing',
        selectedText: '用户都会买单',
      });
    });
    await act(async () => {
      await harness.result.current.handleRewriteAgentDocumentSelection({
        blockId: 'block-first',
        selectedText: '   ',
      });
    });

    expect(harness.result.current.agentDraftPreview).toBeUndefined();
    expect(harness.result.current.agentChat).toBeUndefined();
  });

  it('generates an in-place preview for an empty block from the Ask AI prompt', async () => {
    const emptyBlock = createBlock({ body: '', id: 'block-empty', sourceRefs: [], title: '' });
    const harness = renderAgentChatHook({ blocks: [emptyBlock] });

    await act(async () => {
      await harness.result.current.handleAskAgentInEmptyBlock({
        blockId: emptyBlock.id,
        prompt: '写一段竞品对比小结',
      });
    });

    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.onUpdateBlock).not.toHaveBeenCalled();

    const preview = harness.result.current.agentDraftPreview;
    expect(preview?.status).toBe('ready');
    expect(preview?.targetBlockId).toBe(emptyBlock.id);
    expect(preview?.roleKey).toBe('product_manager');
    expect(preview?.prompt).toBe('写一段竞品对比小结');
    expect(harness.result.current.agentChat?.roleKey).toBe('product_manager');

    act(() => {
      harness.result.current.handleApplyAgentDraftPreview('replace');
    });

    const [blockId] = harness.onUpdateBlock.mock.calls[0] as [string];
    expect(blockId).toBe(emptyBlock.id);
  });

  it('ignores Ask AI requests without a prompt or a known block', async () => {
    const harness = renderAgentChatHook();

    await act(async () => {
      await harness.result.current.handleAskAgentInEmptyBlock({ blockId: 'block-first', prompt: '  ' });
    });
    await act(async () => {
      await harness.result.current.handleAskAgentInEmptyBlock({ blockId: 'block-missing', prompt: '写点什么' });
    });

    expect(harness.result.current.agentDraftPreview).toBeUndefined();
    expect(harness.result.current.agentChat).toBeUndefined();
  });

  it('keeps the ongoing conversation when the rewrite uses the same default agent', async () => {
    const harness = renderAgentChatHook();
    await generateLocalDraft(harness);
    const previousMessageCount = harness.result.current.agentChat?.messages.length ?? 0;

    await act(async () => {
      await harness.result.current.handleRewriteAgentDocumentSelection({
        blockId: 'block-first',
        selectedText: '验证假设正文',
      });
    });

    expect(harness.result.current.agentChat?.messages.length).toBe(previousMessageCount + 2);
  });

  it('forwards the business context pack to the backend document draft request when provided', async () => {
    const businessContext: DocumentAgentBusinessContext = {
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    };
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({ businessContext, documentAgentApi: { generateDocumentAgentDraft } });

    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt('补充预算委员会复述材料');
    });
    await act(async () => {
      await harness.result.current.handleGenerateAgentDocumentContent();
    });

    expect(generateDocumentAgentDraft).toHaveBeenCalledTimes(1);
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [
      { businessContext?: DocumentAgentBusinessContext },
    ];
    expect(request.businessContext).toEqual(businessContext);
  });

  it('omits the business context field from the request when none is available', async () => {
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({ documentAgentApi: { generateDocumentAgentDraft } });

    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt('补充预算委员会复述材料');
    });
    await act(async () => {
      await harness.result.current.handleGenerateAgentDocumentContent();
    });

    expect(generateDocumentAgentDraft).toHaveBeenCalledTimes(1);
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [Record<string, unknown>];
    expect('businessContext' in request).toBe(false);
  });

  it('resolves the document OntoCore refs and merges them into the business context request', async () => {
    const businessContext: DocumentAgentBusinessContext = {
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    };
    const onResolveOntoCoreRefs = vi.fn(() =>
      Promise.resolve<CognitiveOsOntoCoreResolveResult>({
        items: [createOntoCoreResolvedEntity()],
        notFound: [],
        configured: true,
      }),
    );
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({
      blocks: [createBlock({ sourceRefs: ['message:msg-1', 'ontocore:store-workbench'] })],
      businessContext,
      documentAgentApi: { generateDocumentAgentDraft },
      onResolveOntoCoreRefs,
    });

    await generateBackendDraft(harness);

    expect(onResolveOntoCoreRefs).toHaveBeenCalledWith(['store-workbench']);
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [
      { businessContext?: DocumentAgentBusinessContext },
    ];
    expect(request.businessContext?.retrospectiveLearnings).toEqual(businessContext.retrospectiveLearnings);
    expect(request.businessContext?.ontoCoreEntities).toEqual([
      {
        displayName: '门店销售工作台',
        summary: '统一客户意向、库存匹配和跟进动作。',
        keyProps: [{ label: '负责人', value: '门店运营' }],
      },
    ]);
  });

  it('omits the OntoCore group when the resolver reports OntoCore is unconfigured', async () => {
    const businessContext: DocumentAgentBusinessContext = {
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    };
    const onResolveOntoCoreRefs = vi.fn(() =>
      Promise.resolve<CognitiveOsOntoCoreResolveResult>({
        items: [],
        notFound: ['store-workbench'],
        configured: false,
      }),
    );
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({
      blocks: [createBlock({ sourceRefs: ['ontocore:store-workbench'] })],
      businessContext,
      documentAgentApi: { generateDocumentAgentDraft },
      onResolveOntoCoreRefs,
    });

    await generateBackendDraft(harness);

    expect(onResolveOntoCoreRefs).toHaveBeenCalledWith(['store-workbench']);
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [
      { businessContext?: DocumentAgentBusinessContext },
    ];
    expect(request.businessContext).toEqual(businessContext);
    expect(request.businessContext?.ontoCoreEntities).toBeUndefined();
  });

  it('still generates the draft when OntoCore resolution rejects (graceful degradation)', async () => {
    const businessContext: DocumentAgentBusinessContext = {
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    };
    const onResolveOntoCoreRefs = vi.fn(() => Promise.reject(new Error('OntoCore gateway timeout')));
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({
      blocks: [createBlock({ sourceRefs: ['ontocore:store-workbench'] })],
      businessContext,
      documentAgentApi: { generateDocumentAgentDraft },
      onResolveOntoCoreRefs,
    });

    await generateBackendDraft(harness);

    expect(generateDocumentAgentDraft).toHaveBeenCalledTimes(1);
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [
      { businessContext?: DocumentAgentBusinessContext },
    ];
    expect(request.businessContext).toEqual(businessContext);
    expect(harness.result.current.agentDraftPreview?.status).toBe('ready');
  });

  it('does not resolve OntoCore when the document has no OntoCore references', async () => {
    const businessContext: DocumentAgentBusinessContext = {
      retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
    };
    const onResolveOntoCoreRefs = vi.fn(() =>
      Promise.resolve<CognitiveOsOntoCoreResolveResult>({ items: [], notFound: [], configured: true }),
    );
    const generateDocumentAgentDraft = vi.fn(() =>
      Promise.resolve<CognitiveOsBackendDocumentAgentDraftResponse>({
        content: '<p>草案</p>',
        model: 'gpt-5.2',
        provider: 'openai',
      }),
    );
    const harness = renderAgentChatHook({
      blocks: [createBlock({ sourceRefs: ['message:msg-1'] })],
      businessContext,
      documentAgentApi: { generateDocumentAgentDraft },
      onResolveOntoCoreRefs,
    });

    await generateBackendDraft(harness);

    expect(onResolveOntoCoreRefs).not.toHaveBeenCalled();
    const [request] = generateDocumentAgentDraft.mock.calls[0] as unknown as [
      { businessContext?: DocumentAgentBusinessContext },
    ];
    expect(request.businessContext).toEqual(businessContext);
  });

  it('clears the pending preview and reports the error when the backend draft fails', async () => {
    const generateDocumentAgentDraft = vi.fn(() => Promise.reject(new Error('OpenAI Responses API: Internal server error')));
    const harness = renderAgentChatHook({ documentAgentApi: { generateDocumentAgentDraft } });

    act(() => {
      harness.result.current.handleInviteAgentToDocumentDiscussion('product_manager');
    });
    act(() => {
      harness.result.current.handleChangeAgentChatPrompt('补充预算委员会复述材料');
    });
    await act(async () => {
      await harness.result.current.handleGenerateAgentDocumentContent();
    });

    expect(harness.result.current.agentDraftPreview).toBeUndefined();
    expect(harness.result.current.agentChat?.status).toBe('error');
    expect(harness.result.current.agentChat?.message).toContain('ChatGPT 调用失败');
    expect(harness.onCreateBlock).not.toHaveBeenCalled();
    expect(harness.onUpdateBlock).not.toHaveBeenCalled();
  });
});

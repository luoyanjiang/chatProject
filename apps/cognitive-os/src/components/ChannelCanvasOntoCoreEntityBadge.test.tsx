/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelCanvasOntoCoreEntityBadge } from './ChannelCanvasOntoCoreEntityBadge';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';

const resolvedResult: CognitiveOsOntoCoreResolveResult = {
  configured: true,
  notFound: [],
  items: [
    {
      rid: 'ri.account-42',
      objectTypeRid: 'ri.object-type.account',
      ontologyRid: 'ri.ontology.core',
      primaryKey: 'account-42',
      displayName: 'Acme 大客户',
      summary: '战略客户，年度合同 200 万。',
      keyProps: [{ label: '区域', value: '华东' }],
      url: 'https://ontocore.example.com/objects/account-42',
      asOf: '2026-07-05T00:00:00.000Z',
      markings: ['pii'],
    },
  ],
};

describe('ChannelCanvasOntoCoreEntityBadge', () => {
  afterEach(() => {
    cleanup();
  });

  it('resolves the entity on hover and shows a card with label/type/summary', async () => {
    const user = userEvent.setup();
    const onResolveOntoCoreRefs = vi.fn(async () => resolvedResult);
    render(
      <ChannelCanvasOntoCoreEntityBadge
        label="知识实体"
        sourceRef="ontocore:ri.account-42"
        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
      />,
    );

    await user.hover(screen.getByRole('button', { name: /知识实体/ }));

    const card = await screen.findByRole('tooltip');
    expect(card.textContent).toContain('Acme 大客户');
    expect(card.textContent).toContain('ri.object-type.account');
    expect(card.textContent).toContain('战略客户');
    expect(onResolveOntoCoreRefs).toHaveBeenCalledTimes(1);
    expect(onResolveOntoCoreRefs).toHaveBeenCalledWith(['ri.account-42']);
  });

  it('caches the resolution and does not re-request on repeated hovers', async () => {
    const user = userEvent.setup();
    const onResolveOntoCoreRefs = vi.fn(async () => resolvedResult);
    render(
      <ChannelCanvasOntoCoreEntityBadge
        label="知识实体"
        sourceRef="ontocore:ri.account-42"
        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
      />,
    );

    const trigger = screen.getByRole('button', { name: /知识实体/ });
    await user.hover(trigger);
    await screen.findByRole('tooltip');
    await user.unhover(trigger);
    await user.hover(trigger);
    await screen.findByRole('tooltip');

    expect(onResolveOntoCoreRefs).toHaveBeenCalledTimes(1);
  });

  it('degrades notFound results to an unresolved card', async () => {
    const user = userEvent.setup();
    const onResolveOntoCoreRefs = vi.fn(async () => ({
      items: [],
      notFound: ['ri.account-42'],
      configured: true,
    }));
    render(
      <ChannelCanvasOntoCoreEntityBadge
        label="知识实体"
        sourceRef="ontocore:ri.account-42"
        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
      />,
    );

    await user.hover(screen.getByRole('button', { name: /知识实体/ }));

    const card = await screen.findByRole('tooltip');
    expect(card.textContent).toContain('未解析');
  });

  it('stays a pure badge (no card) when OntoCore is unconfigured', async () => {
    const user = userEvent.setup();
    const onResolveOntoCoreRefs = vi.fn(async () => ({
      items: [],
      notFound: ['ri.account-42'],
      configured: false,
    }));
    render(
      <ChannelCanvasOntoCoreEntityBadge
        label="知识实体"
        sourceRef="ontocore:ri.account-42"
        onResolveOntoCoreRefs={onResolveOntoCoreRefs}
      />,
    );

    await user.hover(screen.getByRole('button', { name: /知识实体/ }));
    await waitFor(() => expect(onResolveOntoCoreRefs).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('renders a pure badge with zero network when no resolver is provided (mock mode)', async () => {
    const user = userEvent.setup();
    render(<ChannelCanvasOntoCoreEntityBadge label="知识实体" sourceRef="ontocore:ri.account-42" />);

    // No interactive trigger, no card, nothing to hover-resolve.
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('知识实体')).toBeTruthy();
    await user.hover(screen.getByText('知识实体'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('renders the raw ref for non-ontocore source refs', () => {
    render(
      <ChannelCanvasOntoCoreEntityBadge
        sourceRef="knowledge:item:crm"
        onResolveOntoCoreRefs={vi.fn(async () => resolvedResult)}
      />,
    );

    expect(screen.getByText('knowledge:item:crm')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

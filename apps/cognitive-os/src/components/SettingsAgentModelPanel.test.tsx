/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SettingsAgentModelPanel } from './SettingsAgentModelPanel';
import {
  buildAgentModelProviderCatalog,
  buildDefaultAgentModelRoutes,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';

afterEach(cleanup);

function renderPanel(overrides: Partial<Parameters<typeof SettingsAgentModelPanel>[0]> = {}) {
  const onAgentModelCredentialChange = vi.fn();
  render(
    <SettingsAgentModelPanel
      agentModelDryRunResults={{}}
      agentModelProviders={buildAgentModelProviderCatalog()}
      agentModelRoutes={buildDefaultAgentModelRoutes()}
      serviceCredentials={[]}
      onAgentModelCredentialChange={onAgentModelCredentialChange}
      onAgentModelProviderChange={vi.fn()}
      onAgentModelRouteChange={vi.fn()}
      onAgentModelRouteDryRun={vi.fn()}
      {...overrides}
    />,
  );
  return { onAgentModelCredentialChange };
}

describe('SettingsAgentModelPanel front-end-direct API key', () => {
  it('persists a plaintext API key + base url into the credential on save (front-end direct)', async () => {
    const user = userEvent.setup();
    const { onAgentModelCredentialChange } = renderPanel();

    const card = screen.getByRole('article', { name: '模型厂商：OpenAI' });
    // 明文 key 输入用 password type（无 textbox role），用 aria-label 定位。
    const keyInput = within(card).getByLabelText('OpenAI 前端直连 API Key');
    await user.type(keyInput, 'sk-internal-xyz');
    await user.click(within(card).getByRole('button', { name: '保存模型凭证：OpenAI' }));

    expect(onAgentModelCredentialChange).toHaveBeenCalled();
    const saved = onAgentModelCredentialChange.mock.calls.at(-1)?.[0] as AgentModelServiceCredential;
    expect(saved.providerId).toBe('openai');
    expect(saved.apiKey).toBe('sk-internal-xyz');
    expect(saved.baseUrl).toBeTruthy();
  });

  it('shows the front-end-direct security warning', () => {
    renderPanel();
    // 「前端直连」在告警与各厂商标签里都出现，用告警独有的「明文存本地 / 需网关允许 CORS」定位。
    expect(screen.getByText(/明文存本地/)).toBeTruthy();
    expect(screen.getByText(/需网关允许 CORS/)).toBeTruthy();
  });
});

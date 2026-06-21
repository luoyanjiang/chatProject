import { describe, expect, it } from 'vitest';
import {
  createKnowledgeCallbackSignature,
  verifyKnowledgeCallbackSignature,
} from './knowledgeCallbackSecurity';

describe('knowledge callback security', () => {
  it('creates and verifies HMAC signatures over timestamped callback bodies', () => {
    const body = JSON.stringify({ actor: 'Knowledge OS', callback: { id: 'callback-1' } });
    const timestamp = '2026-05-24T09:00:00.000Z';
    const signature = createKnowledgeCallbackSignature({
      body,
      secret: 'shared-secret',
      timestamp,
    });

    expect(
      verifyKnowledgeCallbackSignature({
        body,
        now: () => '2026-05-24T09:01:00.000Z',
        secret: 'shared-secret',
        signatureHeader: signature,
        timestamp,
      }),
    ).toEqual({ ok: true });
  });

  it('accepts unix-second timestamps when verifying triad callback signatures', () => {
    const body = JSON.stringify({ callback: { id: 'callback-unix-seconds' } });
    const timestamp = `${Math.floor(Date.parse('2026-05-24T09:00:00.000Z') / 1000)}`;
    const signature = createKnowledgeCallbackSignature({
      body,
      secret: 'shared-secret',
      timestamp,
    });

    expect(
      verifyKnowledgeCallbackSignature({
        body,
        now: () => '2026-05-24T09:01:00.000Z',
        secret: 'shared-secret',
        signatureHeader: signature,
        timestamp,
      }),
    ).toEqual({ ok: true });
  });

  it('rejects tampered bodies and stale timestamps', () => {
    const body = JSON.stringify({ callback: { id: 'callback-1' } });
    const timestamp = '2026-05-24T09:00:00.000Z';
    const signature = createKnowledgeCallbackSignature({
      body,
      secret: 'shared-secret',
      timestamp,
    });

    expect(
      verifyKnowledgeCallbackSignature({
        body: JSON.stringify({ callback: { id: 'callback-2' } }),
        now: () => '2026-05-24T09:01:00.000Z',
        secret: 'shared-secret',
        signatureHeader: signature,
        timestamp,
      }),
    ).toMatchObject({
      ok: false,
      errorCode: 'SIGNATURE_INVALID',
    });

    expect(
      verifyKnowledgeCallbackSignature({
        body,
        now: () => '2026-05-24T09:10:01.000Z',
        secret: 'shared-secret',
        signatureHeader: signature,
        timestamp,
      }),
    ).toMatchObject({
      ok: false,
      errorCode: 'TIMESTAMP_EXPIRED',
    });
  });
});

import { createHmac, timingSafeEqual } from 'node:crypto';

export const knowledgeCallbackSignatureHeader = 'x-cognitive-os-signature';
export const knowledgeCallbackTimestampHeader = 'x-cognitive-os-timestamp';

export interface KnowledgeCallbackSignatureInput {
  body: string;
  secret: string;
  timestamp: string;
}

export interface KnowledgeCallbackSignatureVerificationInput extends KnowledgeCallbackSignatureInput {
  now?: () => string;
  signatureHeader?: string | null;
  toleranceMs?: number;
}

export interface KnowledgeCallbackSignatureVerificationResult {
  ok: boolean;
  errorCode?: 'SIGNATURE_NOT_CONFIGURED' | 'SIGNATURE_MISSING' | 'TIMESTAMP_INVALID' | 'TIMESTAMP_EXPIRED' | 'SIGNATURE_INVALID';
  errorMessage?: string;
}

const defaultToleranceMs = 5 * 60 * 1000;

const parseCallbackTimestampMs = (value: string) => {
  if (/^\d+$/.test(value.trim())) {
    const numeric = Number(value);

    return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  }

  return Date.parse(value);
};

const normalizeSignature = (value?: string | null) => {
  if (!value) {
    return undefined;
  }

  const signature = value
    .split(',')
    .map((part) => part.trim())
    .find((part) => part.startsWith('v1='));

  return signature ? signature.replace(/^v1=/, '') : value.trim();
};

export function createKnowledgeCallbackSignature({
  body,
  secret,
  timestamp,
}: KnowledgeCallbackSignatureInput): string {
  return `v1=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

export function verifyKnowledgeCallbackSignature({
  body,
  now = () => new Date().toISOString(),
  secret,
  signatureHeader,
  timestamp,
  toleranceMs = defaultToleranceMs,
}: KnowledgeCallbackSignatureVerificationInput): KnowledgeCallbackSignatureVerificationResult {
  if (!secret.trim()) {
    return {
      ok: false,
      errorCode: 'SIGNATURE_NOT_CONFIGURED',
      errorMessage: 'Knowledge callback signature secret is not configured.',
    };
  }

  const actualSignature = normalizeSignature(signatureHeader);
  if (!actualSignature || !timestamp) {
    return {
      ok: false,
      errorCode: 'SIGNATURE_MISSING',
      errorMessage: 'Knowledge callback signature and timestamp headers are required.',
    };
  }

  const timestampMs = parseCallbackTimestampMs(timestamp);
  if (!Number.isFinite(timestampMs)) {
    return {
      ok: false,
      errorCode: 'TIMESTAMP_INVALID',
      errorMessage: 'Knowledge callback timestamp header is invalid.',
    };
  }

  if (Math.abs(Date.parse(now()) - timestampMs) > toleranceMs) {
    return {
      ok: false,
      errorCode: 'TIMESTAMP_EXPIRED',
      errorMessage: 'Knowledge callback timestamp is outside the accepted replay window.',
    };
  }

  const expectedSignature = normalizeSignature(createKnowledgeCallbackSignature({ body, secret, timestamp }));
  const expectedBuffer = Buffer.from(expectedSignature ?? '', 'hex');
  const actualBuffer = Buffer.from(actualSignature, 'hex');
  const matches =
    expectedBuffer.length > 0 &&
    expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer);

  return matches
    ? { ok: true }
    : {
        ok: false,
        errorCode: 'SIGNATURE_INVALID',
        errorMessage: 'Knowledge callback signature is invalid.',
      };
}

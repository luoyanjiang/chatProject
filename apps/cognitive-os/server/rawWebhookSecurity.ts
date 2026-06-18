import { createHmac, timingSafeEqual } from 'node:crypto';

const normalizeSignature = (value?: string | null, prefix?: string) => {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  if (!prefix) {
    return trimmed;
  }

  if (trimmed.startsWith(prefix)) {
    return trimmed.slice(prefix.length);
  }

  const matchedPart = trimmed
    .split(',')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  return matchedPart ? matchedPart.slice(prefix.length) : undefined;
};

export function createRawWebhookSignature({
  body,
  prefix,
  secret,
}: {
  body: string;
  prefix?: string;
  secret: string;
}) {
  const digest = createHmac('sha256', secret).update(body).digest('hex');

  return prefix ? `${prefix}${digest}` : digest;
}

export function verifyRawWebhookSignature({
  body,
  prefix,
  secret,
  signatureHeader,
}: {
  body: string;
  prefix?: string;
  secret: string;
  signatureHeader?: string | null;
}) {
  if (!secret.trim()) {
    return {
      errorCode: 'SIGNATURE_NOT_CONFIGURED' as const,
      errorMessage: 'Webhook signature secret is not configured.',
      ok: false,
    };
  }

  const actualSignature = normalizeSignature(signatureHeader, prefix);
  if (!actualSignature) {
    return {
      errorCode: 'SIGNATURE_MISSING' as const,
      errorMessage: 'Webhook signature header is required.',
      ok: false,
    };
  }

  const expectedSignature = normalizeSignature(
    createRawWebhookSignature({
      body,
      prefix,
      secret,
    }),
    prefix,
  );
  const expectedBuffer = Buffer.from(expectedSignature ?? '', 'hex');
  const actualBuffer = Buffer.from(actualSignature, 'hex');
  const matches =
    expectedBuffer.length > 0 &&
    expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer);

  return matches
    ? { ok: true as const }
    : {
        errorCode: 'SIGNATURE_INVALID' as const,
        errorMessage: 'Webhook signature is invalid.',
        ok: false as const,
      };
}

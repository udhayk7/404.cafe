// ============================================================================
// 404.cafe — Cashfree Cryptographic Webhook Signature Verifier (Stage 5B)
// Official Docs: https://www.cashfree.com/devstudio/preview/pg/tools/webhookVerification
// Module: lib/cashfree/verify.ts
// ============================================================================

import crypto from "node:crypto";

export interface WebhookSignatureVerificationOptions {
  /**
   * Secret key to verify signature with.
   * Defaults to CASHFREE_WEBHOOK_SECRET or CASHFREE_SECRET_KEY.
   */
  secretKey?: string;
  /**
   * Optional maximum acceptable age of webhook in milliseconds for strict replay windows.
   * Defaults to 0 (disabled), permitting Cashfree's documented 24-48 hour exponential
   * backoff retry delivery without false-positive rejections.
   */
  toleranceMs?: number;
}

export interface VerificationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Authoritatively verifies the authenticity and cryptographic integrity of a Cashfree webhook request.
 *
 * CASHFREE SIGNATURE ALGORITHM:
 * 1. signedPayload = timestamp + rawBody (exact string concatenation without any delimiter)
 * 2. computedHmac = HMAC-SHA256(secretKey, signedPayload)
 * 3. computedSignature = Base64(computedHmac)
 * 4. Constant-time equality comparison between incoming signature and computedSignature
 *
 * REPLAY SECURITY ARCHITECTURE & TRADE-OFF:
 * Cashfree guarantees webhook delivery via exponential backoff retries over 24-48 hours.
 * Enforcing a rigid short timestamp cutoff (e.g. 10 minutes) would fatally reject legitimate,
 * cryptographically valid webhook retries after temporary network outages or server restarts.
 *
 * Replay protection in 404.cafe is therefore strictly enforced at the database layer:
 * 1. Monotonic state machine: Once an order/payment transitions to SUCCESS, duplicate or replayed
 *    webhooks are acknowledged (HTTP 200) and discarded without side effects.
 * 2. Inventory movements are idempotent (fn_commit_stock_consumption only commits once per order).
 * 3. Future timestamps (> 5 minutes clock skew) are strictly rejected to guard against malformed data.
 *
 * @param signature The value of header 'x-webhook-signature'
 * @param rawBody The exact unmodified raw text body received in the HTTP request
 * @param timestamp The value of header 'x-webhook-timestamp'
 * @param options Optional secret override and timestamp tolerance
 */
export function verifyCashfreeWebhookSignature(
  signature: string | null | undefined,
  rawBody: string | null | undefined,
  timestamp: string | null | undefined,
  options: WebhookSignatureVerificationOptions = {}
): VerificationResult {
  if (!signature || typeof signature !== "string" || !signature.trim()) {
    return { isValid: false, error: "Missing or empty x-webhook-signature header." };
  }

  if (!timestamp || typeof timestamp !== "string" || !timestamp.trim()) {
    return { isValid: false, error: "Missing or empty x-webhook-timestamp header." };
  }

  if (rawBody === null || rawBody === undefined || typeof rawBody !== "string") {
    return { isValid: false, error: "Missing raw request body." };
  }

  const secretKey =
    options.secretKey ||
    process.env.CASHFREE_WEBHOOK_SECRET ||
    process.env.CASHFREE_SECRET_KEY;

  if (!secretKey) {
    return {
      isValid: false,
      error: "Cashfree secret key not configured on server.",
    };
  }

  // 1. Timestamp Sanity Check (Parse integer millisecond timestamp)
  const timestampNum = Number(timestamp);
  if (!Number.isFinite(timestampNum) || isNaN(timestampNum) || timestampNum <= 0) {
    return { isValid: false, error: "Invalid x-webhook-timestamp format." };
  }

  const now = Date.now();
  // Reject future timestamps exceeding 5 minutes clock drift
  if (timestampNum > now + 5 * 60 * 1000) {
    return {
      isValid: false,
      error: "Webhook timestamp is in the future beyond acceptable clock drift.",
    };
  }

  // If explicit tolerance is configured (> 0), enforce maximum age
  const toleranceMs = options.toleranceMs ?? 0;
  if (toleranceMs > 0) {
    const age = now - timestampNum;
    if (age > toleranceMs) {
      return {
        isValid: false,
        error: `Webhook timestamp expired beyond configured tolerance (${Math.round(age / 1000)}s).`,
      };
    }
  }

  // 2. Construct signed payload: timestamp + rawBody (strictly no delimiter)
  const signedPayload = timestamp + rawBody;

  // 3. Compute HMAC-SHA256 digest encoded in Base64
  const computedSignature = crypto
    .createHmac("sha256", secretKey)
    .update(signedPayload, "utf8")
    .digest("base64");

  // 4. Constant-time secure comparison
  const signatureBuffer = Buffer.from(signature.trim(), "utf8");
  const computedBuffer = Buffer.from(computedSignature, "utf8");

  if (signatureBuffer.length !== computedBuffer.length) {
    return { isValid: false, error: "Signature length mismatch." };
  }

  const isValid = crypto.timingSafeEqual(signatureBuffer, computedBuffer);
  if (!isValid) {
    return { isValid: false, error: "HMAC signature mismatch." };
  }

  return { isValid: true };
}

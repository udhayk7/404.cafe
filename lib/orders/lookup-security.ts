// ============================================================================
// 404.cafe — Order Lookup Security & Trusted IP Utilities (Stage 6)
// ============================================================================

import crypto from "crypto";
import type { NextRequest } from "next/server";

/**
 * Validates whether a string is a well-formed IPv4 or IPv6 address.
 * Defends against header injection into logs, hashes, or database parameters.
 */
export function isValidIpAddress(ip: string): boolean {
  if (!ip || typeof ip !== "string") return false;
  const trimmed = ip.trim();

  // IPv4 validation (4 octets, 0-255 each)
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  if (ipv4Regex.test(trimmed)) return true;

  // IPv6 validation (standard and compressed forms)
  const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::$|^([0-9a-fA-F]{1,4}:){1,7}:$|^:(:[0-9a-fA-F]{1,4}){1,7}$|^([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}$|^([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}$|^([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}$|^([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}$|^([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}$|^[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})$/;
  if (ipv6Regex.test(trimmed)) return true;

  return false;
}

export interface ExtractedClientIp {
  ip: string;
  sourceHeader: string;
  isTrustedSource: boolean;
}

/**
 * Extracts and sanitizes the client IP address from incoming NextRequest headers.
 *
 * Trust Hierarchy:
 * 1. Cloudflare: `cf-connecting-ip` (overwritten at edge, cannot be spoofed by client).
 * 2. Trusted Reverse Proxy: `x-real-ip` (set by configured Nginx/Caddy proxy).
 * 3. Vercel Edge: `x-vercel-forwarded-for` (set by Vercel infrastructure).
 * 4. Generic Forwarded: `x-forwarded-for` (inspected with sanitization; leftmost valid IP).
 * 5. Loopback fallback: `127.0.0.1` (used when no proxy headers are present).
 */
export function extractClientIp(req: NextRequest): ExtractedClientIp {
  // 1. Cloudflare Connecting IP
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp && isValidIpAddress(cfIp)) {
    return { ip: cfIp, sourceHeader: "cf-connecting-ip", isTrustedSource: true };
  }

  // 2. Nginx / Dedicated Reverse Proxy Real-IP
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && isValidIpAddress(realIp)) {
    return { ip: realIp, sourceHeader: "x-real-ip", isTrustedSource: true };
  }

  // 3. Vercel Forwarded-For
  const vercelIp = req.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelIp) {
    const candidate = vercelIp.split(",")[0].trim();
    if (isValidIpAddress(candidate)) {
      return { ip: candidate, sourceHeader: "x-vercel-forwarded-for", isTrustedSource: true };
    }
  }

  // 4. Standard X-Forwarded-For
  const forwardedFor = req.headers.get("x-forwarded-for")?.trim();
  if (forwardedFor) {
    const parts = forwardedFor.split(",").map((p) => p.trim());
    for (const part of parts) {
      if (isValidIpAddress(part)) {
        return { ip: part, sourceHeader: "x-forwarded-for", isTrustedSource: false };
      }
    }
  }

  // 5. Safe Fallback
  return { ip: "127.0.0.1", sourceHeader: "default_fallback", isTrustedSource: false };
}

/**
 * Computes a keyed HMAC-SHA256 digest of an identifier (phone number or IP address).
 *
 * Security Rationale:
 * Plain SHA-256 is vulnerable to offline dictionary/rainbow-table attacks because:
 * - Indian phone numbers have < 4x10^9 possibilities (~10^8 active blocks).
 * - IPv4 space is strictly 2^32 (~4.3x10^9 possibilities).
 * A modern GPU can reverse plain SHA-256 hashes of these values in seconds.
 *
 * Using a keyed HMAC-SHA256 with a 256-bit server-side secret makes offline dictionary
 * reconstruction cryptographically impossible without compromising the server secret.
 *
 * Rotation Impact:
 * Rotating LOOKUP_HMAC_SECRET invalidates attempt history for the 15-minute rolling window,
 * resetting rate-limiting counters gracefully with zero data corruption.
 */
export function computeLookupHmac(value: string, secretOverride?: string): string {
  const secret =
    secretOverride ||
    process.env.LOOKUP_HMAC_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "fallback_dev_internal_secret_salt_404_cafe";

  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

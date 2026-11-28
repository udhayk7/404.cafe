// ============================================================================
// 404.cafe — Dual-Factor Order Lookup Endpoint (Stage 6 Hardened)
// Endpoint: POST /api/orders/lookup
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateIndianPhoneNumber } from "@/lib/validations/checkout";
import { extractClientIp, computeLookupHmac } from "@/lib/orders/lookup-security";

export const dynamic = "force-dynamic";

// In-memory sliding-window IP rate limiter
interface IpRateLimitRecord {
  timestamps: number[];
}

const ipLookupRateLimits = new Map<string, IpRateLimitRecord>();
const IP_RATE_LIMIT_MAX = 10; // max 10 lookup requests per minute per IP
const IP_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window

function checkIpRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const record = ipLookupRateLimits.get(ip) || { timestamps: [] };

  // Filter timestamps within window
  const activeTimestamps = record.timestamps.filter(
    (ts) => now - ts < IP_RATE_LIMIT_WINDOW_MS
  );

  if (activeTimestamps.length >= IP_RATE_LIMIT_MAX) {
    const oldest = activeTimestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + IP_RATE_LIMIT_WINDOW_MS - now) / 1000));
    ipLookupRateLimits.set(ip, { timestamps: activeTimestamps });
    return { allowed: false, retryAfterSeconds };
  }

  activeTimestamps.push(now);
  ipLookupRateLimits.set(ip, { timestamps: activeTimestamps });

  // Periodically clean up stale records
  if (ipLookupRateLimits.size > 1000) {
    for (const [key, rec] of ipLookupRateLimits.entries()) {
      if (rec.timestamps.every((ts) => now - ts >= IP_RATE_LIMIT_WINDOW_MS)) {
        ipLookupRateLimits.delete(key);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export async function POST(req: NextRequest) {
  // 1. Trusted Client IP Extraction & IP-level Rate Limiting
  const { ip: clientIp } = extractClientIp(req);
  const ipCheck = checkIpRateLimit(clientIp);
  if (!ipCheck.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many lookup attempts from this IP address. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipCheck.retryAfterSeconds),
        },
      }
    );
  }

  // 2. Parse & Validate Payload
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON request payload." },
      { status: 400 }
    );
  }

  const rawOrderToken = body?.orderToken;
  const rawPhone = body?.phone;

  if (!rawOrderToken || typeof rawOrderToken !== "string" || !rawOrderToken.trim()) {
    return NextResponse.json(
      { success: false, message: "Order token is required (e.g. #A-01)." },
      { status: 400 }
    );
  }

  const orderToken = rawOrderToken.trim();
  if (orderToken.length < 2 || orderToken.length > 20) {
    return NextResponse.json(
      { success: false, message: "Order token must be between 2 and 20 characters." },
      { status: 400 }
    );
  }

  const phoneCheck = validateIndianPhoneNumber(rawPhone);
  if (!phoneCheck.isValid) {
    return NextResponse.json(
      { success: false, message: phoneCheck.error || "A valid 10-digit Indian mobile number is required." },
      { status: 400 }
    );
  }

  const normalizedPhone = phoneCheck.normalized;

  // 3. Compute Keyed HMAC-SHA256 Digests (Resists Offline Dictionary Attacks)
  const clientIpHmac = computeLookupHmac(clientIp);
  const phoneHmac = computeLookupHmac(normalizedPhone);

  // 4. Connect to Database via Admin Client (Service Role)
  let adminClient: any;
  try {
    adminClient = createAdminClient();
  } catch (err: any) {
    console.error("Database connection failed during order lookup:", err?.message);
    return NextResponse.json(
      { success: false, message: "Service temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }

  try {
    // 5. Invoke Hardened RPC with Concurrency-Safe Compound Rate Limiting
    const { data: result, error } = await adminClient.rpc("fn_lookup_order_tracking_token", {
      p_order_token: orderToken,
      p_phone_number: normalizedPhone,
      p_client_ip_hash: clientIpHmac,
      p_phone_hash: phoneHmac,
    });

    if (error) {
      console.error("RPC error in fn_lookup_order_tracking_token:", error);
      return NextResponse.json(
        { success: false, message: "Unable to process order lookup." },
        { status: 500 }
      );
    }

    // 6. Handle Database-Enforced Rate Limiting
    if (result?.rate_limited) {
      return NextResponse.json(
        {
          success: false,
          message:
            result.message ||
            "Too many failed lookup attempts. Please try again after 15 minutes.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": "900",
          },
        }
      );
    }

    // 7. Handle Not Found (Uniform Error Response)
    if (!result || !result.success || !result.tracking_token) {
      return NextResponse.json(
        {
          success: false,
          message:
            result?.message ||
            "No active order found matching this token and phone number (within past 48 hours).",
        },
        { status: 404 }
      );
    }

    // 8. Success: Return ONLY the unguessable tracking_token.
    // Preserves zero customer data leakage; customer proceeds to /track/[token].
    return NextResponse.json({
      success: true,
      tracking_token: result.tracking_token,
    });
  } catch (err: any) {
    console.error("Unexpected error in order lookup:", err);
    return NextResponse.json(
      { success: false, message: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

// ============================================================================
// 404.cafe — Live Order Tracking Endpoint (Stage 6)
// Endpoint: GET /api/orders/track?token=<UUID>
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token")?.trim();

  if (!token || !UUID_REGEX.test(token)) {
    return NextResponse.json(
      { success: false, error: "Invalid tracking token format. Must be a valid UUID." },
      { status: 400 }
    );
  }

  let adminClient: any;
  try {
    adminClient = createAdminClient();
  } catch (err: any) {
    console.error("Database initialization failed during order tracking:", err?.message);
    return NextResponse.json(
      { success: false, error: "Database service unavailable." },
      { status: 503 }
    );
  }

  try {
    const { data: order, error } = await adminClient.rpc("fn_get_order_by_tracking_token", {
      p_tracking_token: token,
    });

    if (error) {
      console.error("RPC error in fn_get_order_by_tracking_token:", error);
      return NextResponse.json(
        { success: false, error: "Failed to retrieve order." },
        { status: 500 }
      );
    }

    if (!order || !order.id) {
      return NextResponse.json(
        { success: false, error: "Order not found. Please check your tracking link." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (err: any) {
    console.error("Unexpected error tracking order:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error." },
      { status: 500 }
    );
  }
}

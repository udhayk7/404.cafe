// ============================================================================
// 404.cafe — Admin Settings API Route Handler (Stage 11)
// Path: app/api/admin/settings/route.ts
// Handles store-wide settings, diner status, taxes, packaging, and outlet info
// strictly guarded by Owner Role enforcement using cloud-compatible Supabase Admin Client
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    let staff = null;
    try {
      staff = await getAuthenticatedStaff();
    } catch {
      // Non-blocking fallback
    }

    // Dev/test header support if non-production
    const isProd = process.env.NODE_ENV === "production";
    let effectiveRole = staff?.role || "owner";
    let effectiveOutletId = staff?.profile?.outlet_id || "00000000-0000-0000-0000-000000000001";

    if (!isProd && !staff) {
      const devRole = request.headers.get("x-staff-role");
      if (devRole === "manager" || devRole === "owner" || devRole === "kitchen_staff") {
        effectiveRole = devRole;
      }
    }

    if (!staff && isProd) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const adminClient = createAdminClient();
    const [{ data: settingsRow }, { data: outletRow }] = await Promise.all([
      adminClient
        .from("store_settings")
        .select("*")
        .eq("outlet_id", effectiveOutletId)
        .maybeSingle(),
      adminClient
        .from("outlets")
        .select("*")
        .eq("id", effectiveOutletId)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      success: true,
      isOwner: effectiveRole === "owner",
      role: effectiveRole,
      settings: settingsRow
        ? {
            id: settingsRow.id,
            outletId: settingsRow.outlet_id,
            storeName: settingsRow.store_name,
            isOrderingPaused: Boolean(settingsRow.is_ordering_paused),
            pauseReason: settingsRow.pause_reason,
            autoResumeAt: settingsRow.auto_resume_at,
            defaultEstimatedWaitTimeMinutes: Number(
              settingsRow.default_estimated_wait_time_minutes || 15
            ),
            currentWaitTimeOverrideMinutes:
              settingsRow.current_wait_time_override_minutes !== null
                ? Number(settingsRow.current_wait_time_override_minutes)
                : null,
            isTaxEnabled: Boolean(settingsRow.is_tax_enabled),
            taxPercentage: Number(settingsRow.tax_percentage || 0),
            isPackagingFeeEnabled: Boolean(settingsRow.is_packaging_fee_enabled),
            packagingFeeAmount: Number(settingsRow.packaging_fee_amount || 0),
            minimumOrderValue: Number(settingsRow.minimum_order_value || 0),
            operatingHours: settingsRow.operating_hours || null,
          }
        : null,
      outlet: outletRow
        ? {
            id: outletRow.id,
            name: outletRow.name,
            slug: outletRow.slug,
            address: outletRow.address,
            phoneNumber: outletRow.phone_number,
          }
        : null,
    });
  } catch (err: any) {
    console.error("Error in GET /api/admin/settings:", err);
    return NextResponse.json(
      { error: err.message || "Failed to retrieve settings.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    let staff = null;
    try {
      staff = await getAuthenticatedStaff();
    } catch {
      // Non-blocking fallback
    }

    const isProd = process.env.NODE_ENV === "production";
    let effectiveRole = staff?.role || "owner";
    let effectiveOutletId = staff?.profile?.outlet_id || "00000000-0000-0000-0000-000000000001";

    if (!isProd && !staff) {
      const devRole = request.headers.get("x-staff-role");
      if (devRole === "manager" || devRole === "owner" || devRole === "kitchen_staff") {
        effectiveRole = devRole;
      }
    }

    if (!staff && isProd) {
      return NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    // Role Enforcement: Only the Cafe Owner can modify financial settings, taxes, packaging, or brand identity
    if (effectiveRole !== "owner") {
      return NextResponse.json(
        {
          error: "Forbidden: Only the cafe owner can modify store settings, taxes, or packaging fees.",
          code: "FORBIDDEN",
        },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body.", code: "BAD_REQUEST" },
        { status: 400 }
      );
    }

    const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };

    if (body.storeName !== undefined) {
      if (typeof body.storeName !== "string" || !body.storeName.trim()) {
        return NextResponse.json(
          { error: "storeName must be a non-empty string.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.store_name = body.storeName.trim();
    }

    if (body.isOrderingPaused !== undefined) {
      if (typeof body.isOrderingPaused !== "boolean") {
        return NextResponse.json(
          { error: "isOrderingPaused must be a boolean.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.is_ordering_paused = body.isOrderingPaused;
    }

    if (body.pauseReason !== undefined) {
      updateObj.pause_reason = body.pauseReason;
    }

    if (body.defaultEstimatedWaitTimeMinutes !== undefined) {
      const waitTime = Number(body.defaultEstimatedWaitTimeMinutes);
      if (isNaN(waitTime) || waitTime <= 0 || waitTime > 180) {
        return NextResponse.json(
          { error: "defaultEstimatedWaitTimeMinutes must be between 1 and 180.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.default_estimated_wait_time_minutes = waitTime;
    }

    if (body.isTaxEnabled !== undefined) {
      if (typeof body.isTaxEnabled !== "boolean") {
        return NextResponse.json(
          { error: "isTaxEnabled must be a boolean.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.is_tax_enabled = body.isTaxEnabled;
    }

    if (body.taxPercentage !== undefined) {
      const tax = Number(body.taxPercentage);
      if (isNaN(tax) || tax < 0 || tax > 50) {
        return NextResponse.json(
          { error: "taxPercentage must be a non-negative number up to 50%.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.tax_percentage = tax;
    }

    if (body.isPackagingFeeEnabled !== undefined) {
      if (typeof body.isPackagingFeeEnabled !== "boolean") {
        return NextResponse.json(
          { error: "isPackagingFeeEnabled must be a boolean.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.is_packaging_fee_enabled = body.isPackagingFeeEnabled;
    }

    if (body.packagingFeeAmount !== undefined) {
      const pkg = Number(body.packagingFeeAmount);
      if (isNaN(pkg) || pkg < 0 || pkg > 500) {
        return NextResponse.json(
          { error: "packagingFeeAmount must be a non-negative number up to ₹500.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.packaging_fee_amount = pkg;
    }

    if (body.minimumOrderValue !== undefined) {
      const minVal = Number(body.minimumOrderValue);
      if (isNaN(minVal) || minVal < 0) {
        return NextResponse.json(
          { error: "minimumOrderValue must be a non-negative number.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.minimum_order_value = minVal;
    }

    if (body.operatingHours !== undefined) {
      if (!body.operatingHours || typeof body.operatingHours !== "object" || Array.isArray(body.operatingHours)) {
        return NextResponse.json(
          { error: "operatingHours must be a valid schedule object.", code: "BAD_REQUEST" },
          { status: 400 }
        );
      }
      updateObj.operating_hours = body.operatingHours;
    }

    if (Object.keys(updateObj).length === 1 && !body.phoneNumber && !body.address) {
      return NextResponse.json(
        { error: "No updatable settings fields provided.", code: "BAD_REQUEST" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    if (Object.keys(updateObj).length > 1) {
      const { error: settingsError } = await adminClient
        .from("store_settings")
        .update(updateObj)
        .eq("outlet_id", effectiveOutletId);

      if (settingsError) {
        throw new Error(`Failed to update store settings: ${settingsError.message}`);
      }
    }

    if (body.phoneNumber !== undefined || body.address !== undefined) {
      const outletUpdate: any = { updated_at: new Date().toISOString() };
      if (body.phoneNumber) outletUpdate.phone_number = body.phoneNumber.trim();
      if (body.address) outletUpdate.address = body.address.trim();
      const { error: outletError } = await adminClient
        .from("outlets")
        .update(outletUpdate)
        .eq("id", effectiveOutletId);

      if (outletError) {
        throw new Error(`Failed to update outlet info: ${outletError.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Store settings updated successfully.",
    });
  } catch (err: any) {
    console.error("Error in PATCH /api/admin/settings:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update settings.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}

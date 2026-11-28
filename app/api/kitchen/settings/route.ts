// ============================================================================
// 404.cafe — Kitchen Operational Store Settings Endpoint
// GET /api/kitchen/settings
// PATCH /api/kitchen/settings
// Manages kitchen rush pauses and wait time overrides
// ============================================================================

import { NextRequest, NextResponse } from "next/server";
import { verifyKitchenStaff } from "@/lib/kitchen/auth";
import { getKitchenSettings, updateKitchenSettingsDb } from "@/lib/kitchen/db-service";

export const dynamic = "force-dynamic";

function validateSettingsPatch(body: any): {
  valid: boolean;
  data?: {
    isOrderingPaused?: boolean;
    pauseReason?: string | null;
    autoResumeMinutes?: number | null;
    currentWaitTimeOverrideMinutes?: number | null;
  };
  error?: string;
} {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid JSON request body." };
  }

  const { isOrderingPaused, pauseReason, autoResumeMinutes, currentWaitTimeOverrideMinutes } = body;

  if (isOrderingPaused !== undefined && typeof isOrderingPaused !== "boolean") {
    return { valid: false, error: "isOrderingPaused must be a boolean." };
  }

  if (pauseReason !== undefined && pauseReason !== null && typeof pauseReason !== "string") {
    return { valid: false, error: "pauseReason must be a string or null." };
  }

  if (
    autoResumeMinutes !== undefined &&
    autoResumeMinutes !== null &&
    (typeof autoResumeMinutes !== "number" || autoResumeMinutes <= 0)
  ) {
    return { valid: false, error: "autoResumeMinutes must be a positive number or null." };
  }

  if (
    currentWaitTimeOverrideMinutes !== undefined &&
    currentWaitTimeOverrideMinutes !== null &&
    (typeof currentWaitTimeOverrideMinutes !== "number" || currentWaitTimeOverrideMinutes < 0)
  ) {
    return { valid: false, error: "currentWaitTimeOverrideMinutes must be a non-negative number or null." };
  }

  return {
    valid: true,
    data: {
      isOrderingPaused,
      pauseReason,
      autoResumeMinutes,
      currentWaitTimeOverrideMinutes,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const staff = await verifyKitchenStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const settings = await getKitchenSettings(staff.outletId);
    if (!settings) {
      return NextResponse.json(
        { error: "Store settings not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in GET /api/kitchen/settings:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const staff = await verifyKitchenStaff(request);
    if (!staff) {
      return NextResponse.json(
        { error: "Authentication required. Please log in with a staff account.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body.", code: "INVALID_BODY" }, { status: 400 });
    }

    const validation = validateSettingsPatch(body);
    if (!validation.valid || !validation.data) {
      return NextResponse.json(
        { error: validation.error || "Invalid payload.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const {
      isOrderingPaused,
      pauseReason,
      autoResumeMinutes,
      currentWaitTimeOverrideMinutes,
    } = validation.data;

    const updatePayload: Record<string, any> = {};

    if (typeof isOrderingPaused === "boolean") {
      updatePayload.is_ordering_paused = isOrderingPaused;

      if (isOrderingPaused) {
        updatePayload.pause_reason =
          pauseReason || "Kitchen rush in progress. Online ordering resumes shortly.";

        if (typeof autoResumeMinutes === "number" && autoResumeMinutes > 0) {
          updatePayload.auto_resume_at = new Date(
            Date.now() + autoResumeMinutes * 60 * 1000
          ).toISOString();
        } else {
          updatePayload.auto_resume_at = null;
        }
      } else {
        updatePayload.pause_reason = null;
        updatePayload.auto_resume_at = null;
      }
    }

    if (currentWaitTimeOverrideMinutes !== undefined) {
      updatePayload.current_wait_time_override_minutes = currentWaitTimeOverrideMinutes;
    }

    const updated = await updateKitchenSettingsDb(staff.outletId, updatePayload);

    if (!updated) {
      return NextResponse.json(
        { error: "Failed to update store settings.", code: "UPDATE_FAILED" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      settings: updated,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("Error in PATCH /api/kitchen/settings:", err);
    return NextResponse.json({ error: message, code: "SERVER_ERROR" }, { status: 500 });
  }
}

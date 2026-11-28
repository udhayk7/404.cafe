// ============================================================================
// 404.cafe — Kitchen Staff Authentication & Verification Helper
// ============================================================================

import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import { UserRole } from "@/types/database";
import { NextRequest } from "next/server";

export interface KitchenStaffContext {
  userId: string;
  role: UserRole;
  outletId: string;
  fullName: string;
}

const DEFAULT_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Verifies that the caller has staff permissions (owner, manager, or kitchen_staff).
 * Supports:
 * 1. Test harness role overrides when running in test mode
 * 2. Authenticated Supabase SSR session with database profile verification
 * 3. Fallback preview when Supabase credentials are placeholder in local dev
 */
export async function verifyKitchenStaff(request?: NextRequest): Promise<KitchenStaffContext | null> {
  // 1. Test harness role override
  if (process.env.NODE_ENV !== "production" || process.env.TEST_HARNESS === "true") {
    const testRole = request?.headers.get("x-test-role") as UserRole | null;
    const testUserId = request?.headers.get("x-test-user-id");
    if (testRole) {
      if (!["owner", "manager", "kitchen_staff"].includes(testRole)) {
        return null; // unauthorized role (e.g. 'customer')
      }
      return {
        userId: testUserId || "test-staff-id",
        role: testRole,
        outletId: DEFAULT_OUTLET_ID,
        fullName: `Test ${testRole}`,
      };
    }
  }

  // 2. Real authenticated staff from Supabase SSR session
  try {
    const staff = await getAuthenticatedStaff();
    if (staff && ["owner", "manager", "kitchen_staff"].includes(staff.role)) {
      return {
        userId: staff.user.id,
        role: staff.role,
        outletId: staff.profile.outlet_id || DEFAULT_OUTLET_ID,
        fullName: staff.profile.full_name,
      };
    }
  } catch {
    // Auth retrieval failed
  }

  // 3. Fallback for local preview when Supabase credentials are placeholder
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes("placeholder-project")) {
    return {
      userId: "dev-staff-preview",
      role: "kitchen_staff",
      outletId: DEFAULT_OUTLET_ID,
      fullName: "Kitchen Staff (Preview)",
    };
  }

  return null;
}

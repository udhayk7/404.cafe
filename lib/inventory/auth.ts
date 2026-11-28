// ============================================================================
// 404.cafe — Inventory Authentication & Role Verification Helper (Stage 8)
// ============================================================================

import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import type { UserRole } from "@/types/database";
import { NextRequest } from "next/server";

export interface InventoryStaffContext {
  userId: string;
  role: UserRole;
  outletId: string;
  fullName: string;
  isManagement: boolean;
  isOwner: boolean;
}

const DEFAULT_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Verifies that the request caller has appropriate inventory permissions.
 *
 * Role matrix for Stage 8:
 * - Owner: Full access (ingredient CRUD, receipts, adjustments, wastage, audit).
 * - Manager: Operational management (ingredient CRUD, receipts, adjustments, wastage, audit).
 * - Kitchen Staff: Read inventory levels + log kitchen wastage (burnt/dropped items).
 *   Prohibited from ingredient CRUD, receipts, and manual count overrides.
 * - Customer / Anon: Strictly 401/403 blocked.
 */
export async function verifyInventoryStaff(
  request?: NextRequest,
  options?: { requireManagement?: boolean }
): Promise<InventoryStaffContext | null> {
  // 1. Test harness / dev role override
  if (process.env.NODE_ENV !== "production") {
    const testRole = request?.headers.get("x-test-role") as UserRole | null;
    const testUserId = request?.headers.get("x-test-user-id");
    if (testRole) {
      if (!["owner", "manager", "kitchen_staff"].includes(testRole)) {
        return null; // unauthorized role (e.g. 'customer')
      }
      if (options?.requireManagement && !["owner", "manager"].includes(testRole)) {
        return null; // kitchen staff rejected from management-only endpoints
      }
      return {
        userId: testUserId || "00000000-0000-0000-0000-000000000009",
        role: testRole,
        outletId: DEFAULT_OUTLET_ID,
        fullName: `Test ${testRole}`,
        isManagement: ["owner", "manager"].includes(testRole),
        isOwner: testRole === "owner",
      };
    }
  }

  // 2. Real authenticated staff from Supabase SSR session
  try {
    const staff = await getAuthenticatedStaff();
    if (staff && ["owner", "manager", "kitchen_staff"].includes(staff.role)) {
      if (options?.requireManagement && !["owner", "manager"].includes(staff.role)) {
        return null;
      }
      return {
        userId: staff.user.id,
        role: staff.role,
        outletId: staff.profile.outlet_id || DEFAULT_OUTLET_ID,
        fullName: staff.profile.full_name,
        isManagement: ["owner", "manager"].includes(staff.role),
        isOwner: staff.role === "owner",
      };
    }
  } catch {
    // Auth retrieval failed
  }

  // 3. Fallback for local preview when Supabase credentials are placeholder in local dev
  const isTest = process.env.NODE_ENV === "test" || process.env.TEST_HARNESS === "true";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!isTest && (!supabaseUrl || supabaseUrl.includes("placeholder-project"))) {
    return {
      userId: "00000000-0000-0000-0000-000000000001",
      role: "owner", // owner for local development preview
      outletId: DEFAULT_OUTLET_ID,
      fullName: "Cafe Owner (Preview)",
      isManagement: true,
      isOwner: true,
    };
  }

  return null;
}

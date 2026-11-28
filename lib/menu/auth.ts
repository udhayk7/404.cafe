// ============================================================================
// 404.cafe — Menu Authentication & Role Verification Helper (Stage 9)
// Module: lib/menu/auth.ts
// ============================================================================

import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import type { UserRole } from "@/types/database";
import { NextRequest } from "next/server";

export interface MenuStaffContext {
  userId: string;
  role: UserRole;
  outletId: string;
  fullName: string;
  isOwner: boolean;
  isManagement: boolean;
}

const DEFAULT_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Verifies that the request caller has appropriate permissions for menu management.
 *
 * Role Matrix for Stage 9:
 * - Owner: Full menu management (CRUD categories, products, variants, customization, change prices).
 * - Manager: Operational menu management (create/edit categories & products, toggle availability).
 *            Strictly prohibited from changing product prices or financial settings.
 * - Kitchen Staff: Strictly barred from all menu management operations (HTTP 403).
 * - Customer / Anon: Strictly barred (HTTP 401/403).
 */
export async function verifyMenuStaff(
  request?: NextRequest,
  options?: { requireOwner?: boolean; requireManagement?: boolean }
): Promise<MenuStaffContext | null> {
  // 1. Test harness / dev role override
  if (process.env.NODE_ENV !== "production") {
    const testRole = (request?.headers.get("x-staff-role") || request?.headers.get("x-test-role")) as UserRole | null;
    const testUserId = request?.headers.get("x-staff-id") || request?.headers.get("x-test-user-id");

    if (testRole) {
      // Kitchen staff and customers are strictly prohibited from menu operations
      if (!["owner", "manager"].includes(testRole)) {
        const err = new Error("Forbidden: kitchen staff and customers are barred from menu management.") as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }
      if (options?.requireOwner && testRole !== "owner") {
        const err = new Error("Forbidden: only the Cafe Owner can modify product prices.") as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }
      return {
        userId: testUserId || "00000000-0000-0000-0000-000000000001",
        role: testRole,
        outletId: DEFAULT_OUTLET_ID,
        fullName: `Test ${testRole}`,
        isOwner: testRole === "owner",
        isManagement: true,
      };
    }
  }

  // 2. Real authenticated staff from Supabase SSR session
  try {
    const staff = await getAuthenticatedStaff();
    if (staff) {
      if (!["owner", "manager"].includes(staff.role)) {
        const err = new Error("Forbidden: kitchen staff and customers are barred from menu management.") as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }
      if (options?.requireOwner && staff.role !== "owner") {
        const err = new Error("Forbidden: only the Cafe Owner can modify product prices.") as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }
      return {
        userId: staff.user.id,
        role: staff.role,
        outletId: staff.profile.outlet_id || DEFAULT_OUTLET_ID,
        fullName: staff.profile.full_name,
        isOwner: staff.role === "owner",
        isManagement: true,
      };
    }
  } catch (authErr: any) {
    if (authErr?.status) throw authErr;
    // Session retrieval failed
  }

  // 3. Fallback for local preview when Supabase credentials are placeholder in local dev
  const isDev = process.env.NODE_ENV === "development";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (isDev && (!supabaseUrl || supabaseUrl.includes("placeholder-project"))) {
    return {
      userId: "00000000-0000-0000-0000-000000000001",
      role: "owner", // owner for local development preview only
      outletId: DEFAULT_OUTLET_ID,
      fullName: "Cafe Owner (Preview)",
      isOwner: true,
      isManagement: true,
    };
  }

  return null;
}

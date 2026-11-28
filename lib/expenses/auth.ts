// ============================================================================
// 404.cafe — Expense Management Authorization Guard (Stage 10)
// Module: lib/expenses/auth.ts
// ============================================================================

import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import type { UserRole } from "@/types/database";
import { NextRequest } from "next/server";

export interface ExpenseStaffContext {
  userId: string;
  role: UserRole;
  outletId: string;
  fullName: string;
  isOwner: boolean;
  isManagement: boolean;
}

const DEFAULT_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Verifies that the caller has authorized permissions for expense operations.
 *
 * Role Matrix for Stage 10 Expenses:
 * - Owner: Full access (View, Log, Edit, Delete/Void).
 * - Manager: Operational expense logging & viewing. Can edit expense details/notes.
 *            Strictly prohibited from deleting or voiding expenses.
 * - Kitchen Staff: Strictly prohibited from all expense operations (HTTP 403).
 * - Customer / Anonymous: Strictly prohibited (HTTP 401/403).
 */
export async function verifyExpenseStaff(
  request?: NextRequest,
  options?: { requireOwner?: boolean }
): Promise<ExpenseStaffContext | null> {
  // 1. Test harness / dev role override
  if (process.env.NODE_ENV !== "production") {
    const testRole = (request?.headers.get("x-staff-role") ||
      request?.headers.get("x-test-role")) as UserRole | null;
    const testUserId =
      request?.headers.get("x-staff-id") || request?.headers.get("x-test-user-id");

    if (testRole) {
      if (!["owner", "manager"].includes(testRole)) {
        const err = new Error(
          "Forbidden: Kitchen staff and customers lack financial access."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireOwner && testRole !== "owner") {
        const err = new Error(
          "Forbidden: Only the Cafe Owner can delete or void operating expenses."
        ) as any;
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
        const err = new Error(
          "Forbidden: Kitchen staff and customers lack financial access."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireOwner && staff.role !== "owner") {
        const err = new Error(
          "Forbidden: Only the Cafe Owner can delete or void operating expenses."
        ) as any;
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
  }

  // 3. Fallback for local preview when Supabase credentials are placeholder in local dev
  const isDev = process.env.NODE_ENV === "development";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (isDev && (!supabaseUrl || supabaseUrl.includes("placeholder-project"))) {
    return {
      userId: "00000000-0000-0000-0000-000000000001",
      role: "owner",
      outletId: DEFAULT_OUTLET_ID,
      fullName: "Cafe Owner (Preview)",
      isOwner: true,
      isManagement: true,
    };
  }

  return null;
}

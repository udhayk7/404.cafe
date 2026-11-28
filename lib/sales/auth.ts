// ============================================================================
// 404.cafe — Sales & Analytics Authorization Guard (Stage 10)
// Module: lib/sales/auth.ts
// ============================================================================

import { getAuthenticatedStaff } from "@/lib/supabase/auth-guard";
import type { UserRole } from "@/types/database";
import type { SalesPeriod } from "@/types/sales";
import { formatISTDateString } from "@/lib/sales/date-utils";
import { NextRequest } from "next/server";

export interface SalesStaffContext {
  userId: string;
  role: UserRole;
  outletId: string;
  fullName: string;
  isOwner: boolean;
  isManagement: boolean;
}

const DEFAULT_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

/**
 * Verifies that the caller has authorized permissions for sales reporting & analytics.
 *
 * Role Matrix for Stage 10 Sales & Analytics:
 * - Owner: Full access (All periods, Revenue, Orders, Products, Profit/COGS, CSV Exports).
 * - Manager: Daily-Only sales metrics (period = 'today'). Strictly barred from:
 *            - Historical / custom date range reporting
 *            - Profit & COGS calculations
 *            - Financial CSV data exports
 * - Kitchen Staff: Strictly barred (HTTP 403).
 * - Customer / Anonymous: Strictly barred (HTTP 401/403).
 */
export async function verifySalesStaff(
  request?: NextRequest,
  options?: {
    period?: SalesPeriod;
    startDate?: string;
    endDate?: string;
    requireOwner?: boolean;
    requireExport?: boolean;
  }
): Promise<SalesStaffContext | null> {
  const today = formatISTDateString();
  const reqUrl = request ? new URL(request.url) : null;
  const qStart = options?.startDate || reqUrl?.searchParams.get("startDate");
  const qEnd = options?.endDate || reqUrl?.searchParams.get("endDate");

  // 1. Test harness / dev role override
  if (process.env.NODE_ENV !== "production") {
    const testRole = (request?.headers.get("x-staff-role") ||
      request?.headers.get("x-test-role")) as UserRole | null;
    const testUserId =
      request?.headers.get("x-staff-id") || request?.headers.get("x-test-user-id");

    if (testRole) {
      if (!["owner", "manager"].includes(testRole)) {
        const err = new Error(
          "Forbidden: Kitchen staff and customers lack financial analytics access."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireOwner && testRole !== "owner") {
        const err = new Error(
          "Forbidden: Profit margins, historical financial reporting, and CSV exports are restricted to the Cafe Owner."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireExport && testRole !== "owner") {
        const err = new Error(
          "Forbidden: Only the Cafe Owner can export financial and order CSV data."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (
        testRole === "manager" &&
        ((options?.period && options.period !== "today") ||
          (qStart && qStart !== today) ||
          (qEnd && qEnd !== today))
      ) {
        const err = new Error(
          "Forbidden: Managers are restricted to daily-only financial metrics."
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
          "Forbidden: Kitchen staff and customers lack financial analytics access."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireOwner && staff.role !== "owner") {
        const err = new Error(
          "Forbidden: Profit margins, historical financial reporting, and CSV exports are restricted to the Cafe Owner."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (options?.requireExport && staff.role !== "owner") {
        const err = new Error(
          "Forbidden: Only the Cafe Owner can export financial and order CSV data."
        ) as any;
        err.status = 403;
        err.code = "FORBIDDEN";
        throw err;
      }

      if (
        staff.role === "manager" &&
        ((options?.period && options.period !== "today") ||
          (qStart && qStart !== today) ||
          (qEnd && qEnd !== today))
      ) {
        const err = new Error(
          "Forbidden: Managers are restricted to daily-only financial metrics."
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

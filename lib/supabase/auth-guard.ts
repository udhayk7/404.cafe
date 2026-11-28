import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import type { UserRole } from "@/types/database";

export class AuthorizationError extends Error {
  constructor(message: string = "Unauthorized access.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Server-Side Authorization Guard:
 * Retrieves the currently authenticated user from Supabase SSR and
 * queries their database profile to verify their role on the trusted server.
 *
 * Never relies solely on frontend cookies or client-side claims.
 */
export async function getAuthenticatedStaff() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("id, outlet_id, role, full_name, phone_number")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  const userProfile = profile as {
    id: string;
    outlet_id: string | null;
    role: UserRole;
    full_name: string;
    phone_number: string | null;
  };

  return {
    user,
    profile: userProfile,
    role: userProfile.role,
  };
}

/**
 * Enforces that the active session belongs to one of the specified allowed roles.
 * Throws an AuthorizationError if unauthenticated or role is unauthorized.
 */
export async function requireRole(allowedRoles: UserRole[]) {
  const staff = await getAuthenticatedStaff();

  if (!staff) {
    throw new AuthorizationError("Authentication required.");
  }

  if (!allowedRoles.includes(staff.role)) {
    throw new AuthorizationError(
      `Access denied. Role '${staff.role}' lacks required permissions.`
    );
  }

  return staff;
}

/**
 * Enforces that the active session is a staff member (owner, manager, or kitchen_staff).
 */
export async function requireStaff() {
  return requireRole(["owner", "manager", "kitchen_staff"]);
}

/**
 * Enforces that the active session is management (owner or manager).
 */
export async function requireManagement() {
  return requireRole(["owner", "manager"]);
}

/**
 * Enforces that the active session is the cafe owner.
 */
export async function requireOwner() {
  return requireRole(["owner"]);
}

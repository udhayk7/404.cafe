import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

let _adminClientOverride: any = null;

/**
 * Allows automated test harnesses to inject a mock database client
 * without needing live network access to Supabase.
 */
export function setAdminClientOverride(override: any) {
  _adminClientOverride = override;
}

/**
 * Creates an Administrative Supabase client using the Service Role Key.
 *
 * CRITICAL SECURITY RULES:
 * 1. This client bypasses Row Level Security (RLS).
 * 2. It must STRICTLY be called in server-side environments (Server Actions, Route Handlers, webhooks).
 * 3. Never import this module into client components.
 */
export function createAdminClient() {
  if (_adminClientOverride) {
    return _adminClientOverride;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing Supabase admin environment variables: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for admin operations."
    );
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

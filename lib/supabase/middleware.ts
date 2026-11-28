import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { Database, UserRole } from "@/types/database";

/**
 * Middleware session updater and route guard.
 * Refreshes auth tokens and enforces role-based access control (RBAC).
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If Supabase credentials are not configured yet, allow dev preview without breaking
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder-project")) {
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh auth session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Public customer routes - guest checkout allowed, no auth barrier
  const isCustomerRoute = !path.startsWith("/admin") && !path.startsWith("/kitchen");
  if (isCustomerRoute || path === "/admin/login") {
    return supabaseResponse;
  }

  // Protected Admin & Kitchen Routes
  if (!user) {
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", path);
    return NextResponse.redirect(loginUrl);
  }

  // Query User Profile to verify assigned staff role
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const userProfile = profile as { role?: UserRole } | null;
  const userRole: UserRole = userProfile?.role || "customer";

  // Kitchen routes: accessible by kitchen_staff, manager, owner
  if (path.startsWith("/kitchen")) {
    if (!["owner", "manager", "kitchen_staff"].includes(userRole)) {
      const unauthorizedUrl = new URL("/admin/login?error=unauthorized", request.url);
      return NextResponse.redirect(unauthorizedUrl);
    }
  }

  // Admin routes: accessible only by manager, owner
  if (path.startsWith("/admin")) {
    if (!["owner", "manager"].includes(userRole)) {
      const unauthorizedUrl = new URL("/admin/login?error=unauthorized", request.url);
      return NextResponse.redirect(unauthorizedUrl);
    }
  }

  return supabaseResponse;
}

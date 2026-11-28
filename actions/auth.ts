"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UserRole } from "@/types/database";

export interface AuthResponse {
  error?: string;
  success?: boolean;
}

/**
 * Server Action: Authenticate staff or administrative user.
 * Validates credentials and verifies that the account possesses staff/admin privileges.
 */
export async function signInWithPassword(
  prevState: AuthResponse | null,
  formData: FormData
): Promise<AuthResponse> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const redirectTo = (formData.get("redirectTo") as string) || "/admin";

  if (!email || !password) {
    return { error: "Please provide both email and password." };
  }

  const supabase = await createClient();

  // If running with placeholders, provide a helpful message
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes("placeholder-project")) {
    return {
      error:
        "Supabase credentials are not configured yet. Please configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: error?.message || "Invalid login credentials." };
  }

  // Verify Role in user_profiles
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  const userProfile = profile as { role?: UserRole } | null;
  const role: UserRole = userProfile?.role || "customer";

  if (!["owner", "manager", "kitchen_staff"].includes(role)) {
    await supabase.auth.signOut();
    return {
      error: "Access denied. Your account does not have staff or manager privileges.",
    };
  }

  revalidatePath("/", "layout");
  redirect(role === "kitchen_staff" ? "/kitchen" : redirectTo);
}

/**
 * Server Action: Sign out the current staff/admin session.
 */
export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/admin/login");
}

/**
 * Server Helper: Retrieve the currently authenticated staff user and profile.
 */
export async function getCurrentStaffUser() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return {
    user,
    profile,
  };
}

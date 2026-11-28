"use client";

import { useActionState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, ShieldAlert, ArrowRight, ArrowLeft } from "lucide-react";
import { signInWithPassword, AuthResponse } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/admin";
  const errorParam = searchParams.get("error");

  const [state, formAction, isPending] = useActionState<AuthResponse | null, FormData>(
    signInWithPassword,
    null
  );

  return (
    <div className="w-full max-w-md mx-auto p-4 sm:p-6">
      <div className="mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8B1E1E] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Customer Diner</span>
        </Link>
      </div>

      <div className="rounded-3xl border border-[#8B1E1E]/30 bg-[#FAF4EA] p-6 sm:p-8 shadow-sm">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <BrandLogo variant="header" showTagline={false} />
          <h1 className="font-display font-extrabold text-xl text-[#220707] mt-3">
            Staff &amp; Management Portal
          </h1>
          <p className="text-xs text-[#523A36] mt-1">
            Authorized personnel login for kitchen, inventory, and analytics access.
          </p>
        </div>

        <CheckerboardStrip variant="bold" height="sm" className="mb-6" />

        {/* Error Banners */}
        {errorParam === "unauthorized" && (
          <div className="p-3 mb-4 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Unauthorized access. Please log in with an authorized staff account.</span>
          </div>
        )}

        {state?.error && (
          <div className="p-3 mb-4 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        {/* Login Form */}
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="redirectTo" value={next} />

          <div>
            <label className="block text-xs font-bold text-[#3B1212] mb-1">
              Staff Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8B1E1E] absolute left-3 top-3" />
              <Input
                type="email"
                name="email"
                placeholder="staff@404.cafe"
                required
                className="pl-9 bg-white border-[#8B1E1E]/30 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3B1212] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8B1E1E] absolute left-3 top-3" />
              <Input
                type="password"
                name="password"
                placeholder="••••••••••••"
                required
                className="pl-9 bg-white border-[#8B1E1E]/30 text-xs"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 rounded-xl text-xs font-bold bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] shadow-md transition-all mt-2"
          >
            {isPending ? (
              <span>Authenticating...</span>
            ) : (
              <span className="flex items-center justify-center gap-1.5">
                <span>Sign In to Portal</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#8B1E1E]/20 text-center">
          <p className="text-[11px] text-[#523A36]">
            Customer looking to order?{" "}
            <Link href="/menu" className="font-bold text-[#8B1E1E] underline">
              Browse Menu &amp; Guest Checkout
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDF8F0] py-12">
      <Suspense fallback={<div className="text-xs text-center text-[#523A36]">Loading portal...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}


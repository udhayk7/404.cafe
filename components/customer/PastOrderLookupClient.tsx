"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  ReceiptText,
  Clock,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Trash2,
  Sparkles,
  Phone,
  Hash,
  Link as LinkIcon,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CheckerboardStrip } from "@/components/shared/CheckerboardStrip";
import { formatCurrency } from "@/lib/utils";
import type { RecentOrderStorageItem } from "@/types/orders";

export function PastOrderLookupClient() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"token_phone" | "tracking_token">("token_phone");

  // Dual-factor form state
  const [orderToken, setOrderToken] = useState("");
  const [phone, setPhone] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Direct UUID state
  const [directUuid, setDirectUuid] = useState("");

  // Recent orders state
  const [recentOrders, setRecentOrders] = useState<RecentOrderStorageItem[]>([]);

  // Load recent orders from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("404_cafe_recent_orders");
      if (stored) {
        setRecentOrders(JSON.parse(stored));
      }
    } catch (e) {
      console.warn("Could not read recent orders from localStorage:", e);
    }
  }, []);

  const handleDualLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);

    const cleanToken = orderToken.trim();
    const cleanPhone = phone.replace(/[^0-9]/g, "");

    if (!cleanToken) {
      setLookupError("Please enter your Order Token (e.g. #A-01).");
      return;
    }

    if (cleanPhone.length < 10) {
      setLookupError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setIsSearching(true);

    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderToken: cleanToken,
          phone: cleanPhone,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || !data.tracking_token) {
        setLookupError(
          data.message || "No active order found matching this token and phone number (within past 48 hours)."
        );
        return;
      }

      router.push(`/track/${data.tracking_token}`);
    } catch (err: any) {
      console.error("Lookup error:", err);
      setLookupError("Connection failed. Please check your network and try again.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleDirectUuidLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    let trimmed = directUuid.trim();

    // Extract UUID if full URL was pasted
    const match = trimmed.match(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/);
    if (match) {
      trimmed = match[0];
    }

    if (!trimmed) {
      setLookupError("Please enter or paste a valid tracking token UUID or link.");
      return;
    }

    router.push(`/track/${trimmed}`);
  };

  const clearRecentOrders = () => {
    try {
      localStorage.removeItem("404_cafe_recent_orders");
      setRecentOrders([]);
    } catch {}
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Checkerboard */}
      <div className="w-full">
        <CheckerboardStrip variant="bold" height="md" />
      </div>

      <div className="max-w-md sm:max-w-xl mx-auto px-4 sm:px-6 w-full py-8 flex flex-col gap-6 flex-1 justify-center">
        {/* Title Header */}
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B1E1E] text-[#FDF8F0] font-bold text-[11px] uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#E5A83B]" />
            <span>Order Processing & Customer Tracking</span>
          </div>
          <h1 className="font-script font-bold text-4xl text-[#220707]">
            Track Your Order
          </h1>
          <p className="text-xs text-[#523A36] mt-1 max-w-sm mx-auto">
            View live kitchen preparation status, estimated ready time, and pickup callout token.
          </p>
        </div>

        {/* Section 1: Recent Orders on This Device */}
        {recentOrders.length > 0 && (
          <div className="p-5 rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 shadow-xs space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B1E1E] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Recent Orders on this Device
              </span>
              <button
                onClick={clearRecentOrders}
                className="text-[10px] text-[#523A36] hover:text-[#8B1E1E] flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                Clear
              </button>
            </div>

            <div className="space-y-2">
              {recentOrders.map((ro) => (
                <button
                  key={ro.trackingToken}
                  onClick={() => router.push(`/track/${ro.trackingToken}`)}
                  className="w-full p-3 rounded-2xl bg-[#FDF8F0] border border-[#8B1E1E]/20 hover:border-[#8B1E1E] text-left flex items-center justify-between transition-all group shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-1.5 rounded-xl bg-[#8B1E1E] text-[#FDF8F0] font-mono font-bold text-sm">
                      {ro.orderToken}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#220707]">
                          {formatCurrency(ro.totalAmount)}
                        </span>
                        {ro.status && <StatusBadge status={ro.status} size="sm" />}
                      </div>
                      <span className="text-[10px] text-[#523A36] block mt-0.5">
                        {new Date(ro.createdAt).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}{" "}
                        at{" "}
                        {new Date(ro.createdAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8B1E1E] group-hover:translate-x-1 transition-transform" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Section 2: Lookup Form */}
        <div className="p-6 rounded-3xl bg-[#FAF4EA] border border-[#8B1E1E]/25 shadow-sm space-y-4">
          <div className="flex rounded-xl bg-[#FDF8F0] p-1 border border-[#8B1E1E]/15 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveTab("token_phone");
                setLookupError(null);
              }}
              className={`flex-1 py-1.5 rounded-lg transition-colors ${
                activeTab === "token_phone"
                  ? "bg-[#8B1E1E] text-[#FDF8F0] font-bold shadow-xs"
                  : "text-[#523A36] hover:text-[#220707]"
              }`}
            >
              Order Token + Phone
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("tracking_token");
                setLookupError(null);
              }}
              className={`flex-1 py-1.5 rounded-lg transition-colors ${
                activeTab === "tracking_token"
                  ? "bg-[#8B1E1E] text-[#FDF8F0] font-bold shadow-xs"
                  : "text-[#523A36] hover:text-[#220707]"
              }`}
            >
              Direct Link / UUID
            </button>
          </div>

          {lookupError && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{lookupError}</span>
            </div>
          )}

          {activeTab === "token_phone" && (
            <form onSubmit={handleDualLookup} className="space-y-3">
              <div>
                <label
                  htmlFor="page-lookup-token"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#523A36] mb-1"
                >
                  Order Token (e.g. #A-01)
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 text-[#523A36]/60 absolute left-3 top-3" />
                  <Input
                    id="page-lookup-token"
                    type="text"
                    placeholder="#A-01"
                    value={orderToken}
                    onChange={(e) => setOrderToken(e.target.value.toUpperCase())}
                    className="pl-9 bg-[#FDF8F0] border-[#8B1E1E]/20 text-[#220707] font-mono text-sm h-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="page-lookup-phone"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#523A36] mb-1"
                >
                  10-Digit Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#523A36]/60 absolute left-3 top-3" />
                  <Input
                    id="page-lookup-phone"
                    type="tel"
                    placeholder="9876543210"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-9 bg-[#FDF8F0] border-[#8B1E1E]/20 text-[#220707] font-mono text-sm h-10"
                    required
                  />
                </div>
                <p className="text-[10px] text-[#523A36]/80 mt-1">
                  Dual-factor matching strictly protects customer privacy while letting you track active tickets without requiring account login.
                </p>
              </div>

              <Button
                type="submit"
                disabled={isSearching}
                className="w-full rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] font-bold text-xs h-11 shadow-xs mt-1"
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Searching tickets...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    Find My Order
                  </>
                )}
              </Button>
            </form>
          )}

          {activeTab === "tracking_token" && (
            <form onSubmit={handleDirectUuidLookup} className="space-y-3">
              <div>
                <label
                  htmlFor="page-lookup-uuid"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#523A36] mb-1"
                >
                  Tracking URL or Token UUID
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-[#523A36]/60 absolute left-3 top-3" />
                  <Input
                    id="page-lookup-uuid"
                    type="text"
                    placeholder="Paste link or UUID (e.g. 123e4567-e89b...)"
                    value={directUuid}
                    onChange={(e) => setDirectUuid(e.target.value)}
                    className="pl-9 bg-[#FDF8F0] border-[#8B1E1E]/20 text-[#220707] font-mono text-xs h-10"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full rounded-xl bg-[#8B1E1E] hover:bg-[#701515] text-[#FDF8F0] font-bold text-xs h-11 shadow-xs mt-1"
              >
                <ArrowRight className="w-4 h-4 mr-2" />
                Go to Live Tracker
              </Button>
            </form>
          )}
        </div>

        <div className="text-center pt-2">
          <Button
            asChild
            variant="ghost"
            className="text-xs text-[#8B1E1E] hover:bg-[#8B1E1E]/10"
          >
            <Link href="/menu">
              <Utensils className="w-4 h-4 mr-1.5" />
              Return to Diner Menu
            </Link>
          </Button>
        </div>
      </div>

      {/* Bottom Checkerboard */}
      <div className="w-full mt-auto">
        <CheckerboardStrip variant="bold" height="md" />
      </div>
    </div>
  );
}

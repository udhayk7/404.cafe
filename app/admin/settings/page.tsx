"use client";

import { useState, useEffect } from "react";
import {
  Settings,
  Store,
  Clock,
  Percent,
  Package,
  Users,
  ShieldAlert,
  Save,
  PauseCircle,
  PlayCircle,
  Info,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AdminSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [isOwner, setIsOwner] = useState(true);
  const [userRole, setUserRole] = useState("owner");

  // Real Database Backed Settings State
  const [storeName, setStoreName] = useState("404.cafe");
  const [phone, setPhone] = useState("+91 9778568601");
  const [address, setAddress] = useState("Opposite Al Razi Restaurant, Thiruvalla, Kerala – 689107, India");
  const [isOrderingPaused, setIsOrderingPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [estimatedWaitTime, setEstimatedWaitTime] = useState(15);

  // Tax and Packaging Fee State (DISABLED BY DEFAULT AS PER PROJECT RULES)
  const [isTaxEnabled, setIsTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState("0.00");

  const [isPackagingFeeEnabled, setIsPackagingFeeEnabled] = useState(false);
  const [packagingFeeAmount, setPackagingFeeAmount] = useState("0.00");

  const [minimumOrderValue, setMinimumOrderValue] = useState("0.00");

  const fetchSettings = async () => {
    setIsLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings");
      if (!res.ok) {
        throw new Error(`Failed to load settings (HTTP ${res.status})`);
      }
      const data = await res.json();
      if (data.success) {
        setIsOwner(Boolean(data.isOwner));
        setUserRole(data.role || "owner");

        if (data.settings) {
          setStoreName(data.settings.storeName || "404.cafe Central Outlet");
          setIsOrderingPaused(Boolean(data.settings.isOrderingPaused));
          setPauseReason(data.settings.pauseReason || "");
          setEstimatedWaitTime(data.settings.defaultEstimatedWaitTimeMinutes || 15);
          setIsTaxEnabled(Boolean(data.settings.isTaxEnabled));
          setTaxRate(Number(data.settings.taxPercentage || 0).toFixed(2));
          setIsPackagingFeeEnabled(Boolean(data.settings.isPackagingFeeEnabled));
          setPackagingFeeAmount(Number(data.settings.packagingFeeAmount || 0).toFixed(2));
          setMinimumOrderValue(Number(data.settings.minimumOrderValue || 0).toFixed(2));
        }

        if (data.outlet) {
          if (data.outlet.phoneNumber) setPhone(data.outlet.phoneNumber);
          if (data.outlet.address) setAddress(data.outlet.address);
        }
      }
    } catch (err: any) {
      console.warn("Could not load store settings:", err);
      setFeedback({ type: "error", message: err.message || "Failed to load settings." });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    setIsSaving(true);
    setFeedback(null);

    try {
      const payload = {
        storeName: storeName.trim(),
        phoneNumber: phone.trim(),
        address: address.trim(),
        isOrderingPaused,
        pauseReason: isOrderingPaused ? (pauseReason.trim() || "Kitchen rush pause") : null,
        defaultEstimatedWaitTimeMinutes: Number(estimatedWaitTime) || 15,
        isTaxEnabled,
        taxPercentage: isTaxEnabled ? Number(taxRate) : 0,
        isPackagingFeeEnabled,
        packagingFeeAmount: isPackagingFeeEnabled ? Number(packagingFeeAmount) : 0,
        minimumOrderValue: Number(minimumOrderValue) || 0,
      };

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save settings.");
      }

      setFeedback({ type: "success", message: "Store settings saved successfully." });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: "error", message: err.message || "Failed to save settings." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center">
        <RefreshCw className="w-8 h-8 animate-spin text-diner-burgundy-600 mb-3" />
        <p className="text-xs font-bold text-diner-espresso-700">Loading store settings...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-diner-burgundy-600">
            System Configuration
          </span>
          <h1 className="font-display font-black text-2xl md:text-3xl text-diner-espresso-900 mt-1">
            Store Settings
          </h1>
          <p className="text-xs text-diner-espresso-500">
            Operational toggles, hours, tax policies, and store identity.
          </p>
        </div>

        {isOwner && (
          <Button type="submit" size="sm" disabled={isSaving} className="font-bold text-xs h-9">
            {isSaving ? (
              <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 mr-1.5" />
            )}
            <span>{isSaving ? "Saving..." : "Save Changes"}</span>
          </Button>
        )}
      </div>

      {/* Role Notice */}
      {!isOwner && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            <span className="font-bold">Manager Mode (Read-Only): </span>
            Financial store policies, taxes, packaging fees, and store identity can only be configured by the Cafe Owner.
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
            feedback.type === "success"
              ? "bg-green-50 border-green-200 text-green-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. KITCHEN RUSH & LIVE ORDERING CONTROLS */}
      <div className="p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-diner-cream-200">
          <div>
            <h3 className="font-display font-bold text-base text-diner-espresso-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-diner-burgundy-600" />
              <span>Ordering Status &amp; Kitchen Wait Time</span>
            </h3>
            <p className="text-xs text-diner-espresso-500 mt-0.5">
              Control customer-facing rush messaging and order acceptance in real time.
            </p>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => setIsOrderingPaused(!isOrderingPaused)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                isOrderingPaused
                  ? "bg-red-50 text-red-700 border-red-300"
                  : "bg-green-50 text-green-700 border-green-300"
              }`}
            >
              {isOrderingPaused ? (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>Orders PAUSED</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Store LIVE &amp; Open</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
              Default Estimated Wait Time (Minutes)
            </label>
            <Input
              type="number"
              disabled={!isOwner}
              value={estimatedWaitTime}
              onChange={(e) => setEstimatedWaitTime(parseInt(e.target.value, 10) || 15)}
              className="h-10 text-xs disabled:opacity-60"
            />
          </div>

          {isOrderingPaused && (
            <div>
              <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
                Pause Notice to Customers
              </label>
              <Input
                type="text"
                disabled={!isOwner}
                placeholder="Kitchen experiencing high ticket volume. Orders resume shortly."
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                className="h-10 text-xs disabled:opacity-60"
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. TAX POLICIES (DISABLED BY DEFAULT AS PER RULE 6) */}
      <div className="p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <div className="flex items-center justify-between gap-4 mb-3 pb-3 border-b border-diner-cream-200">
          <div>
            <h3 className="font-display font-bold text-base text-diner-espresso-900 flex items-center gap-2">
              <Percent className="w-4 h-4 text-diner-burgundy-600" />
              <span>Goods &amp; Services Tax (GST) Policy</span>
            </h3>
            <p className="text-xs text-diner-espresso-500 mt-0.5">
              Decoupled from base menu prices. Kept disabled by default until approved by owner.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={isTaxEnabled}
              onChange={(e) => setIsTaxEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-diner-burgundy-600" />
            <span className="ml-2 text-xs font-bold text-diner-espresso-800">
              {isTaxEnabled ? "Enabled" : "Disabled (Default)"}
            </span>
          </label>
        </div>

        <div className="p-3 rounded-xl bg-diner-cream-50 border border-diner-cream-300 mb-4 text-xs text-diner-espresso-600 flex items-start gap-2">
          <Info className="w-4 h-4 text-diner-burgundy-600 shrink-0 mt-0.5" />
          <p>
            <strong>Rule Compliance:</strong> No tax (e.g. 5% GST) is collected from customers by default. When enabled by the owner, the applicable percentage is calculated at checkout and immutably recorded in order snapshots.
          </p>
        </div>

        <div className="max-w-xs">
          <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
            Configurable Tax Percentage (%)
          </label>
          <Input
            type="number"
            disabled={!isTaxEnabled || !isOwner}
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
            className="h-10 text-xs disabled:opacity-50"
            placeholder="0.00"
          />
        </div>
      </div>

      {/* 3. PACKAGING FEE (DISABLED BY DEFAULT) */}
      <div className="p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <div className="flex items-center justify-between gap-4 mb-3 pb-3 border-b border-diner-cream-200">
          <div>
            <h3 className="font-display font-bold text-base text-diner-espresso-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-diner-burgundy-600" />
              <span>Optional Packaging Fee</span>
            </h3>
            <p className="text-xs text-diner-espresso-500 mt-0.5">
              Optional fee for takeout containers. Disabled by default until approved by owner.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={isPackagingFeeEnabled}
              onChange={(e) => setIsPackagingFeeEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-diner-burgundy-600" />
            <span className="ml-2 text-xs font-bold text-diner-espresso-800">
              {isPackagingFeeEnabled ? "Enabled" : "Disabled (Default)"}
            </span>
          </label>
        </div>

        <div className="max-w-xs">
          <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
            Packaging Fee Amount (₹)
          </label>
          <Input
            type="number"
            disabled={!isPackagingFeeEnabled || !isOwner}
            value={packagingFeeAmount}
            onChange={(e) => setPackagingFeeAmount(e.target.value)}
            className="h-10 text-xs disabled:opacity-50"
            placeholder="0.00"
          />
        </div>
      </div>

      {/* 4. STORE OUTLET CONTACT */}
      <div className="p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm space-y-4">
        <h3 className="font-display font-bold text-base text-diner-espresso-900 flex items-center gap-2 pb-3 border-b border-diner-cream-200">
          <Store className="w-4 h-4 text-diner-burgundy-600" />
          <span>Outlet &amp; Location Profile</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
              Store Brand Name
            </label>
            <Input
              disabled={!isOwner}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="h-10 text-xs disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
              Contact Helpline Phone
            </label>
            <Input
              disabled={!isOwner}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 text-xs disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-diner-espresso-700 mb-1">
              Physical Cafe Address
            </label>
            <Input
              disabled={!isOwner}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-10 text-xs disabled:opacity-60"
            />
          </div>
        </div>
      </div>

      {/* 5. ROLE-BASED ACCESS NOTICE */}
      <div className="p-5 rounded-2xl bg-white border border-diner-cream-300 shadow-diner-sm">
        <h3 className="font-display font-bold text-base text-diner-espresso-900 flex items-center gap-2 pb-3 border-b border-diner-cream-200 mb-3">
          <Users className="w-4 h-4 text-diner-burgundy-600" />
          <span>Role Governance &amp; Security Protocol</span>
        </h3>

        <div className="p-3.5 rounded-xl bg-diner-cream-50 border border-diner-cream-200 text-xs text-diner-espresso-600 space-y-2">
          <p className="font-semibold text-diner-espresso-800">
            Current Active Session: <span className="uppercase text-diner-burgundy-700 font-bold">{userRole}</span>
          </p>
          <p>
            • <strong>Owner:</strong> Full administrative rights across financials, COGS, tax percentages, packaging fees, operating expenses, and menu pricing.
          </p>
          <p>
            • <strong>Manager:</strong> Daily operational management (orders, stock receipts/wastage, category metadata, and product availability toggling). Barred from pricing changes, financial summaries, expense deletions, and tax settings.
          </p>
        </div>
      </div>
    </form>
  );
}

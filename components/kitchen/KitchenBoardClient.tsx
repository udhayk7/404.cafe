"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Bell,
  CheckCircle2,
  ChefHat,
  Flame,
  Volume2,
  AlertCircle,
  RefreshCw,
  Search,
} from "lucide-react";
import { KitchenHeader } from "@/components/kitchen/KitchenHeader";
import { KitchenSummaryBar } from "@/components/kitchen/KitchenSummaryBar";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { kitchenAudio } from "@/lib/kitchen/audio";
import { createClient } from "@/lib/supabase/client";
import type { KitchenOrder, KitchenSummaryCounts, KitchenSettings } from "@/types/kitchen";

interface KitchenBoardClientProps {
  initialOrders: KitchenOrder[];
  initialCounts: KitchenSummaryCounts;
  initialSettings: KitchenSettings | null;
  outletName: string;
  outletId: string;
  staffName: string;
  staffRole: string;
}

export function KitchenBoardClient({
  initialOrders,
  initialCounts,
  initialSettings,
  outletName,
  outletId,
  staffName,
  staffRole,
}: KitchenBoardClientProps) {
  const [orders, setOrders] = useState<KitchenOrder[]>(initialOrders);
  const [counts, setCounts] = useState<KitchenSummaryCounts>(initialCounts);
  const [settings, setSettings] = useState<KitchenSettings | null>(initialSettings);
  const [view, setView] = useState<"active" | "completed">("active");
  const [columnFilter, setColumnFilter] = useState<string | null>(null);
  const [completedSearch, setCompletedSearch] = useState<string>("");
  const [isRealtimeConnected, setIsRealtimeConnected] = useState<boolean>(true);
  const [audioBannerVisible, setAudioBannerVisible] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Track already seen placed order IDs to prevent duplicate sound chimes
  const seenPlacedIdsRef = useRef<Set<string>>(
    new Set(initialOrders.filter((o) => o.status === "placed").map((o) => o.id))
  );

  // Authoritative server fetch
  const fetchOrdersAuthoritative = useCallback(async (targetView: "active" | "completed" = view) => {
    try {
      setIsRefreshing(true);
      const res = await fetch(`/api/kitchen/orders?view=${targetView}&outletId=${outletId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data.success) {
        const fetchedOrders: KitchenOrder[] = data.orders || [];
        setOrders(fetchedOrders);
        if (data.counts) {
          setCounts(data.counts);
        }

        // Detect newly arrived 'placed' orders for audio chime
        const newlyPlaced = fetchedOrders.filter(
          (o) => o.status === "placed" && !seenPlacedIdsRef.current.has(o.id)
        );

        if (newlyPlaced.length > 0) {
          // Add to seen set
          newlyPlaced.forEach((o) => seenPlacedIdsRef.current.add(o.id));
          // Play synthesized two-tone diner chime
          kitchenAudio.playNewOrderChime();
        }

        setErrorNotice(null);
      }
    } catch (err: unknown) {
      console.warn("Kitchen background refresh failed:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [outletId, view]);

  // Set up Supabase Realtime subscription + defensive fallback polling
  useEffect(() => {
    let supabaseClient: ReturnType<typeof createClient> | null = null;
    let channel: any = null;

    try {
      supabaseClient = createClient();
      channel = supabaseClient
        .channel(`kitchen-orders-${outletId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "orders",
            filter: `outlet_id=eq.${outletId}`,
          },
          () => {
            fetchOrdersAuthoritative(view);
          }
        )
        .subscribe((status: string) => {
          setIsRealtimeConnected(status === "SUBSCRIBED");
        });
    } catch (err) {
      console.warn("Could not initialize Supabase Realtime:", err);
      setIsRealtimeConnected(false);
    }

    // Fallback polling interval: 8 seconds
    const pollInterval = setInterval(() => {
      fetchOrdersAuthoritative(view);
    }, 8000);

    const handleOnline = () => {
      setIsRealtimeConnected(true);
      fetchOrdersAuthoritative(view);
    };
    const handleOffline = () => {
      setIsRealtimeConnected(false);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (channel && supabaseClient) {
        supabaseClient.removeChannel(channel);
      }
    };
  }, [outletId, view, fetchOrdersAuthoritative]);

  // Advance order status handler
  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    try {
      const res = await fetch(`/api/kitchen/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update order status.");
      }

      // Re-fetch authoritative orders immediately
      await fetchOrdersAuthoritative(view);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Transition failed";
      setErrorNotice(msg);
      setTimeout(() => setErrorNotice(null), 5000);
      throw err;
    }
  };

  // Update kitchen settings (rush mode, wait overrides)
  const handleUpdateSettings = async (updated: Partial<KitchenSettings>) => {
    try {
      const res = await fetch("/api/kitchen/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update store settings.");
      }

      setSettings(data.settings);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Settings update failed";
      setErrorNotice(msg);
      setTimeout(() => setErrorNotice(null), 5000);
      throw err;
    }
  };

  const handleUnlockAudio = async () => {
    await kitchenAudio.unlock();
    kitchenAudio.playNewOrderChime();
    setAudioBannerVisible(false);
  };

  // Filter orders for active view
  const placedOrders = orders.filter((o) => o.status === "placed");
  const acceptedOrders = orders.filter((o) => o.status === "accepted");
  const preparingOrders = orders.filter((o) => o.status === "preparing");
  const readyOrders = orders.filter((o) => o.status === "ready");

  // Completed orders filter
  const completedOrders = orders.filter((o) => {
    if (o.status !== "completed") return false;
    if (!completedSearch) return true;
    const q = completedSearch.toLowerCase();
    return (
      o.orderToken.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      (o.customerPhone && o.customerPhone.includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-diner-cream-100 flex flex-col font-sans">
      {/* Sticky Kitchen Station Header */}
      <KitchenHeader
        activeOrderCount={counts.totalActive}
        outletName={outletName}
        staffName={staffName}
        staffRole={staffRole}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        isRealtimeConnected={isRealtimeConnected}
      />

      <main className="flex-1 p-3 sm:p-5 md:p-6 max-w-[1700px] w-full mx-auto space-y-4 sm:space-y-6">
        {/* Audio Unlock Callout (User Gesture Banner to satisfy browser autoplay policies) */}
        {audioBannerVisible && (
          <div className="p-3 sm:p-4 rounded-2xl bg-diner-espresso-900 border border-diner-espresso-800 text-diner-cream-50 flex items-center justify-between gap-3 shadow-diner-sm animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-diner-burgundy-900 text-diner-mustard-400">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs sm:text-sm text-diner-cream-50 block">
                  Audio Alert Chime Ready
                </span>
                <span className="text-[11px] sm:text-xs text-diner-cream-300">
                  Click to test &amp; enable the two-tone bell chime for incoming orders.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleUnlockAudio}
              className="px-3.5 py-2 rounded-xl bg-diner-mustard-500 hover:bg-diner-mustard-600 text-diner-espresso-950 font-black text-xs uppercase tracking-wider shrink-0 transition-colors"
            >
              Enable Sound
            </button>
          </div>
        )}

        {/* Temporary Error Notice */}
        {errorNotice && (
          <div className="p-3.5 rounded-2xl bg-red-100 border border-red-300 text-red-900 text-xs flex items-center gap-2 animate-in slide-in-from-top-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span className="font-bold">{errorNotice}</span>
          </div>
        )}

        {/* Tactile Operational Summary Bar */}
        <KitchenSummaryBar
          counts={counts}
          currentView={view}
          onSelectView={(v) => {
            setView(v);
            fetchOrdersAuthoritative(v);
          }}
          selectedColumnFilter={columnFilter}
          onSelectColumnFilter={setColumnFilter}
        />

        {/* VIEW 1: ACTIVE 4-COLUMN KANBAN BOARD */}
        {view === "active" && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 items-start">
            {/* COLUMN 1: INCOMING / NEW ORDERS (placed) */}
            {(!columnFilter || columnFilter === "placed") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-xs">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-200 text-amber-900">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-black text-sm text-amber-950 leading-none">
                        1. Incoming Tickets
                      </h2>
                      <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                        Awaiting Acceptance
                      </span>
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-amber-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    {placedOrders.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {placedOrders.length > 0 ? (
                    placedOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        onAdvanceStatus={handleAdvanceStatus}
                      />
                    ))
                  ) : (
                    <div className="p-8 text-center rounded-3xl border-2 border-dashed border-diner-cream-300 bg-white/70 text-xs font-medium text-diner-espresso-400">
                      No incoming tickets awaiting acceptance
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* COLUMN 2: ACCEPTED / QUEUED (accepted) */}
            {(!columnFilter || columnFilter === "accepted") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50 border-2 border-blue-300 shadow-xs">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-200 text-blue-900">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-black text-sm text-blue-950 leading-none">
                        2. Queued for Grill
                      </h2>
                      <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">
                        Ready to Start Prep
                      </span>
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    {acceptedOrders.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {acceptedOrders.length > 0 ? (
                    acceptedOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        onAdvanceStatus={handleAdvanceStatus}
                      />
                    ))
                  ) : (
                    <div className="p-8 text-center rounded-3xl border-2 border-dashed border-diner-cream-300 bg-white/70 text-xs font-medium text-diner-espresso-400">
                      Grill queue clear
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* COLUMN 3: ON FLAT-TOP / PREPARING (preparing) */}
            {(!columnFilter || columnFilter === "preparing") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-orange-50 border-2 border-orange-300 shadow-xs">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-orange-200 text-orange-900">
                      <ChefHat className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-black text-sm text-orange-950 leading-none">
                        3. On Flat-Top
                      </h2>
                      <span className="text-[10px] font-bold text-orange-700 uppercase tracking-wider">
                        Cooking &amp; Assembling
                      </span>
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-orange-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    {preparingOrders.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {preparingOrders.length > 0 ? (
                    preparingOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        onAdvanceStatus={handleAdvanceStatus}
                      />
                    ))
                  ) : (
                    <div className="p-8 text-center rounded-3xl border-2 border-dashed border-diner-cream-300 bg-white/70 text-xs font-medium text-diner-espresso-400">
                      Flat-top grills idle
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* COLUMN 4: READY FOR PICKUP (ready) */}
            {(!columnFilter || columnFilter === "ready") && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-green-50 border-2 border-green-300 shadow-xs">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-green-200 text-green-900">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-black text-sm text-green-950 leading-none">
                        4. Counter Callout
                      </h2>
                      <span className="text-[10px] font-bold text-green-700 uppercase tracking-wider">
                        Ready for Handover
                      </span>
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-green-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                    {readyOrders.length}
                  </span>
                </div>

                <div className="space-y-4">
                  {readyOrders.length > 0 ? (
                    readyOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        onAdvanceStatus={handleAdvanceStatus}
                      />
                    ))
                  ) : (
                    <div className="p-8 text-center rounded-3xl border-2 border-dashed border-diner-cream-300 bg-white/70 text-xs font-medium text-diner-espresso-400">
                      No orders awaiting counter pickup
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: COMPLETED ORDERS TODAY */}
        {view === "completed" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border-2 border-diner-cream-300 shadow-diner-sm">
              <div>
                <h2 className="font-display font-black text-lg text-diner-espresso-950">
                  Completed Orders (Today)
                </h2>
                <p className="text-xs text-diner-espresso-600">
                  History of orders handed over to customers today for dispute resolution and review.
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-diner-espresso-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search token, name, phone..."
                  value={completedSearch}
                  onChange={(e) => setCompletedSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-diner-cream-300 bg-diner-cream-50 focus:outline-none focus:ring-2 focus:ring-diner-burgundy-600 font-medium"
                />
              </div>
            </div>

            {completedOrders.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {completedOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-3xl bg-white border-2 border-diner-cream-300 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-diner-cream-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-black text-2xl text-diner-espresso-900">
                          {order.orderToken}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-diner-cream-200 text-diner-espresso-800">
                          {order.orderType}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-green-800 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
                        Completed
                      </span>
                    </div>

                    <div className="text-xs space-y-1">
                      <div className="font-bold text-diner-espresso-900">
                        {order.customerName}
                      </div>
                      {order.completedAt && (
                        <div className="text-[11px] text-diner-espresso-500">
                          Completed at: {new Date(order.completedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-diner-espresso-700 divide-y divide-diner-cream-100">
                      {order.items.map((it) => (
                        <div key={it.id} className="py-1 flex justify-between">
                          <span>
                            {it.quantity}x {it.productName} ({it.variantName})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center rounded-3xl border-2 border-dashed border-diner-cream-300 bg-white/70 text-xs font-medium text-diner-espresso-400">
                No completed orders match your search criteria.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

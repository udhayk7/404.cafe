"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Volume2,
  VolumeX,
  PauseCircle,
  PlayCircle,
  ArrowLeft,
  LogOut,
  Clock,
  UserCheck,
  Radio,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { signOutAction } from "@/actions/auth";
import { KitchenRushModal } from "@/components/kitchen/KitchenRushModal";
import { kitchenAudio } from "@/lib/kitchen/audio";
import type { KitchenSettings } from "@/types/kitchen";

interface KitchenHeaderProps {
  activeOrderCount: number;
  outletName?: string;
  staffName?: string;
  staffRole?: string;
  settings: KitchenSettings | null;
  onUpdateSettings?: (updated: Partial<KitchenSettings>) => Promise<void>;
  isRealtimeConnected?: boolean;
}

export function KitchenHeader({
  activeOrderCount,
  outletName = "Central Diner",
  staffName = "Kitchen Staff",
  staffRole = "kitchen_staff",
  settings,
  onUpdateSettings,
  isRealtimeConnected = true,
}: KitchenHeaderProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [isRushModalOpen, setIsRushModalOpen] = useState(false);

  // Live Digital Clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    kitchenAudio.setEnabled(nextState);
    if (nextState) {
      kitchenAudio.unlock().then(() => {
        kitchenAudio.playNewOrderChime();
      });
    }
  };

  const isPaused = settings?.isOrderingPaused || false;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#1A0B09] text-diner-cream-50 border-b border-[#3D2521] px-3 sm:px-5 md:px-6 h-16 flex items-center justify-between">
        {/* Left: Branding & Outlet Info */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/admin"
            className="p-1.5 rounded-xl bg-[#2A1A17] hover:bg-[#3D2521] text-diner-cream-300 border border-[#4A2D28] transition-colors"
            title="Switch to Management Portal"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <BrandLogo variant="footer" href="/kitchen" />

          <div className="hidden lg:flex items-center gap-2 border-l border-[#3D2521] pl-3 ml-1">
            <span className="px-2 py-0.5 rounded-lg bg-[#8B1E1E] text-diner-mustard-400 font-extrabold text-[11px] uppercase tracking-wider border border-[#A62424]">
              KDS Station
            </span>
            <span className="text-xs font-semibold text-diner-cream-300">
              {outletName}
            </span>
          </div>
        </div>

        {/* Center: Live Station Clock & Realtime Status */}
        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#2A1A17] border border-[#3D2521] text-xs font-mono font-bold text-diner-mustard-400">
            <Clock className="w-3.5 h-3.5 text-diner-mustard-500" />
            <span>{currentTime || "--:--:--"}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold ${
              isRealtimeConnected
                ? "bg-green-950/60 text-green-300 border-green-800"
                : "bg-amber-950/60 text-amber-300 border-amber-800"
            }`}
            title={isRealtimeConnected ? "Realtime sync active" : "Polling fallback mode"}
          >
            <Radio className={`w-3 h-3 ${isRealtimeConnected ? "animate-pulse text-green-400" : "text-amber-400"}`} />
            <span className="hidden xl:inline">{isRealtimeConnected ? "Live Realtime" : "Auto-Polling"}</span>
          </div>
        </div>

        {/* Right: Operational Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Active Ticket Counter */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#2A1A17] border border-[#3D2521] text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            <span className="font-extrabold text-diner-cream-50">
              {activeOrderCount} <span className="hidden sm:inline">Active</span>
            </span>
          </div>

          {/* Kitchen Rush / Store Pause Button */}
          <button
            type="button"
            onClick={() => setIsRushModalOpen(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
              isPaused
                ? "bg-red-950 text-red-300 border-red-700 animate-pulse"
                : "bg-[#2A1A17] hover:bg-[#3D2521] text-diner-cream-200 border-[#4A2D28]"
            }`}
            title="Configure Rush Mode & Pause Online Orders"
          >
            {isPaused ? (
              <>
                <PauseCircle className="w-4 h-4 text-red-400" />
                <span className="hidden sm:inline">Store Paused</span>
              </>
            ) : (
              <>
                <PlayCircle className="w-4 h-4 text-green-400" />
                <span className="hidden sm:inline">Rush Normal</span>
              </>
            )}
          </button>

          {/* Audio Chime Toggle */}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`p-2 rounded-xl transition-colors border ${
              soundEnabled
                ? "bg-[#2A1A17] hover:bg-[#3D2521] text-diner-mustard-400 border-[#4A2D28]"
                : "bg-red-950/50 hover:bg-red-950 text-red-400 border-red-800"
            }`}
            title={soundEnabled ? "Mute order sound chime" : "Unmute order sound chime"}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          {/* Staff Profile Badge */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#2A1A17] border border-[#3D2521] text-xs">
            <UserCheck className="w-3.5 h-3.5 text-diner-mustard-400" />
            <span className="font-medium text-diner-cream-200 truncate max-w-[120px]">
              {staffName}
            </span>
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-[#8B1E1E] text-diner-cream-100">
              {staffRole === "kitchen_staff" ? "Cook" : staffRole}
            </span>
          </div>

          {/* Logout Form */}
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign Out of Kitchen Display"
              aria-label="Sign Out"
              className="p-2 rounded-xl bg-[#2A1A17] hover:bg-red-950 text-diner-cream-200 hover:text-red-300 border border-[#4A2D28] transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      </header>

      {/* Rush & Pause Modal */}
      {onUpdateSettings && (
        <KitchenRushModal
          isOpen={isRushModalOpen}
          onClose={() => setIsRushModalOpen(false)}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
        />
      )}
    </>
  );
}

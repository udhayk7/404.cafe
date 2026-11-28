"use client";

import { useState } from "react";
import { PauseCircle, PlayCircle, Clock, X, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { KitchenSettings } from "@/types/kitchen";

interface KitchenRushModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: KitchenSettings | null;
  onUpdateSettings: (updated: Partial<KitchenSettings>) => Promise<void>;
}

export function KitchenRushModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
}: KitchenRushModalProps) {
  const [selectedDuration, setSelectedDuration] = useState<number | null>(30);
  const [reason, setReason] = useState<string>("Kitchen Rush — Flat-top grill at peak capacity");
  const [selectedWaitOverride, setSelectedWaitOverride] = useState<number | null>(
    settings?.currentWaitTimeOverrideMinutes || null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isPaused = settings?.isOrderingPaused || false;

  const handleTogglePause = async (pause: boolean) => {
    setIsSubmitting(true);
    try {
      if (pause) {
        await onUpdateSettings({
          isOrderingPaused: true,
          pauseReason: reason,
          autoResumeAt: selectedDuration
            ? new Date(Date.now() + selectedDuration * 60000).toISOString()
            : null,
        });
      } else {
        await onUpdateSettings({
          isOrderingPaused: false,
          pauseReason: null,
          autoResumeAt: null,
        });
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateWaitOverride = async (minutes: number | null) => {
    setIsSubmitting(true);
    try {
      setSelectedWaitOverride(minutes);
      await onUpdateSettings({
        currentWaitTimeOverrideMinutes: minutes,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-3xl border-2 border-diner-cream-300 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-diner-espresso-950 text-diner-cream-50 flex items-center justify-between border-b border-diner-espresso-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-diner-burgundy-900 border border-diner-burgundy-700">
              <AlertTriangle className="w-5 h-5 text-diner-mustard-400" />
            </div>
            <div>
              <h2 className="font-display font-black text-lg text-diner-cream-50">
                Kitchen Rush &amp; Capacity Controls
              </h2>
              <p className="text-xs text-diner-cream-300">
                Instantly pause incoming orders or adjust customer wait times.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-diner-cream-300 hover:text-white hover:bg-diner-espresso-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Section 1: Ordering Pause / Rush Toggle */}
          <div className="p-4 rounded-2xl bg-diner-cream-50 border border-diner-cream-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-diner-espresso-500 uppercase tracking-wider block">
                  Online Ordering Gate
                </span>
                <span className="font-display font-black text-base text-diner-espresso-950">
                  {isPaused ? "Store Currently Paused" : "Store Accepting Orders"}
                </span>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                  isPaused
                    ? "bg-red-100 text-red-800 border-red-300 animate-pulse"
                    : "bg-green-100 text-green-800 border-green-300"
                }`}
              >
                {isPaused ? "PAUSED" : "ACTIVE"}
              </span>
            </div>

            {isPaused ? (
              <div className="space-y-3">
                <p className="text-xs text-diner-espresso-700 bg-red-50 p-3 rounded-xl border border-red-200 font-medium">
                  <strong>Current Reason:</strong> {settings?.pauseReason || "Kitchen rush in progress."}
                  {settings?.autoResumeAt && (
                    <span className="block mt-1 text-red-700 font-bold">
                      Auto-resumes at: {new Date(settings.autoResumeAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </p>
                <Button
                  type="button"
                  onClick={() => handleTogglePause(false)}
                  disabled={isSubmitting}
                  className="w-full py-3 bg-green-700 hover:bg-green-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-diner-sm flex items-center justify-center gap-2"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Accepting Customer Orders</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-diner-espresso-700 mb-1.5">
                    Pause Duration:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 60, null].map((mins, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedDuration(mins)}
                        className={`py-2 px-1 text-xs font-bold rounded-xl border transition-all ${
                          selectedDuration === mins
                            ? "bg-diner-burgundy-600 text-white border-diner-burgundy-700 shadow-sm"
                            : "bg-white text-diner-espresso-800 border-diner-cream-300 hover:bg-diner-cream-100"
                        }`}
                      >
                        {mins ? `${mins} min` : "Indefinite"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-diner-espresso-700 mb-1.5">
                    Customer Banner Message:
                  </label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full text-xs font-medium p-2.5 rounded-xl border border-diner-cream-300 bg-white text-diner-espresso-900 focus:outline-none focus:ring-2 focus:ring-diner-burgundy-600"
                  >
                    <option value="Kitchen Rush — Flat-top grill at peak capacity">
                      Kitchen Rush — Flat-top grill at peak capacity
                    </option>
                    <option value="Restocking fresh patties &amp; diner buns">
                      Restocking fresh patties &amp; diner buns
                    </option>
                    <option value="Temporary equipment cool-down">
                      Temporary equipment cool-down
                    </option>
                    <option value="Shift changeover in progress">
                      Shift changeover in progress
                    </option>
                  </select>
                </div>

                <Button
                  type="button"
                  onClick={() => handleTogglePause(true)}
                  disabled={isSubmitting}
                  className="w-full py-3 bg-red-700 hover:bg-red-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-diner-sm flex items-center justify-center gap-2"
                >
                  <PauseCircle className="w-4 h-4" />
                  <span>Pause Incoming Orders Now</span>
                </Button>
              </div>
            )}
          </div>

          {/* Section 2: Wait Time Buffer Overrides */}
          <div className="p-4 rounded-2xl bg-diner-cream-50 border border-diner-cream-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-diner-espresso-500 uppercase tracking-wider block">
                  Kitchen Prep Time Buffer
                </span>
                <span className="font-display font-black text-sm text-diner-espresso-950">
                  {selectedWaitOverride ? `Override: ~${selectedWaitOverride} mins` : "Standard Buffer (~15 mins)"}
                </span>
              </div>
              <Clock className="w-4 h-4 text-diner-burgundy-600" />
            </div>

            <p className="text-[11px] text-diner-espresso-600">
              Select an override to adjust estimated ready times displayed to newly checking-out customers.
            </p>

            <div className="grid grid-cols-4 gap-2">
              {[null, 20, 25, 30].map((overrideMins, idx) => {
                const isSelected = selectedWaitOverride === overrideMins;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleUpdateWaitOverride(overrideMins)}
                    disabled={isSubmitting}
                    className={`py-2 px-1 text-xs font-bold rounded-xl border transition-all ${
                      isSelected
                        ? "bg-diner-mustard-500 text-diner-espresso-950 border-diner-mustard-600 font-extrabold shadow-sm"
                        : "bg-white text-diner-espresso-800 border-diner-cream-300 hover:bg-diner-cream-100"
                    }`}
                  >
                    {overrideMins ? `~${overrideMins}m` : "Normal (15m)"}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-diner-cream-100 border-t border-diner-cream-200 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl text-xs font-bold px-5"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

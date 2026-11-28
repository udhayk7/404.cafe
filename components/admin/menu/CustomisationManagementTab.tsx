"use client";

import { useState } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Sliders,
  PlusCircle,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import type {
  MenuCustomisationGroupAdmin,
  MenuCustomisationOptionAdmin,
} from "@/types/menu";

interface CustomisationManagementTabProps {
  groups: MenuCustomisationGroupAdmin[];
  isLoading: boolean;
  onRefresh: () => void;
  onAddGroup: () => void;
  onEditGroup: (group: MenuCustomisationGroupAdmin) => void;
  onDeleteGroup: (group: MenuCustomisationGroupAdmin) => void;
  onAddOption: (group: MenuCustomisationGroupAdmin) => void;
  onEditOption: (
    group: MenuCustomisationGroupAdmin,
    option: MenuCustomisationOptionAdmin
  ) => void;
  onDeleteOption: (
    group: MenuCustomisationGroupAdmin,
    option: MenuCustomisationOptionAdmin
  ) => void;
  onToggleOptionAvailable: (
    option: MenuCustomisationOptionAdmin
  ) => Promise<void>;
  currentRole: "owner" | "manager";
}

export function CustomisationManagementTab({
  groups,
  isLoading,
  onRefresh,
  onAddGroup,
  onEditGroup,
  onDeleteGroup,
  onAddOption,
  onEditOption,
  onDeleteOption,
  onToggleOptionAvailable,
  currentRole,
}: CustomisationManagementTabProps) {
  const [togglingOptionId, setTogglingOptionId] = useState<string | null>(null);

  async function handleToggle(option: MenuCustomisationOptionAdmin) {
    setTogglingOptionId(option.id);
    try {
      await onToggleOptionAvailable(option);
    } finally {
      setTogglingOptionId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-diner-cream-300 shadow-diner-sm">
        <div>
          <h3 className="font-display font-black text-base text-diner-espresso-900">
            Customisation Groups & Options
          </h3>
          <p className="text-xs text-diner-espresso-500">
            Manage add-ons, exclusions, toppings, and choice constraints (min/max selections)
          </p>
        </div>

        <Button
          type="button"
          onClick={onAddGroup}
          className="text-xs font-bold bg-diner-burgundy-600 hover:bg-diner-burgundy-700 text-white shrink-0"
        >
          <Plus className="w-3.5 h-3.5 mr-1.5" />
          Add Customisation Group
        </Button>
      </div>

      {/* Groups List */}
      {isLoading ? (
        <div className="py-12 text-center text-diner-espresso-400 bg-white rounded-2xl border border-diner-cream-300">
          Loading customisation groups...
        </div>
      ) : groups.length === 0 ? (
        <div className="py-12 text-center text-diner-espresso-400 bg-white rounded-2xl border border-diner-cream-300">
          No customisation groups configured yet. Click &quot;Add Customisation Group&quot; to create one.
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const options = group.options || [];

            return (
              <div
                key={group.id}
                className="bg-white rounded-2xl border border-diner-cream-300 shadow-diner-sm overflow-hidden"
              >
                {/* Group Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-diner-cream-50/70 border-b border-diner-cream-300">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-display font-black text-sm text-diner-espresso-900">
                        {group.name}
                      </h4>
                      {group.isRequired ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Required
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-600 border border-neutral-300">
                          Optional
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-diner-espresso-600 bg-diner-cream-200/60 px-2 py-0.5 rounded-md">
                        Min: {group.minSelection} · Max: {group.maxSelection}
                      </span>
                    </div>
                    {group.description && (
                      <p className="text-xs text-diner-espresso-500">
                        {group.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onAddOption(group)}
                      className="h-8 text-xs font-bold bg-diner-espresso-900 hover:bg-diner-espresso-800 text-white"
                    >
                      <PlusCircle className="w-3.5 h-3.5 mr-1" />
                      Add Option
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onEditGroup(group)}
                      className="h-8 text-xs font-bold"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onDeleteGroup(group)}
                      className="h-8 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Options Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-diner-cream-200 bg-diner-cream-50/30 text-diner-espresso-400 font-bold uppercase text-[10px]">
                        <th className="py-2.5 px-4 w-12 text-center">Order</th>
                        <th className="py-2.5 px-4">Option Name</th>
                        <th className="py-2.5 px-4">Price Delta</th>
                        <th className="py-2.5 px-4">Default Selection</th>
                        <th className="py-2.5 px-4">Availability</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-diner-cream-200">
                      {options.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-4 text-center text-diner-espresso-400 italic"
                          >
                            No options in this group. Click &quot;Add Option&quot; to add one.
                          </td>
                        </tr>
                      ) : (
                        options.map((opt) => (
                          <tr
                            key={opt.id}
                            className="hover:bg-diner-cream-50/40 transition-colors"
                          >
                            <td className="py-2.5 px-4 text-center font-mono text-diner-espresso-500 font-semibold">
                              #{opt.displayOrder}
                            </td>
                            <td className="py-2.5 px-4 font-bold text-diner-espresso-900">
                              {opt.name}
                            </td>
                            <td className="py-2.5 px-4 font-display font-bold text-diner-espresso-900">
                              {opt.priceDelta > 0
                                ? `+${formatCurrency(opt.priceDelta)}`
                                : "Free (+₹0)"}
                            </td>
                            <td className="py-2.5 px-4">
                              {opt.isDefault ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-diner-burgundy-50 text-diner-burgundy-800 border border-diner-burgundy-200">
                                  Default
                                </span>
                              ) : (
                                <span className="text-diner-espresso-400">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4">
                              <button
                                type="button"
                                onClick={() => handleToggle(opt)}
                                disabled={togglingOptionId === opt.id}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                  opt.isAvailable
                                    ? "bg-green-50 text-green-800 border-green-300"
                                    : "bg-neutral-100 text-neutral-600 border-neutral-300"
                                }`}
                              >
                                {opt.isAvailable ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-green-600" />
                                    In Stock
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3 h-3 text-neutral-500" />
                                    Sold Out
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onEditOption(group, opt)}
                                  className="h-7 px-2 text-diner-espresso-600 hover:text-diner-burgundy-700"
                                  title="Edit Option"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onDeleteOption(group, opt)}
                                  className="h-7 px-2 text-diner-espresso-600 hover:text-red-700"
                                  title="Delete Option"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

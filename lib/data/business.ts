// ============================================================================
// 404.cafe — Centralized Database-Backed Business Information Loader
// Module: lib/data/business.ts
// ============================================================================

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/utils";

export interface OperatingDaySchedule {
  open: string | null;
  close: string | null;
  closed?: boolean;
}

export type OperatingHoursMap = Record<string, OperatingDaySchedule>;

export interface BusinessInfo {
  brandName: string;
  legalOwnerName: string;
  ownershipStatement: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  phone: string;
  phoneHref: string;
  supportEmail: string | null;
  websiteUrl: string;
  currency: string;
  openingHoursSummary: string;
  weekdayStatusSummary: string;
  servicesSummary: string;
  isOrderingPaused: boolean;
  pauseReason: string | null;
  operatingHours: OperatingHoursMap;
}

const DEFAULT_OPERATING_HOURS: OperatingHoursMap = {
  monday: { open: null, close: null, closed: true },
  tuesday: { open: null, close: null, closed: true },
  wednesday: { open: null, close: null, closed: true },
  thursday: { open: null, close: null, closed: true },
  friday: { open: null, close: null, closed: true },
  saturday: { open: "16:00", close: "21:00", closed: false },
  sunday: { open: "16:00", close: "21:00", closed: false },
};

export const VERIFIED_BUSINESS_DEFAULTS: BusinessInfo = {
  brandName: "404.cafe",
  legalOwnerName: "Udhay Krishna",
  ownershipStatement: "404.cafe is owned and operated by Udhay Krishna.",
  address: "Opposite Al Razi Restaurant, Thiruvalla, Kerala – 689107, India",
  city: "Thiruvalla",
  state: "Kerala",
  pinCode: "689107",
  country: "India",
  phone: "+91 9778568601",
  phoneHref: "tel:+919778568601",
  supportEmail: null,
  websiteUrl: "https://404cafe.ugenix.in",
  currency: "INR",
  openingHoursSummary: "Saturday & Sunday: 4:00 PM – 9:00 PM",
  weekdayStatusSummary: "Monday – Friday: Closed",
  servicesSummary: "Pickup, Dine-in & Home Delivery",
  isOrderingPaused: false,
  pauseReason: null,
  operatingHours: DEFAULT_OPERATING_HOURS,
};

function format24To12(timeStr: string | null): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return "";
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

function summarizeOperatingHours(hours: OperatingHoursMap | null | undefined): {
  openingHoursSummary: string;
  weekdayStatusSummary: string;
} {
  if (!hours || typeof hours !== "object") {
    return {
      openingHoursSummary: VERIFIED_BUSINESS_DEFAULTS.openingHoursSummary,
      weekdayStatusSummary: VERIFIED_BUSINESS_DEFAULTS.weekdayStatusSummary,
    };
  }

  const sat = hours.saturday;
  const sun = hours.sunday;
  const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday"];
  const allWeekdaysClosed = weekdays.every((d) => hours[d]?.closed === true || !hours[d]?.open);

  if (
    allWeekdaysClosed &&
    sat &&
    !sat.closed &&
    sat.open &&
    sat.close &&
    sun &&
    !sun.closed &&
    sun.open === sat.open &&
    sun.close === sat.close
  ) {
    return {
      openingHoursSummary: `Saturday & Sunday: ${format24To12(sat.open)} – ${format24To12(sat.close)}`,
      weekdayStatusSummary: "Monday – Friday: Closed",
    };
  }

  const openDays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    .filter((d) => hours[d] && !hours[d].closed && hours[d].open && hours[d].close)
    .map((d) => `${d.slice(0, 3).toUpperCase()} ${format24To12(hours[d].open)}–${format24To12(hours[d].close)}`);

  return {
    openingHoursSummary:
      openDays.length > 0 ? openDays.join(" | ") : "Temporarily Closed",
    weekdayStatusSummary: allWeekdaysClosed ? "Monday – Friday: Closed" : "See daily schedule",
  };
}

/**
 * Fetches live business configuration from Supabase `outlets` and `store_settings`,
 * falling back gracefully to verified business defaults.
 */
export async function getPublicBusinessInfo(): Promise<BusinessInfo> {
  if (!isSupabaseConfigured()) {
    return VERIFIED_BUSINESS_DEFAULTS;
  }

  try {
    let supabase: any = null;
    try {
      supabase = await createClient();
    } catch {
      supabase = createAdminClient();
    }

    const PRIMARY_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

    const [{ data: outlet }, { data: settings }] = await Promise.all([
      supabase
        .from("outlets")
        .select("name, address, phone_number")
        .eq("id", PRIMARY_OUTLET_ID)
        .maybeSingle(),
      supabase
        .from("store_settings")
        .select("store_name, is_ordering_paused, pause_reason, operating_hours")
        .eq("outlet_id", PRIMARY_OUTLET_ID)
        .maybeSingle(),
    ]);

    const rawPhone = (outlet?.phone_number || VERIFIED_BUSINESS_DEFAULTS.phone).trim();
    const digitsOnly = rawPhone.replace(/[^+\d]/g, "");
    const operatingHours =
      (settings?.operating_hours as OperatingHoursMap | null) || DEFAULT_OPERATING_HOURS;
    const scheduleSummary = summarizeOperatingHours(operatingHours);

    return {
      ...VERIFIED_BUSINESS_DEFAULTS,
      brandName: settings?.store_name?.trim() || VERIFIED_BUSINESS_DEFAULTS.brandName,
      address: outlet?.address?.trim() || VERIFIED_BUSINESS_DEFAULTS.address,
      phone: rawPhone,
      phoneHref: `tel:${digitsOnly}`,
      isOrderingPaused: Boolean(settings?.is_ordering_paused),
      pauseReason: settings?.pause_reason || null,
      operatingHours,
      openingHoursSummary: scheduleSummary.openingHoursSummary,
      weekdayStatusSummary: scheduleSummary.weekdayStatusSummary,
    };
  } catch (err: any) {
    if (err?.digest === "DYNAMIC_SERVER_USAGE") {
      throw err;
    }
    return VERIFIED_BUSINESS_DEFAULTS;
  }
}

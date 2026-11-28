// ============================================================================
// 404.cafe — IST Timezone & Calendar Date Range Utility (Stage 10)
// Module: lib/sales/date-utils.ts
// Handles calendar boundaries strictly in Indian Standard Time (Asia/Kolkata, UTC+05:30)
// ============================================================================

import type { SalesPeriod } from "@/types/sales";

export const IST_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // +05:30 in ms

/**
 * Returns a Date object representing the current moment in IST.
 */
export function getISTDate(date: Date = new Date()): Date {
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  return new Date(utc + IST_OFFSET_MS);
}

/**
 * Formats a Date as YYYY-MM-DD in IST.
 */
export function formatISTDateString(date: Date = new Date()): string {
  const ist = getISTDate(date);
  const year = ist.getFullYear();
  const month = String(ist.getMonth() + 1).padStart(2, "0");
  const day = String(ist.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface DateRangeBounds {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startIso: string; // ISO string with +05:30 offset
  endIso: string; // ISO string with +05:30 offset
}

/**
 * Computes exact calendar date range bounds in Asia/Kolkata timezone.
 */
export function getDateRangeForPeriod(
  period: SalesPeriod,
  customStart?: string,
  customEnd?: string
): DateRangeBounds {
  const now = new Date();
  const todayStr = formatISTDateString(now);

  let startDate = todayStr;
  let endDate = todayStr;

  switch (period) {
    case "today": {
      startDate = todayStr;
      endDate = todayStr;
      break;
    }
    case "yesterday": {
      const d = getISTDate(now);
      d.setDate(d.getDate() - 1);
      const yesterdayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      startDate = yesterdayStr;
      endDate = yesterdayStr;
      break;
    }
    case "7days": {
      const d = getISTDate(now);
      d.setDate(d.getDate() - 6);
      startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      endDate = todayStr;
      break;
    }
    case "30days": {
      const d = getISTDate(now);
      d.setDate(d.getDate() - 29);
      startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      endDate = todayStr;
      break;
    }
    case "this_month": {
      const d = getISTDate(now);
      startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
      endDate = todayStr;
      break;
    }
    case "previous_month": {
      const d = getISTDate(now);
      d.setDate(1);
      d.setMonth(d.getMonth() - 1);
      const prevYear = d.getFullYear();
      const prevMonth = d.getMonth() + 1;
      const lastDay = new Date(prevYear, prevMonth, 0).getDate();
      startDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-01`;
      endDate = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
      break;
    }
    case "custom": {
      if (customStart && customEnd) {
        startDate = customStart;
        endDate = customEnd;
      } else if (customStart) {
        startDate = customStart;
        endDate = todayStr;
      }
      break;
    }
  }

  // Ensure start is not after end
  if (startDate > endDate) {
    const temp = startDate;
    startDate = endDate;
    endDate = temp;
  }

  const startIso = `${startDate}T00:00:00+05:30`;
  const endIso = `${endDate}T23:59:59.999+05:30`;

  return {
    startDate,
    endDate,
    startIso,
    endIso,
  };
}

/**
 * Formats "14:00" into "2 PM" for diner chart readability.
 */
export function formatHourLabel(hourStr: string): string {
  const hourNum = parseInt(hourStr.split(":")[0], 10);
  if (isNaN(hourNum)) return hourStr;
  if (hourNum === 0) return "12 AM";
  if (hourNum < 12) return `${hourNum} AM`;
  if (hourNum === 12) return "12 PM";
  return `${hourNum - 12} PM`;
}

/**
 * Formats "2026-11-21" into "Nov 21".
 */
export function formatDateLabel(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${monthNames[monthIdx]} ${day}`;
  }
  return dateStr;
}

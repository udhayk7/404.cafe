// ============================================================================
// 404.cafe — Integer-Paise & Basis-Points Monetary Calculation Engine (Stage 5A)
// Module: lib/checkout/money.ts
//
// DESIGN PRINCIPLES & EXPLICIT DEFENSIVE POLICIES:
// 1. All monetary values are represented as integer paise (1 Rupee = 100 Paise).
// 2. PostgreSQL NUMERIC string values are parsed directly into integer units via
//    string decomposition, avoiding JavaScript Number / IEEE 754 floating-point conversion.
// 3. POLICY FOR DECIMALS WITH >2 DECIMAL PLACES:
//    - Database decimal columns are defined as NUMERIC(10, 2) or NUMERIC(5, 2).
//    - If an intake value contains fractional paise (more than 2 decimal places):
//      * Values with fractional paise >= 0.5 round HALF-UP to the nearest whole paise
//        (e.g., "199.125" -> 19913 paise; "199.999" -> 20000 paise).
//      * Values with fractional paise < 0.5 round DOWN to the nearest whole paise
//        (e.g., "199.124" -> 19912 paise; "199.001" -> 19900 paise).
//      * Invalid inputs (null, undefined, NaN, negative, non-finite) resolve safely to 0.
// 4. ROUNDING CARRY INTO WHOLE-NUMBER PORTION:
//    - Rounding of fractional units carries cleanly into the whole unit portion
//      (e.g., "0.999" -> 100 paise = ₹1.00; "199.995" -> 20000 paise = ₹200.00).
//    - The final scaled and rounded result is strictly verified with Number.isSafeInteger()
//      to ensure no rounding carry ever produces an unsafe integer.
// 5. SUPPORTED DATABASE MONETARY LIMITS:
//    - PostgreSQL NUMERIC(10, 2): Maximum 99,999,999.99 Rupees (9,999,999,999 Paise, ~₹10 Crore).
//    - PostgreSQL NUMERIC(5, 2): Maximum 999.99% (99,999 Basis Points).
//    - Values outside supported database limits or JavaScript safe integer range
//      are safely rejected (returning 0 or throwing for invalid line items).
// 6. TAX RATE REPRESENTATION (INTEGER BASIS POINTS):
//    - Tax percentages (e.g., "5.00", "5.50", "18.00") are represented internally using
//      integer Basis Points (bps), where 1% = 100 Basis Points (100% = 10,000 bps).
//    - "5.00" -> 500 bps, "5.50" -> 550 bps, "18.00" -> 1800 bps, "2.50" -> 250 bps.
//    - Decimal tax percentage strings are parsed directly into integer basis points without
//      converting through floating-point percentage math.
// 7. TAX ARITHMETIC & NUMERATOR OVERFLOW DEFENSE:
//    - Tax calculation operates strictly in integer space:
//        taxPaise = Math.floor((itemsSubtotalPaise * taxRateBasisPoints + 5000) / 10000)
//    - Divisor: 10,000 (100 paise * 100 bps).
//    - Adding 5,000 implements exact mathematical Half-Up Rounding to the nearest paise.
//    - Guard against safe-integer overflow:
//        itemsSubtotalPaise <= Math.floor((Number.MAX_SAFE_INTEGER - 5000) / taxRateBasisPoints)
//      ensures the numerator can never silently exceed JavaScript's safe integer range (2^53 - 1).
// 8. MATHEMATICAL IDENTITY GUARANTEE:
//    - lineSubtotalPaise = unitPricePaise * quantity (exact integer multiplication).
//    - itemsSubtotalPaise = Σ(lineSubtotalPaise) (exact integer summation).
//    - totalPaise = itemsSubtotalPaise + taxAmountPaise + packagingFeePaise (exact integer addition).
//    - Zero floating-point drift can ever occur between line subtotals, cart subtotal, and total.
// ============================================================================

/**
 * Maximum safe integer limit in JavaScript Number (2^53 - 1 = 9,007,199,254,740,991).
 */
export const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;

/**
 * PostgreSQL NUMERIC(10, 2) maximum supported monetary value:
 * 99,999,999.99 Rupees (9,999,999,999 Paise), representing ~₹10 Crore.
 * Any database column with NUMERIC(10, 2) rejects values exceeding this.
 */
export const MAX_SUPPORTED_PAISE = 9_999_999_999;

/**
 * PostgreSQL NUMERIC(5, 2) maximum supported tax percentage:
 * 999.99% (99,999 Basis Points).
 */
export const MAX_SUPPORTED_TAX_BPS = 99_999;

/**
 * High-precision decimal parser for PostgreSQL NUMERIC fields and numbers.
 * Parses decimal string representations directly into integer units (paise or basis points)
 * WITHOUT converting through JavaScript Number or IEEE 754 floating-point operations.
 *
 * Algorithm:
 * 1. Sanitizes input; filters out null, undefined, NaN, Infinity, negative values, and non-numeric characters.
 * 2. Validates string length to prevent safe-integer precision loss (>16 digits in whole part).
 * 3. Splits input into whole and fractional digit strings.
 * 4. Guards against wholePart * multiplier exceeding safe integer or supported limits.
 * 5. Applies explicit Half-Up Rounding if fractional digits > scale:
 *    - Looks at the digit at index `scale` (the first fractional unit digit):
 *    - If digit >= 5, rounds up by adding 1 unit (carrying cleanly into whole units if needed).
 *    - If digit < 5, truncates/rounds down.
 * 6. Strictly verifies that the final scaled and rounded result is a safe integer and within limits.
 */
export function parseDecimalToUnits(
  raw: number | string | null | undefined,
  scale: number,
  maxLimit: number = Number.MAX_SAFE_INTEGER
): number {
  if (raw === null || raw === undefined) {
    return 0;
  }
  if (!Number.isInteger(scale) || scale < 0 || scale > 10) {
    return 0;
  }
  if (!Number.isSafeInteger(maxLimit) || maxLimit <= 0) {
    return 0;
  }

  // Pre-filter numbers: reject NaN, Infinity, negative, or unsafe integers
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || isNaN(raw) || raw < 0 || raw > Number.MAX_SAFE_INTEGER) {
      return 0;
    }
  }

  const str = typeof raw === "string" ? raw.trim() : String(raw).trim();
  if (
    !str ||
    str === "NaN" ||
    str === "Infinity" ||
    str === "-Infinity"
  ) {
    return 0;
  }

  // Format check: optional negative sign, optional whole digits, optional dot, optional fractional digits
  const match = str.match(/^(-)?(\d*)(?:\.(\d*))?$/);
  if (!match || (!match[2] && !match[3])) {
    return 0;
  }

  const isNegative = Boolean(match[1]);
  if (isNegative) {
    return 0; // Negative prices, fees, and tax rates are prohibited
  }

  const wholeStr = match[2] || "";
  // In base 10, any integer string with >16 digits exceeds Number.MAX_SAFE_INTEGER (9,007,199,254,740,991)
  if (wholeStr.length > 16) {
    return 0;
  }

  const wholePart = wholeStr ? parseInt(wholeStr, 10) : 0;
  if (!Number.isSafeInteger(wholePart) || wholePart < 0) {
    return 0;
  }

  const multiplier = Math.pow(10, scale);
  // Guard against wholePart * multiplier exceeding safe bounds or maxLimit
  const safeWholeLimit = Math.floor(maxLimit / multiplier);
  if (wholePart > safeWholeLimit) {
    return 0;
  }

  const unitValue = wholePart * multiplier;

  const fracStr = match[3] || "";
  let fracUnits = 0;

  if (fracStr.length === 0) {
    fracUnits = 0;
  } else if (fracStr.length <= scale) {
    // Exact or needs trailing zeroes: "199.1" with scale 2 -> "10"
    const padded = fracStr.padEnd(scale, "0");
    fracUnits = parseInt(padded, 10);
  } else {
    // More decimal places than supported: apply explicit Half-Up Rounding
    const significantFrac = fracStr.slice(0, scale);
    const nextDigit = parseInt(fracStr[scale], 10);

    fracUnits = significantFrac ? parseInt(significantFrac, 10) : 0;
    if (nextDigit >= 5) {
      fracUnits += 1; // Rounding carry naturally propagates into unitValue
    }
  }

  const finalResult = unitValue + fracUnits;

  // 1. Ensure the final scaled and rounded result is a safe integer
  if (!Number.isSafeInteger(finalResult) || finalResult < 0) {
    return 0;
  }

  // 2. Reject values outside supported monetary limits
  if (finalResult > maxLimit) {
    return 0;
  }

  return finalResult;
}

/**
 * Safely converts any rupee value (PostgreSQL decimal string, number, or integer) into integer paise.
 * Parses decimal strings directly without float conversion.
 * Enforces PostgreSQL NUMERIC(10, 2) maximum supported limit (9,999,999,999 paise / ₹99,999,999.99).
 *
 * Policy for >2 decimal places:
 *   Fractional paise >= 0.5 round half-up to next paise; < 0.5 round down.
 *   Rounding carry into whole rupees is supported seamlessly (e.g. "199.995" -> 20000 paise).
 *
 * Examples:
 *   toPaise("199.10")   -> 19910
 *   toPaise("199.125")  -> 19913 (half-up boundary on 0.5 fractional paise)
 *   toPaise("199.124")  -> 19912 (rounds down)
 *   toPaise("0.999")    -> 100 (rounding carry into whole rupee: ₹1.00)
 *   toPaise("199.995")  -> 20000 (rounding carry into whole rupee: ₹200.00)
 *   toPaise("99999999.99") -> 9999999999 (maximum supported DB monetary value)
 *   toPaise("100000000.00") -> 0 (rejected: exceeds NUMERIC(10, 2) limit)
 */
export function toPaise(
  amountRupees: number | string | null | undefined,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  return parseDecimalToUnits(amountRupees, 2, maxLimit);
}

/**
 * Converts integer paise back to standard rupees (2 decimal places) for UI and API responses.
 * Rejects unsafe integers, negative values, and amounts exceeding supported limits.
 *
 * Examples:
 *   fromPaise(19900) -> 199
 *   fromPaise(19910) -> 199.1
 *   fromPaise(24000) -> 240
 *   fromPaise(995)   -> 9.95
 *   fromPaise(9999999999) -> 99999999.99
 */
export function fromPaise(
  paise: number,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (
    isNaN(paise) ||
    !isFinite(paise) ||
    paise < 0 ||
    !Number.isSafeInteger(paise) ||
    paise > maxLimit
  ) {
    return 0;
  }
  return Math.round(paise) / 100;
}

/**
 * Converts a tax percentage (PostgreSQL decimal string or number, e.g. "5.50", "18.00", 5)
 * directly into integer Basis Points (bps) without passing through float conversion.
 * 1% = 100 Basis Points (100% = 10,000 Basis Points).
 * Enforces PostgreSQL NUMERIC(5, 2) maximum supported limit (99,999 bps / 999.99%).
 *
 * Examples:
 *   toBasisPoints("5.00")  -> 500 bps
 *   toBasisPoints("5.50")  -> 550 bps
 *   toBasisPoints("18.00") -> 1800 bps
 *   toBasisPoints("999.99") -> 99999 bps
 *   toBasisPoints("1000.00") -> 0 (rejected: exceeds NUMERIC(5, 2) limit)
 */
export function toBasisPoints(
  percentage: number | string | null | undefined,
  maxLimit: number = MAX_SUPPORTED_TAX_BPS
): number {
  return parseDecimalToUnits(percentage, 2, maxLimit);
}

/**
 * Converts integer Basis Points back to a standard percentage decimal.
 *
 * Examples:
 *   fromBasisPoints(500)  -> 5.0
 *   fromBasisPoints(550)  -> 5.5
 *   fromBasisPoints(1800) -> 18.0
 */
export function fromBasisPoints(
  basisPoints: number,
  maxLimit: number = MAX_SUPPORTED_TAX_BPS
): number {
  if (
    isNaN(basisPoints) ||
    !isFinite(basisPoints) ||
    basisPoints <= 0 ||
    !Number.isSafeInteger(basisPoints) ||
    basisPoints > maxLimit
  ) {
    return 0;
  }
  return Math.round(basisPoints) / 100;
}

/**
 * Calculates portion unit price in integer paise:
 *   unitPricePaise = baseVariantPricePaise + Σ(addonPriceDeltasPaise)
 * Rejects unsafe integers, negative values, and overflows.
 */
export function calculateUnitPricePaise(
  baseVariantPricePaise: number,
  addonDeltasPaise: number[],
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (
    !Number.isSafeInteger(baseVariantPricePaise) ||
    baseVariantPricePaise < 0 ||
    baseVariantPricePaise > maxLimit
  ) {
    return 0;
  }
  let totalPaise = baseVariantPricePaise;
  for (const delta of addonDeltasPaise) {
    if (!Number.isSafeInteger(delta) || delta < 0) {
      continue;
    }
    if (totalPaise > maxLimit - delta) {
      return 0; // Exceeds supported limit
    }
    totalPaise += delta;
  }
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0 || totalPaise > maxLimit) {
    return 0;
  }
  return totalPaise;
}

/**
 * Calculates line item subtotal in integer paise:
 *   lineSubtotalPaise = unitPricePaise * quantity
 * Guards against unsafe integer overflow and supported monetary limits.
 */
export function calculateLineSubtotalPaise(
  unitPricePaise: number,
  quantity: number,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (quantity < 1 || !Number.isInteger(quantity)) {
    throw new Error(`Quantity must be a positive integer, received: ${quantity}`);
  }
  if (
    !Number.isSafeInteger(unitPricePaise) ||
    unitPricePaise < 0 ||
    unitPricePaise > maxLimit
  ) {
    throw new Error(`Unit price must be a non-negative safe integer within limits, received: ${unitPricePaise}`);
  }
  if (unitPricePaise > Math.floor(maxLimit / quantity)) {
    throw new Error(`Line subtotal exceeds maximum supported monetary limit of ₹${(maxLimit / 100).toFixed(2)}.`);
  }
  const lineSubtotalPaise = unitPricePaise * quantity;
  if (!Number.isSafeInteger(lineSubtotalPaise) || lineSubtotalPaise > maxLimit) {
    throw new Error(`Line subtotal exceeds maximum supported monetary limit.`);
  }
  return lineSubtotalPaise;
}

/**
 * Calculates tax in integer paise using Integer-Only Basis Points Arithmetic.
 *
 * Rounding Rule:
 *   Half-Up Rounding to nearest integer paise:
 *   taxPaise = floor((itemsSubtotalPaise * taxRateBasisPoints + 5000) / 10000)
 *
 * Overflow Protection:
 *   Guards against safe-integer overflow in the intermediate numerator:
 *   itemsSubtotalPaise <= Math.floor((Number.MAX_SAFE_INTEGER - 5000) / taxRateBasisPoints)
 *   Zero floating-point multiplication or division is used.
 */
export function calculateTaxPaise(
  itemsSubtotalPaise: number,
  taxRateBasisPoints: number,
  isEnabled: boolean,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (!isEnabled || taxRateBasisPoints <= 0 || itemsSubtotalPaise <= 0) {
    return 0;
  }
  if (
    !Number.isSafeInteger(itemsSubtotalPaise) ||
    !Number.isSafeInteger(taxRateBasisPoints) ||
    itemsSubtotalPaise > maxLimit ||
    taxRateBasisPoints > MAX_SUPPORTED_TAX_BPS
  ) {
    return 0;
  }

  // Guard against safe-integer overflow in the tax numerator:
  // Numerator is: itemsSubtotalPaise * taxRateBasisPoints + 5000
  // Required: itemsSubtotalPaise * taxRateBasisPoints <= Number.MAX_SAFE_INTEGER - 5000
  const maxSafeProduct = Number.MAX_SAFE_INTEGER - 5000;
  if (itemsSubtotalPaise > Math.floor(maxSafeProduct / taxRateBasisPoints)) {
    return 0; // Multiplication would silently exceed JavaScript safe integer range
  }

  const numerator = itemsSubtotalPaise * taxRateBasisPoints + 5000;
  if (!Number.isSafeInteger(numerator)) {
    return 0;
  }

  const taxPaise = Math.floor(numerator / 10000);
  if (!Number.isSafeInteger(taxPaise) || taxPaise < 0 || taxPaise > maxLimit) {
    return 0;
  }

  return taxPaise;
}

/**
 * Calculates packaging fee in integer paise:
 *   Returns 0 if disabled, or packagingFeePaise if enabled.
 */
export function calculatePackagingFeePaise(
  packagingFeeRupees: number | string | null | undefined,
  isEnabled: boolean,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (!isEnabled) {
    return 0;
  }
  const feePaise = toPaise(packagingFeeRupees, maxLimit);
  return Math.max(0, feePaise);
}

/**
 * Calculates final total payable amount in integer paise:
 *   totalPaise = itemsSubtotalPaise + taxPaise + packagingFeePaise
 *
 * Ensures strictly consistent integer addition without drift or overflow.
 */
export function calculateTotalPaise(
  itemsSubtotalPaise: number,
  taxPaise: number,
  packagingFeePaise: number,
  maxLimit: number = MAX_SUPPORTED_PAISE
): number {
  if (
    !Number.isSafeInteger(itemsSubtotalPaise) ||
    !Number.isSafeInteger(taxPaise) ||
    !Number.isSafeInteger(packagingFeePaise) ||
    itemsSubtotalPaise < 0 ||
    taxPaise < 0 ||
    packagingFeePaise < 0
  ) {
    return 0;
  }
  if (itemsSubtotalPaise > maxLimit - taxPaise) {
    return 0;
  }
  const subtotalWithTax = itemsSubtotalPaise + taxPaise;
  if (subtotalWithTax > maxLimit - packagingFeePaise) {
    return 0;
  }
  const total = subtotalWithTax + packagingFeePaise;
  if (!Number.isSafeInteger(total) || total < 0 || total > maxLimit) {
    return 0;
  }
  return total;
}

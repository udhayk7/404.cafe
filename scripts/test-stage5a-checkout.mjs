// ============================================================================
// 404.cafe — Stage 5A Comprehensive Checkout & Cart Validation Test Suite
// Verifies all 20 required checkout foundation scenarios:
// 1. Valid customer information
// 2. Invalid mobile number (<10 digits, letters, invalid starting digit)
// 3. Invalid email format
// 4. Empty cart rejection
// 5. Active product validation
// 6. Inactive product rejection
// 7. Invalid product ID rejection
// 8. Invalid variant rejection
// 9. Variant belonging to another product rejection
// 10. Invalid add-on option rejection
// 11. Invalid ingredient exclusion rejection
// 12. Invalid quantity rejection (<=0 or non-integer or >25)
// 13. Client-submitted price manipulation rejection (server ignores client prices)
// 14. Accurate server-side subtotal calculation
// 15. Tax enabled scenario (calculates exact tax percentage)
// 16. Tax disabled scenario (tax = ₹0)
// 17. Packaging fee enabled scenario
// 18. Packaging fee disabled scenario (fee = ₹0)
// 19. Decimal precision (floating point drift safety)
// 20. Demo product rejection (demo-*)
// ============================================================================

import assert from "node:assert";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// Register project path alias resolver for seamless direct Node execution
register("./resolve-alias.mjs", import.meta.url);

const {
  validateIndianPhoneNumber,
  validateCustomerInfo,
  validateCheckoutPayloadStructure,
} = await import("../lib/validations/checkout.ts");

const { validateCheckoutOrder } = await import("../lib/checkout/validation.ts");

const {
  MAX_SAFE_INTEGER,
  MAX_SUPPORTED_PAISE,
  MAX_SUPPORTED_TAX_BPS,
  parseDecimalToUnits,
  toPaise,
  fromPaise,
  toBasisPoints,
  fromBasisPoints,
  calculateUnitPricePaise,
  calculateLineSubtotalPaise,
  calculateTaxPaise,
  calculatePackagingFeePaise,
  calculateTotalPaise,
} = await import("../lib/checkout/money.ts");

console.log("================================================================================");
console.log("404.CAFE — STAGE 5A CHECKOUT FOUNDATION TEST SUITE");
console.log("================================================================================\n");

// Helper to create a programmable mock Supabase client for validation engine tests
function createMockSupabase(overrides = {}) {
  const storeSettings = {
    outlet_id: "00000000-0000-0000-0000-000000000001",
    is_ordering_paused: false,
    pause_reason: null,
    is_tax_enabled: false,
    tax_percentage: 0.0,
    is_packaging_fee_enabled: false,
    packaging_fee_amount: 0.0,
    minimum_order_value: 0.0,
    ...(overrides.storeSettings || {}),
  };

  const products = {
    "prod-og-beef": {
      id: "prod-og-beef",
      name: "OG Beef Smash Burger",
      slug: "og-beef-smash",
      is_active: true,
    },
    "prod-inactive-burger": {
      id: "prod-inactive-burger",
      name: "Seasonal Truffle Burger",
      slug: "seasonal-truffle-burger",
      is_active: false,
    },
    ...(overrides.products || {}),
  };

  const variants = {
    "var-beef-single": {
      id: "var-beef-single",
      product_id: "prod-og-beef",
      name: "Single Patty",
      price: 199.0,
      is_active: true,
    },
    "var-beef-double": {
      id: "var-beef-double",
      product_id: "prod-og-beef",
      name: "Double Patty",
      price: 274.0,
      is_active: true,
    },
    "var-inactive-patty": {
      id: "var-inactive-patty",
      product_id: "prod-og-beef",
      name: "Sold Out Triple Patty",
      price: 349.0,
      is_active: false,
    },
    "var-other-prod": {
      id: "var-other-prod",
      product_id: "some-other-prod-id",
      name: "Unrelated Variant",
      price: 99.0,
      is_active: true,
    },
    "var-beef-199-10": {
      id: "var-beef-199-10",
      product_id: "prod-og-beef",
      name: "Single Patty (Decimal Price)",
      price: 199.10,
      is_active: true,
    },
    ...(overrides.variants || {}),
  };

  const options = {
    "opt-cheddar": {
      id: "opt-cheddar",
      group_id: "grp-extras",
      name: "Extra Cheddar Slice",
      price_delta: 30.0,
      is_available: true,
      customisation_groups: {
        id: "grp-extras",
        name: "Extra Add-ons",
        max_selection: 5,
        min_selection: 0,
        is_required: false,
      },
    },
    "opt-pickles": {
      id: "opt-pickles",
      group_id: "grp-exclusions",
      name: "No Pickles",
      price_delta: 0.0,
      is_available: true,
      customisation_groups: {
        id: "grp-exclusions",
        name: "Ingredient Exclusions",
        max_selection: 5,
        min_selection: 0,
        is_required: false,
      },
    },
    "opt-unavailable": {
      id: "opt-unavailable",
      group_id: "grp-extras",
      name: "Truffle Mayo",
      price_delta: 40.0,
      is_available: false,
      customisation_groups: {
        id: "grp-extras",
        name: "Extra Add-ons",
        max_selection: 5,
        min_selection: 0,
        is_required: false,
      },
    },
    "opt-cheese-25-20": {
      id: "opt-cheese-25-20",
      group_id: "grp-extras",
      name: "Artisan Aged Cheddar",
      price_delta: 25.20,
      is_available: true,
      customisation_groups: {
        id: "grp-extras",
        name: "Extra Add-ons",
        max_selection: 5,
        min_selection: 0,
        is_required: false,
      },
    },
    "opt-sauce-15-70": {
      id: "opt-sauce-15-70",
      group_id: "grp-extras",
      name: "House Truffle Glaze",
      price_delta: 15.70,
      is_available: true,
      customisation_groups: {
        id: "grp-extras",
        name: "Extra Add-ons",
        max_selection: 5,
        min_selection: 0,
        is_required: false,
      },
    },
    ...(overrides.options || {}),
  };

  const productGroupLinks = overrides.productGroupLinks || {
    "prod-og-beef": ["grp-extras", "grp-exclusions"],
  };

  return {
    from: (table) => ({
      select: (fields) => ({
        eq: (col1, val1) => ({
          maybeSingle: async () => {
            if (table === "store_settings") {
              return { data: storeSettings, error: null };
            }
            if (table === "products") {
              return { data: products[val1] || null, error: null };
            }
            if (table === "product_variants") {
              return { data: variants[val1] || null, error: null };
            }
            return { data: null, error: null };
          },
          in: (col2, valArray) => {
            if (table === "product_customisation_groups") {
              const allowed = productGroupLinks[val1] || [];
              const matched = valArray
                .filter((gid) => allowed.includes(gid))
                .map((gid) => ({ group_id: gid }));
              return Promise.resolve({ data: matched, error: null });
            }
            return Promise.resolve({ data: [], error: null });
          },
        }),
        in: (col, valArray) => {
          if (table === "customisation_options") {
            const results = valArray
              .map((id) => options[id])
              .filter(Boolean);
            return Promise.resolve({ data: results, error: null });
          }
          return Promise.resolve({ data: [], error: null });
        },
      }),
    }),
  };
}

let passedCount = 0;

// -----------------------------------------------------------------------------
// SCENARIO 1: Valid customer information
// -----------------------------------------------------------------------------
console.log("SCENARIO 1: Valid customer information");
{
  const result = validateCustomerInfo({
    name: "Rohan Sharma",
    phone: "9876543210",
    email: "rohan@example.com",
    notes: "Cut in half please",
  });

  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.normalized.name, "Rohan Sharma");
  assert.strictEqual(result.normalized.phone, "9876543210");
  assert.strictEqual(result.normalized.email, "rohan@example.com");
  assert.strictEqual(result.normalized.notes, "Cut in half please");
  console.log("  ✔ Valid customer information accepted and normalized.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// SCENARIO 2: Invalid mobile number (<10 digits, letters, invalid starting digit)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 2: Invalid mobile numbers rejected");
{
  const short = validateIndianPhoneNumber("98765");
  assert.strictEqual(short.isValid, false, "Short phone must be rejected");

  const letters = validateIndianPhoneNumber("98765abcde");
  assert.strictEqual(letters.isValid, false, "Phone with letters must be rejected");

  const invalidStart = validateIndianPhoneNumber("1234567890");
  assert.strictEqual(invalidStart.isValid, false, "Phone starting with 1 must be rejected");

  const formattedValid = validateIndianPhoneNumber("+91 98765-43210");
  assert.strictEqual(formattedValid.isValid, true, "Formatted valid phone must pass");
  assert.strictEqual(formattedValid.normalized, "9876543210");
  console.log("  ✔ All invalid phone variations rejected; formatted valid number parsed to 10 digits.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// SCENARIO 3: Invalid email format
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 3: Invalid email format rejected");
{
  const badEmail1 = validateCustomerInfo({
    name: "Rohan",
    phone: "9876543210",
    email: "notanemail",
  });
  assert.strictEqual(badEmail1.isValid, false);
  assert.ok(badEmail1.errors.email, "Should report email error");

  const badEmail2 = validateCustomerInfo({
    name: "Rohan",
    phone: "9876543210",
    email: "missingdomain@",
  });
  assert.strictEqual(badEmail2.isValid, false);
  assert.ok(badEmail2.errors.email, "Should report email error");

  const emptyEmail = validateCustomerInfo({
    name: "Rohan",
    phone: "9876543210",
    email: "", // optional
  });
  assert.strictEqual(emptyEmail.isValid, true, "Empty optional email must be valid");
  console.log("  ✔ Malformed emails rejected; omitted optional email passes.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// SCENARIO 4: Empty cart rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 4: Empty cart rejected");
{
  const check = validateCheckoutPayloadStructure({
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [],
  });
  assert.strictEqual(check.isValid, false);
  assert.match(check.error, /cart is empty/i);
  console.log("  ✔ Empty cart array rejected with descriptive error.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// SCENARIO 5: Active product validation
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 5: Active product validation");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.items.length, 1);
  assert.strictEqual(res.quote?.items[0].productName, "OG Beef Smash Burger");
  console.log("  ✔ Active product and variant validated and quoted.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 6: Inactive product rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 6: Inactive product rejection");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-inactive-burger",
          variantId: "var-beef-single",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /currently unavailable/i);
  console.log("  ✔ Inactive product rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 7: Invalid product ID rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 7: Invalid product ID rejection");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-non-existent-999",
          variantId: "var-beef-single",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /does not exist/i);
  console.log("  ✔ Non-existent product ID rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 8: Invalid variant rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 8: Invalid variant rejection");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-non-existent-variant",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /portion\/variant.*does not exist/i);
  console.log("  ✔ Non-existent variant ID rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 9: Variant belonging to another product rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 9: Variant belonging to another product rejected");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-other-prod", // points to some-other-prod-id
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /does not belong to/i);
  console.log("  ✔ Mismatched product/variant pair strictly rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 10: Invalid add-on option rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 10: Invalid add-on option rejection");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1,
          customisationOptionIds: ["opt-fake-addon-id"],
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /customisation options.*are invalid/i);
  console.log("  ✔ Fake or unlinked add-on option rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 11: Invalid ingredient exclusion rejection
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 11: Unavailable or invalid exclusion option rejection");
(async () => {
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1,
          customisationOptionIds: ["opt-unavailable"], // is_available: false
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, false);
  assert.match(res.error, /currently unavailable/i);
  console.log("  ✔ Unavailable option rejected.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 12: Invalid quantity rejection (<=0 or non-integer or >25)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 12: Invalid quantity rejection");
{
  const zeroQty = validateCheckoutPayloadStructure({
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [{ productId: "p1", variantId: "v1", quantity: 0 }],
  });
  assert.strictEqual(zeroQty.isValid, false);

  const floatQty = validateCheckoutPayloadStructure({
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [{ productId: "p1", variantId: "v1", quantity: 2.5 }],
  });
  assert.strictEqual(floatQty.isValid, false);

  const excessiveQty = validateCheckoutPayloadStructure({
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [{ productId: "p1", variantId: "v1", quantity: 26 }],
  });
  assert.strictEqual(excessiveQty.isValid, false);
  console.log("  ✔ Zero, fractional, and >25 quantities rejected.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// SCENARIO 13: Client-submitted price manipulation rejection (server ignores client prices)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 13: Client price manipulation rejected / ignored");
(async () => {
  const client = createMockSupabase();
  // Malicious client payload trying to set price to ₹1.00
  const maliciousPayload = {
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [
      {
        productId: "prod-og-beef",
        variantId: "var-beef-single",
        quantity: 2,
        price: 1.0, // Client tries to override price
        unitPrice: 1.0,
        lineSubtotal: 2.0,
      },
    ],
  };

  const res = await validateCheckoutOrder(maliciousPayload, { supabaseClient: client });
  assert.strictEqual(res.success, true);
  // Authoritative price is Single Patty (₹199) * 2 = ₹398, NOT ₹2.00!
  assert.strictEqual(res.quote?.items[0].unitPrice, 199.0);
  assert.strictEqual(res.quote?.items[0].lineSubtotal, 398.0);
  assert.strictEqual(res.quote?.itemsSubtotal, 398.0);
  console.log("  ✔ Client-submitted prices completely ignored; authoritative DB price (₹398) enforced.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 14: Accurate server-side subtotal calculation
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 14: Accurate server-side subtotal calculation");
(async () => {
  const client = createMockSupabase();
  // Item 1: Single patty (199) + Cheddar (30) + No pickles (0) = 229 * 2 = 458
  // Item 2: Double patty (274) * 1 = 274
  // Total Subtotal = 458 + 274 = 732
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 2,
          customisationOptionIds: ["opt-cheddar", "opt-pickles"],
        },
        {
          productId: "prod-og-beef",
          variantId: "var-beef-double",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.items[0].lineSubtotal, 458.0);
  assert.strictEqual(res.quote?.items[1].lineSubtotal, 274.0);
  assert.strictEqual(res.quote?.itemsSubtotal, 732.0);
  console.log("  ✔ Exact variant + add-on subtotal calculated (₹732.00).");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 15: Tax enabled scenario (calculates exact tax percentage)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 15: Tax enabled scenario (5% GST)");
(async () => {
  const client = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: 5.0,
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.isTaxEnabled, true);
  assert.strictEqual(res.quote?.taxPercentage, 5.0);
  // 5% of 199 = 9.95
  assert.strictEqual(res.quote?.taxAmount, 9.95);
  // Total = 199 + 9.95 = 208.95
  assert.strictEqual(res.quote?.totalAmount, 208.95);
  console.log("  ✔ 5% tax calculated accurately: subtotal ₹199.00 + tax ₹9.95 = total ₹208.95.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 16: Tax disabled scenario (tax = ₹0)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 16: Tax disabled scenario");
(async () => {
  const client = createMockSupabase({
    storeSettings: {
      is_tax_enabled: false,
      tax_percentage: 5.0, // Should be ignored when disabled
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.isTaxEnabled, false);
  assert.strictEqual(res.quote?.taxAmount, 0.0);
  assert.strictEqual(res.quote?.totalAmount, 199.0);
  console.log("  ✔ When tax is disabled, tax amount is strictly ₹0.00.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 17: Packaging fee enabled scenario
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 17: Packaging fee enabled scenario");
(async () => {
  const client = createMockSupabase({
    storeSettings: {
      is_packaging_fee_enabled: true,
      packaging_fee_amount: 15.0,
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.isPackagingFeeEnabled, true);
  assert.strictEqual(res.quote?.packagingFeeAmount, 15.0);
  assert.strictEqual(res.quote?.totalAmount, 214.0); // 199 + 15
  console.log("  ✔ Packaging fee enabled added ₹15.00 to total: ₹214.00.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 18: Packaging fee disabled scenario (fee = ₹0)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 18: Packaging fee disabled scenario");
(async () => {
  const client = createMockSupabase({
    storeSettings: {
      is_packaging_fee_enabled: false,
      packaging_fee_amount: 15.0, // Should be ignored when disabled
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.isPackagingFeeEnabled, false);
  assert.strictEqual(res.quote?.packagingFeeAmount, 0.0);
  assert.strictEqual(res.quote?.totalAmount, 199.0);
  console.log("  ✔ When packaging fee is disabled, packaging fee is strictly ₹0.00.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 19: Decimal precision (floating point drift safety)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 19: Decimal precision & floating point drift safety");
(async () => {
  const client = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: 18.0, // GST 18% prone to float drift
      is_packaging_fee_enabled: true,
      packaging_fee_amount: 12.33,
    },
    variants: {
      "var-decimal-test": {
        id: "var-decimal-test",
        product_id: "prod-og-beef",
        name: "Decimal Variant",
        price: 199.99,
        is_active: true,
      },
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-decimal-test",
          quantity: 3, // 199.99 * 3 = 599.97
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.itemsSubtotal, 599.97);
  // 18% of 599.97 = 107.9946 -> rounded to 107.99
  assert.strictEqual(res.quote?.taxAmount, 107.99);
  // Total: 599.97 + 107.99 + 12.33 = 720.29
  assert.strictEqual(res.quote?.totalAmount, 720.29);
  console.log("  ✔ Decimal precision enforced to exactly 2 decimal places with zero float drift.");
  passedCount++;
})();

// -----------------------------------------------------------------------------
// SCENARIO 20: Demo product rejection (demo-*)
// -----------------------------------------------------------------------------
console.log("\nSCENARIO 20: Demo preview product rejection");
{
  const demoCheck = validateCheckoutPayloadStructure({
    orderType: "takeaway",
    customer: { name: "Rohan", phone: "9876543210" },
    items: [
      {
        productId: "demo-crispy-chicken",
        variantId: "demo-var-single",
        quantity: 1,
      },
    ],
  });

  assert.strictEqual(demoCheck.isValid, false);
  assert.match(demoCheck.error, /demo preview.*cannot be added/i);
  console.log("  ✔ Demo preview products (demo-*) rejected before database lookup.");
  passedCount++;
}

// -----------------------------------------------------------------------------
// AUDIT MONETARY SCENARIOS (INTEGER PAISE ARITHMETIC VERIFICATION)
// -----------------------------------------------------------------------------

// AUDIT SCENARIO 1: Decimal addition ₹199.10 + ₹25.20 + ₹15.70
console.log("\nAUDIT SCENARIO 1: Exact integer paise addition for ₹199.10 + ₹25.20 + ₹15.70");
(async () => {
  // Pure function unit check
  const p1 = toPaise(199.10);
  const p2 = toPaise(25.20);
  const p3 = toPaise(15.70);
  assert.strictEqual(p1, 19910, "199.10 should be 19910 paise");
  assert.strictEqual(p2, 2520, "25.20 should be 2520 paise");
  assert.strictEqual(p3, 1570, "15.70 should be 1570 paise");

  const unitPricePaise = calculateUnitPricePaise(p1, [p2, p3]);
  assert.strictEqual(unitPricePaise, 24000, "19910 + 2520 + 1570 must equal exactly 24000 paise");
  assert.strictEqual(fromPaise(unitPricePaise), 240.0, "24000 paise must convert to ₹240.00");

  // End-to-end DB validation engine check
  const client = createMockSupabase();
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-199-10",
          quantity: 1,
          customisationOptionIds: ["opt-cheese-25-20", "opt-sauce-15-70"],
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.items[0].baseVariantPrice, 199.10);
  assert.strictEqual(res.quote?.items[0].baseVariantPricePaise, 19910);
  assert.strictEqual(res.quote?.items[0].unitPrice, 240.0);
  assert.strictEqual(res.quote?.items[0].unitPricePaise, 24000);
  assert.strictEqual(res.quote?.items[0].lineSubtotal, 240.0);
  assert.strictEqual(res.quote?.items[0].lineSubtotalPaise, 24000);
  assert.strictEqual(res.quote?.itemsSubtotal, 240.0);
  assert.strictEqual(res.quote?.itemsSubtotalPaise, 24000);
  console.log("  ✔ ₹199.10 + ₹25.20 + ₹15.70 evaluated to exactly 24000 paise (₹240.00) without float drift.");
  passedCount++;
})();

// AUDIT SCENARIO 2: 5% tax on ₹199.00
console.log("\nAUDIT SCENARIO 2: 5% tax calculation on ₹199.00");
(async () => {
  // Pure function unit check
  const subtotalPaise = 19900;
  const taxRateBps = toBasisPoints(5.0);
  assert.strictEqual(taxRateBps, 500, "5% should be 500 basis points");
  const taxPaise = calculateTaxPaise(subtotalPaise, taxRateBps, true);
  assert.strictEqual(taxPaise, 995, "5% on 19900 paise must be exactly 995 paise");
  assert.strictEqual(fromPaise(taxPaise), 9.95, "995 paise must equal ₹9.95");
  const totalPaise = calculateTotalPaise(subtotalPaise, taxPaise, 0);
  assert.strictEqual(totalPaise, 20895, "Total must be exactly 20895 paise");
  assert.strictEqual(fromPaise(totalPaise), 208.95, "20895 paise must equal ₹208.95");

  // End-to-end DB validation engine check
  const client = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: 5.0,
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.itemsSubtotalPaise, 19900);
  assert.strictEqual(res.quote?.itemsSubtotal, 199.0);
  assert.strictEqual(res.quote?.taxAmountPaise, 995);
  assert.strictEqual(res.quote?.taxAmount, 9.95);
  assert.strictEqual(res.quote?.totalAmountPaise, 20895);
  assert.strictEqual(res.quote?.totalAmount, 208.95);
  console.log("  ✔ 5% tax on ₹199.00 evaluated to exactly 995 paise (₹9.95), total 20895 paise (₹208.95).");
  passedCount++;
})();

// AUDIT SCENARIO 3: Multiple quantities and add-ons
console.log("\nAUDIT SCENARIO 3: Multiple quantities with multiple add-ons");
(async () => {
  const client = createMockSupabase();
  // Item 1: (199.10 + 25.20) = 224.30 * 3 = 672.90 (67290 paise)
  // Item 2: (274.00 + 15.70) = 289.70 * 2 = 579.40 (57940 paise)
  // Total Subtotal: 67290 + 57940 = 125230 paise (₹1252.30)
  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-199-10",
          quantity: 3,
          customisationOptionIds: ["opt-cheese-25-20"],
        },
        {
          productId: "prod-og-beef",
          variantId: "var-beef-double",
          quantity: 2,
          customisationOptionIds: ["opt-sauce-15-70"],
        },
      ],
    },
    { supabaseClient: client }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.items[0].unitPricePaise, 22430);
  assert.strictEqual(res.quote?.items[0].unitPrice, 224.30);
  assert.strictEqual(res.quote?.items[0].lineSubtotalPaise, 67290);
  assert.strictEqual(res.quote?.items[0].lineSubtotal, 672.90);

  assert.strictEqual(res.quote?.items[1].unitPricePaise, 28970);
  assert.strictEqual(res.quote?.items[1].unitPrice, 289.70);
  assert.strictEqual(res.quote?.items[1].lineSubtotalPaise, 57940);
  assert.strictEqual(res.quote?.items[1].lineSubtotal, 579.40);

  assert.strictEqual(res.quote?.itemsSubtotalPaise, 125230);
  assert.strictEqual(res.quote?.itemsSubtotal, 1252.30);
  assert.strictEqual(
    res.quote?.items[0].lineSubtotalPaise + res.quote?.items[1].lineSubtotalPaise,
    res.quote?.itemsSubtotalPaise,
    "Sum of line subtotals in paise must exactly match cart items subtotal"
  );
  console.log("  ✔ Multiple quantities & add-ons: item 1 (₹672.90) + item 2 (₹579.40) = ₹1252.30 consistent.");
  passedCount++;
})();

// AUDIT SCENARIO 4: Packaging fee calculations in integer paise
console.log("\nAUDIT SCENARIO 4: Packaging fee calculations (Enabled vs Disabled)");
(async () => {
  // Enabled with decimal fee: ₹15.50 = 1550 paise
  const clientEnabled = createMockSupabase({
    storeSettings: {
      is_packaging_fee_enabled: true,
      packaging_fee_amount: 15.50,
    },
  });

  const resEnabled = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00
        },
      ],
    },
    { supabaseClient: clientEnabled }
  );

  assert.strictEqual(resEnabled.success, true);
  assert.strictEqual(resEnabled.quote?.isPackagingFeeEnabled, true);
  assert.strictEqual(resEnabled.quote?.packagingFeeAmountPaise, 1550);
  assert.strictEqual(resEnabled.quote?.packagingFeeAmount, 15.50);
  assert.strictEqual(resEnabled.quote?.totalAmountPaise, 21450); // 19900 + 1550
  assert.strictEqual(resEnabled.quote?.totalAmount, 214.50);

  // Disabled with non-zero config: must return 0 paise
  const clientDisabled = createMockSupabase({
    storeSettings: {
      is_packaging_fee_enabled: false,
      packaging_fee_amount: 15.50,
    },
  });

  const resDisabled = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1,
        },
      ],
    },
    { supabaseClient: clientDisabled }
  );

  assert.strictEqual(resDisabled.success, true);
  assert.strictEqual(resDisabled.quote?.isPackagingFeeEnabled, false);
  assert.strictEqual(resDisabled.quote?.packagingFeeAmountPaise, 0);
  assert.strictEqual(resDisabled.quote?.packagingFeeAmount, 0.0);
  assert.strictEqual(resDisabled.quote?.totalAmountPaise, 19900);
  assert.strictEqual(resDisabled.quote?.totalAmount, 199.0);
  console.log("  ✔ Packaging fee enabled (1550 paise / ₹15.50) and disabled (0 paise) verified.");
  passedCount++;
})();

// AUDIT SCENARIO 5: Rounding edge cases (Half-Up rounding on fractional paise)
console.log("\nAUDIT SCENARIO 5: Rounding edge cases (Half-Up rule & Mathematical identity)");
(async () => {
  // Case A: 5% tax on ₹199.10 (19910 paise)
  // Raw calculation: (19910 * 5) / 100 = 995.5 paise
  // Half-up rounding rounds 995.5 UP to 996 paise (₹9.96)
  // Total: 19910 + 996 = 20896 paise (₹208.96)
  const clientHalfUp = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: 5.0,
      is_packaging_fee_enabled: true,
      packaging_fee_amount: 10.05, // 1005 paise
    },
  });

  const resHalfUp = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-199-10",
          quantity: 1, // 19910 paise
        },
      ],
    },
    { supabaseClient: clientHalfUp }
  );

  assert.strictEqual(resHalfUp.success, true);
  assert.strictEqual(resHalfUp.quote?.itemsSubtotalPaise, 19910);
  assert.strictEqual(resHalfUp.quote?.taxAmountPaise, 996, "995.5 paise must round up to 996 paise");
  assert.strictEqual(resHalfUp.quote?.taxAmount, 9.96);
  assert.strictEqual(resHalfUp.quote?.packagingFeeAmountPaise, 1005);
  assert.strictEqual(resHalfUp.quote?.packagingFeeAmount, 10.05);

  // Total: 19910 + 996 + 1005 = 21911 paise = ₹219.11
  assert.strictEqual(resHalfUp.quote?.totalAmountPaise, 21911);
  assert.strictEqual(resHalfUp.quote?.totalAmount, 219.11);

  // Mathematical identity check: subtotal + tax + packaging === total
  const q = resHalfUp.quote;
  assert.ok(q, "Quote must be present");
  assert.strictEqual(
    q.itemsSubtotalPaise + q.taxAmountPaise + q.packagingFeeAmountPaise,
    q.totalAmountPaise,
    "Mathematical identity: itemsSubtotalPaise + taxAmountPaise + packagingFeeAmountPaise === totalAmountPaise"
  );
  console.log("  ✔ Half-up rounding: 995.5 paise rounded up to 996 paise; total 21911 paise (₹219.11) exact.");
  passedCount++;
})();

// AUDIT SCENARIO 6: Decimal tax rate (5.5% / 550 Basis Points) and rounding boundary
console.log("\nAUDIT SCENARIO 6: Decimal tax rate (5.5% / 550 Basis Points) & exact rounding boundary");
(async () => {
  // Pure function unit checks
  const taxRateBps = toBasisPoints(5.5);
  assert.strictEqual(taxRateBps, 550, "5.5% must convert to 550 basis points");
  assert.strictEqual(fromBasisPoints(550), 5.5, "550 basis points must convert to 5.5%");

  // Rounding boundary check on ₹199.00 (19900 paise):
  // Raw tax: 19900 * 550 / 10000 = 1094.5 paise
  // Half-up rounding on exact 0.5 fractional paise boundary rounds UP to 1095 paise (₹10.95)
  const taxOn199Paise = calculateTaxPaise(19900, 550, true);
  assert.strictEqual(taxOn199Paise, 1095, "1094.5 paise at 0.5 boundary must round half-up to 1095 paise");
  assert.strictEqual(fromPaise(taxOn199Paise), 10.95);

  // Exact integer boundary check on ₹200.00 (20000 paise):
  // Raw tax: 20000 * 550 / 10000 = 1100 paise (exact whole paise)
  const taxOn200Paise = calculateTaxPaise(20000, 550, true);
  assert.strictEqual(taxOn200Paise, 1100, "20000 * 550 / 10000 must be exactly 1100 paise");
  assert.strictEqual(fromPaise(taxOn200Paise), 11.0);

  // End-to-end DB validation engine check with decimal tax rate (5.5%)
  const clientDecimalTax = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: 5.5,
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-beef-single",
          quantity: 1, // 199.00 -> 19900 paise
        },
      ],
    },
    { supabaseClient: clientDecimalTax }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.isTaxEnabled, true);
  assert.strictEqual(res.quote?.taxPercentage, 5.5);
  assert.strictEqual(res.quote?.taxRateBasisPoints, 550);
  assert.strictEqual(res.quote?.itemsSubtotalPaise, 19900);
  assert.strictEqual(res.quote?.itemsSubtotal, 199.0);
  assert.strictEqual(res.quote?.taxAmountPaise, 1095);
  assert.strictEqual(res.quote?.taxAmount, 10.95);
  assert.strictEqual(res.quote?.totalAmountPaise, 20995); // 19900 + 1095
  assert.strictEqual(res.quote?.totalAmount, 209.95);
  console.log("  ✔ 5.5% decimal tax (550 bps) on ₹199.00: 1094.5 paise rounded half-up to 1095 paise (₹10.95), total ₹209.95.");
  passedCount++;
})();

// AUDIT SCENARIO 7: Database monetary decimal values with >2 decimal places policy
console.log("\nAUDIT SCENARIO 7: Policy verification for monetary values containing >2 decimal places");
(async () => {
  // Pure function unit checks:
  // Policy: Fractional paise >= 0.5 round half-up; < 0.5 round down.
  assert.strictEqual(toPaise(199.125), 19913, "199.125 (0.5 fractional paise) must round up to 19913 paise");
  assert.strictEqual(toPaise("199.125"), 19913, "'199.125' string must round up to 19913 paise");
  assert.strictEqual(toPaise(199.999), 20000, "199.999 must round up to 20000 paise");

  assert.strictEqual(toPaise(199.124), 19912, "199.124 (<0.5 fractional paise) must round down to 19912 paise");
  assert.strictEqual(toPaise("199.124"), 19912, "'199.124' string must round down to 19912 paise");
  assert.strictEqual(toPaise(199.001), 19900, "199.001 must round down to 19900 paise");

  // End-to-end DB validation engine check with variants having >2 decimal places
  const clientMoreDecimals = createMockSupabase({
    variants: {
      "var-three-dec-up": {
        id: "var-three-dec-up",
        product_id: "prod-og-beef",
        name: "Fractional Patty Up",
        price: 199.125, // 19913 paise
        is_active: true,
      },
      "var-three-dec-down": {
        id: "var-three-dec-down",
        product_id: "prod-og-beef",
        name: "Fractional Patty Down",
        price: 199.124, // 19912 paise
        is_active: true,
      },
    },
  });

  const resUp = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [{ productId: "prod-og-beef", variantId: "var-three-dec-up", quantity: 1 }],
    },
    { supabaseClient: clientMoreDecimals }
  );

  assert.strictEqual(resUp.success, true);
  assert.strictEqual(resUp.quote?.items[0].baseVariantPricePaise, 19913);
  assert.strictEqual(resUp.quote?.items[0].baseVariantPrice, 199.13);

  const resDown = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [{ productId: "prod-og-beef", variantId: "var-three-dec-down", quantity: 1 }],
    },
    { supabaseClient: clientMoreDecimals }
  );

  assert.strictEqual(resDown.success, true);
  assert.strictEqual(resDown.quote?.items[0].baseVariantPricePaise, 19912);
  assert.strictEqual(resDown.quote?.items[0].baseVariantPrice, 199.12);

  console.log("  ✔ Explicit policy for >2 decimal places: 199.125 -> 19913 paise (₹199.13), 199.124 -> 19912 paise (₹199.12).");
  passedCount++;
})();

// AUDIT SCENARIO 8: PostgreSQL NUMERIC Decimal-String Intake (No Float Conversion)
console.log("\nAUDIT SCENARIO 8: Direct PostgreSQL NUMERIC decimal-string parsing (No JS Number conversion)");
(async () => {
  // Pure string decomposition verification
  assert.strictEqual(toPaise("199.10"), 19910, "toPaise('199.10') must directly yield 19910 paise");
  assert.strictEqual(toPaise("199.125"), 19913, "toPaise('199.125') must directly yield 19913 paise (half-up)");
  assert.strictEqual(toBasisPoints("5.50"), 550, "toBasisPoints('5.50') must directly yield 550 bps");
  assert.strictEqual(toBasisPoints("18.00"), 1800, "toBasisPoints('18.00') must directly yield 1800 bps");

  // End-to-end DB validation engine check where mock DB returns strings for NUMERIC columns
  const clientNumericStrings = createMockSupabase({
    storeSettings: {
      is_tax_enabled: true,
      tax_percentage: "5.50", // string from NUMERIC(5, 2)
      is_packaging_fee_enabled: true,
      packaging_fee_amount: "15.00", // string from NUMERIC(10, 2)
    },
    variants: {
      "var-string-price": {
        id: "var-string-price",
        product_id: "prod-og-beef",
        name: "String Priced Patty",
        price: "199.10", // string from NUMERIC(10, 2)
        is_active: true,
      },
    },
    options: {
      "opt-string-addon": {
        id: "opt-string-addon",
        group_id: "grp-extras",
        name: "String Priced Addon",
        price_delta: "25.20", // string from NUMERIC(10, 2)
        is_available: true,
        customisation_groups: {
          id: "grp-extras",
          name: "Extra Add-ons",
          max_selection: 5,
          min_selection: 0,
          is_required: false,
        },
      },
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [
        {
          productId: "prod-og-beef",
          variantId: "var-string-price",
          quantity: 1,
          customisationOptionIds: ["opt-string-addon"],
        },
      ],
    },
    { supabaseClient: clientNumericStrings }
  );

  assert.strictEqual(res.success, true);
  // Unit price: 19910 + 2520 = 22430 paise (₹224.30)
  assert.strictEqual(res.quote?.items[0].unitPricePaise, 22430);
  assert.strictEqual(res.quote?.items[0].unitPrice, 224.30);
  assert.strictEqual(res.quote?.itemsSubtotalPaise, 22430);
  assert.strictEqual(res.quote?.itemsSubtotal, 224.30);

  // Tax: 5.5% (550 bps) on 22430 paise: (22430 * 550 + 5000) / 10000 = (12336500 + 5000) / 10000 = 1234 paise (₹12.34)
  assert.strictEqual(res.quote?.taxRateBasisPoints, 550);
  assert.strictEqual(res.quote?.taxAmountPaise, 1234);
  assert.strictEqual(res.quote?.taxAmount, 12.34);

  // Packaging fee: "15.00" -> 1500 paise (₹15.00)
  assert.strictEqual(res.quote?.packagingFeeAmountPaise, 1500);
  assert.strictEqual(res.quote?.packagingFeeAmount, 15.00);

  // Total: 22430 + 1234 + 1500 = 25164 paise (₹251.64)
  assert.strictEqual(res.quote?.totalAmountPaise, 25164);
  assert.strictEqual(res.quote?.totalAmount, 251.64);

  // Mathematical identity
  assert.strictEqual(
    res.quote?.itemsSubtotalPaise + res.quote?.taxAmountPaise + res.quote?.packagingFeeAmountPaise,
    res.quote?.totalAmountPaise
  );

  console.log("  ✔ PostgreSQL NUMERIC strings ('199.10', '199.125', '5.50', '18.00') parsed directly with 100% precision.");
  passedCount++;
})();

// AUDIT SCENARIO 9: Maximum Supported Database Monetary Values (PostgreSQL NUMERIC(10, 2) & NUMERIC(5, 2))
console.log("\nAUDIT SCENARIO 9: Maximum supported database monetary values (PostgreSQL NUMERIC limits)");
(async () => {
  // PostgreSQL NUMERIC(10, 2): 99,999,999.99 Rupees (9,999,999,999 Paise)
  assert.strictEqual(MAX_SUPPORTED_PAISE, 9999999999);
  assert.strictEqual(toPaise("99999999.99"), 9999999999, "toPaise('99999999.99') must equal 9999999999 paise");
  assert.strictEqual(toPaise(99999999.99), 9999999999, "toPaise(99999999.99) must equal 9999999999 paise");
  assert.strictEqual(fromPaise(9999999999), 99999999.99, "fromPaise(9999999999) must equal 99999999.99 rupees");
  assert.strictEqual(parseDecimalToUnits("99999999.99", 2, MAX_SUPPORTED_PAISE), 9999999999);

  // PostgreSQL NUMERIC(5, 2): 999.99% (99,999 Basis Points)
  assert.strictEqual(MAX_SUPPORTED_TAX_BPS, 99999);
  assert.strictEqual(toBasisPoints("999.99"), 99999, "toBasisPoints('999.99') must equal 99999 bps");
  assert.strictEqual(fromBasisPoints(99999), 999.99, "fromBasisPoints(99999) must equal 999.99%");

  // Arithmetic at maximum limits
  assert.strictEqual(calculateLineSubtotalPaise(9999999999, 1), 9999999999);
  assert.strictEqual(calculateUnitPricePaise(9999999999, []), 9999999999);
  assert.strictEqual(calculatePackagingFeePaise("99999999.99", true), 9999999999);

  // End-to-end checkout validation engine at max DB price
  const clientMaxDb = createMockSupabase({
    variants: {
      "var-max-price": {
        id: "var-max-price",
        product_id: "prod-og-beef",
        name: "Max DB Priced Item",
        price: "99999999.99",
        is_active: true,
      },
    },
  });

  const res = await validateCheckoutOrder(
    {
      orderType: "takeaway",
      customer: { name: "Rohan", phone: "9876543210" },
      items: [{ productId: "prod-og-beef", variantId: "var-max-price", quantity: 1 }],
    },
    { supabaseClient: clientMaxDb }
  );

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.quote?.items[0].baseVariantPricePaise, 9999999999);
  assert.strictEqual(res.quote?.items[0].baseVariantPrice, 99999999.99);
  assert.strictEqual(res.quote?.itemsSubtotalPaise, 9999999999);
  assert.strictEqual(res.quote?.itemsSubtotal, 99999999.99);
  assert.strictEqual(res.quote?.totalAmountPaise, 9999999999);
  assert.strictEqual(res.quote?.totalAmount, 99999999.99);

  console.log("  ✔ Maximum supported database monetary values (₹99,999,999.99 / 9,999,999,999 paise) handled with 100% precision.");
  passedCount++;
})();

// AUDIT SCENARIO 10: Values Exceeding Safe Integer Limits & Supported DB Monetary Limits
console.log("\nAUDIT SCENARIO 10: Values exceeding safe integer limits and supported DB limits");
(async () => {
  // A. JavaScript Safe Integer limits in parseDecimalToUnits
  assert.strictEqual(MAX_SAFE_INTEGER, 9007199254740991);
  assert.strictEqual(parseDecimalToUnits("9007199254740991", 0), 9007199254740991, "MAX_SAFE_INTEGER at scale 0 is valid");
  assert.strictEqual(parseDecimalToUnits("9007199254740992", 0), 0, "MAX_SAFE_INTEGER + 1 must be rejected");
  assert.strictEqual(parseDecimalToUnits(9007199254740992, 0), 0, "Unsafe number input must be rejected");

  // Rounding carry that pushes a safe whole number past MAX_SAFE_INTEGER
  assert.strictEqual(parseDecimalToUnits("9007199254740991.5", 0), 0, "Rounding carry exceeding safe integer must be rejected");
  assert.strictEqual(parseDecimalToUnits("90071992547409.915", 2), 0, "Scaled & rounded result 9007199254740992 must be rejected");

  // Astronomical inputs (long digit strings > 16 characters)
  assert.strictEqual(parseDecimalToUnits("999999999999999999", 0), 0, "18-digit string must be rejected");
  assert.strictEqual(parseDecimalToUnits("100000000000000000000", 2), 0, "21-digit string must be rejected");
  assert.strictEqual(toPaise("9007199254740992"), 0, "toPaise with unsafe integer must safely return 0");
  assert.strictEqual(toPaise("10000000000000000000"), 0, "toPaise with 19 digits must return 0");

  // B. Database monetary limits exceeded (NUMERIC(10, 2) max is 99,999,999.99)
  assert.strictEqual(toPaise("100000000.00"), 0, "Values exceeding NUMERIC(10, 2) max must return 0");
  assert.strictEqual(toPaise("100000000"), 0, "Whole rupee exceeding NUMERIC(10, 2) max must return 0");
  assert.strictEqual(toPaise("99999999.995"), 0, "Rounding carry pushing value over NUMERIC(10, 2) max must return 0");
  assert.strictEqual(toBasisPoints("1000.00"), 0, "Tax rate exceeding NUMERIC(5, 2) max (999.99%) must return 0");
  assert.strictEqual(fromPaise(10000000000), 0, "fromPaise exceeding MAX_SUPPORTED_PAISE must return 0");

  // C. Tax multiplication & numerator overflow defense
  assert.strictEqual(calculateTaxPaise(Number.MAX_SAFE_INTEGER, 500, true), 0, "Overflowing tax multiplication must return 0");
  assert.strictEqual(calculateTaxPaise(1000000000000, 10000, true), 0, "Tax numerator > MAX_SAFE_INTEGER must return 0");

  // D. Arithmetic overflows
  assert.strictEqual(calculateTotalPaise(Number.MAX_SAFE_INTEGER, 100, 0), 0, "Total overflow must return 0");
  assert.strictEqual(calculateTotalPaise(9999999900, 100, 1), 0, "Total exceeding MAX_SUPPORTED_PAISE must return 0");
  assert.throws(
    () => calculateLineSubtotalPaise(Number.MAX_SAFE_INTEGER, 2, Number.MAX_SAFE_INTEGER),
    /exceeds maximum supported monetary limit/,
    "Line subtotal overflowing MAX_SAFE_INTEGER must throw"
  );
  assert.throws(
    () => calculateLineSubtotalPaise(9999999999, 2),
    /exceeds maximum supported monetary limit/,
    "Line subtotal exceeding MAX_SUPPORTED_PAISE must throw"
  );
  assert.throws(
    () => calculateLineSubtotalPaise(Number.MAX_SAFE_INTEGER, 1),
    /Unit price must be a non-negative safe integer within limits/,
    "Unit price exceeding MAX_SUPPORTED_PAISE must throw"
  );

  console.log("  ✔ Values exceeding safe integer limits and database limits safely rejected without silent truncation.");
  passedCount++;
})();

// AUDIT SCENARIO 11: Rounding Carry into the Whole-Number Portion
console.log("\nAUDIT SCENARIO 11: Rounding carry into the whole-number portion");
(() => {
  // Rounding carry from fractional paise into whole rupee
  assert.strictEqual(toPaise("0.999"), 100, "toPaise('0.999') must carry into whole unit: 100 paise (₹1.00)");
  assert.strictEqual(toPaise("0.995"), 100, "toPaise('0.995') must carry into whole unit: 100 paise (₹1.00)");
  assert.strictEqual(toPaise("199.995"), 20000, "toPaise('199.995') must carry into whole unit: 20000 paise (₹200.00)");
  assert.strictEqual(toPaise("99.999"), 10000, "toPaise('99.999') must carry into whole unit: 10000 paise (₹100.00)");

  // No carry when rounding down
  assert.strictEqual(toPaise("0.994"), 99, "toPaise('0.994') must round down without carry: 99 paise (₹0.99)");
  assert.strictEqual(toPaise("199.994"), 19999, "toPaise('199.994') must round down: 19999 paise (₹199.99)");

  // Carry into whole percentage basis points
  assert.strictEqual(toBasisPoints("4.995"), 500, "toBasisPoints('4.995') must carry to 500 bps (5.00%)");
  assert.strictEqual(toBasisPoints("17.999"), 1800, "toBasisPoints('17.999') must carry to 1800 bps (18.00%)");
  assert.strictEqual(toBasisPoints("4.994"), 499, "toBasisPoints('4.994') must round down to 499 bps (4.99%)");

  console.log("  ✔ Fractional rounding carries into the whole-number portion seamlessly across paise and basis points.");
  passedCount++;
})();

// AUDIT SCENARIO 12: Invalid and Negative Values
console.log("\nAUDIT SCENARIO 12: Invalid and negative values");
(() => {
  // Negative values strictly return 0
  assert.strictEqual(toPaise("-199.10"), 0, "Negative price must return 0");
  assert.strictEqual(toPaise("-0.01"), 0, "Negative fractional price must return 0");
  assert.strictEqual(toPaise(-50), 0, "Negative number must return 0");
  assert.strictEqual(toBasisPoints("-5.00"), 0, "Negative tax rate must return 0");
  assert.strictEqual(fromPaise(-100), 0, "fromPaise with negative value must return 0");
  assert.strictEqual(fromBasisPoints(-500), 0, "fromBasisPoints with negative value must return 0");

  // Non-numeric and malformed strings
  assert.strictEqual(toPaise("abc"), 0, "'abc' must return 0");
  assert.strictEqual(toPaise("12.34.56"), 0, "Multiple decimal dots must return 0");
  assert.strictEqual(toPaise("$199.00"), 0, "Currency symbols must return 0");
  assert.strictEqual(toPaise("NaN"), 0, "'NaN' string must return 0");
  assert.strictEqual(toPaise("Infinity"), 0, "'Infinity' string must return 0");
  assert.strictEqual(toPaise("-Infinity"), 0, "'-Infinity' string must return 0");
  assert.strictEqual(toPaise(NaN), 0, "NaN number must return 0");
  assert.strictEqual(toPaise(Infinity), 0, "Infinity number must return 0");
  assert.strictEqual(toPaise(null), 0, "null must return 0");
  assert.strictEqual(toPaise(undefined), 0, "undefined must return 0");
  assert.strictEqual(toPaise(""), 0, "Empty string must return 0");
  assert.strictEqual(toBasisPoints("abc"), 0, "'abc' tax rate must return 0");
  assert.strictEqual(toBasisPoints(null), 0, "null tax rate must return 0");
  assert.strictEqual(toBasisPoints(undefined), 0, "undefined tax rate must return 0");
  assert.strictEqual(fromPaise(NaN), 0, "fromPaise(NaN) must return 0");
  assert.strictEqual(fromPaise(Infinity), 0, "fromPaise(Infinity) must return 0");
  assert.strictEqual(fromBasisPoints(NaN), 0, "fromBasisPoints(NaN) must return 0");
  assert.strictEqual(fromBasisPoints(Infinity), 0, "fromBasisPoints(Infinity) must return 0");

  // Line item validation guards
  assert.throws(() => calculateLineSubtotalPaise(-100, 1), /Unit price must be a non-negative safe integer/);
  assert.throws(() => calculateLineSubtotalPaise(100, 0), /Quantity must be a positive integer/);
  assert.throws(() => calculateLineSubtotalPaise(100, -2), /Quantity must be a positive integer/);
  assert.throws(() => calculateLineSubtotalPaise(100, 1.5), /Quantity must be a positive integer/);

  console.log("  ✔ All negative, NaN, Infinity, malformed, and non-numeric values safely rejected.");
  passedCount++;
})();


// Ensure all async tests complete
setTimeout(() => {
  console.log("\n================================================================================");
  console.log(`ALL ${passedCount} STAGE 5A AUDIT SCENARIOS PASSED SUCCESSFULLY!`);
  console.log("================================================================================\n");
}, 300);

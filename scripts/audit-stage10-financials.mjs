// ============================================================================
// 404.cafe — Stage 10 Financial & Security Audit Suite
// Path: scripts/audit-stage10-financials.mjs
// Independent verification of financial calculations, refund integrity,
// COGS immutability, audit logging security, and role-based data access
// ============================================================================

import { execSync, exec } from "node:child_process";
import { register } from "node:module";

register("./resolve-alias.mjs", import.meta.url);

const PG_PORT = process.env.PGPORT || "5433";
const PG_USER = process.env.PGUSER || "postgres";
const PG_DATABASE = process.env.PGDATABASE || "postgres";

const OUTLET_ID = "00000000-0000-0000-0000-000000000001";
const OWNER_ID = "00000000-0000-0000-0000-000000000010";
const MANAGER_ID = "00000000-0000-0000-0000-000000000020";
const KITCHEN_ID = "00000000-0000-0000-0000-000000000030";
const CUSTOMER_ID = "00000000-0000-0000-0000-000000000040";

function runPsql(sql) {
  const cmd = `psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DATABASE} -t -A -v ON_ERROR_STOP=1`;
  return execSync(cmd, { input: sql, encoding: "utf-8" }).trim();
}

function runPsqlAsync(sql) {
  return new Promise((resolve) => {
    exec(`psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DATABASE} -v ON_ERROR_STOP=1 -c "${sql.replace(/"/g, '\\"')}"`, (err, stdout, stderr) => {
      resolve({ err, stdout, stderr });
    });
  });
}

function runPsqlValue(sql) {
  const raw = runPsql(sql);
  const match = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return match ? match[0] : raw.split("\n")[0].trim();
}

function runPsqlJson(sql) {
  const trimmed = sql.trim().replace(/;\s*$/, "");
  const query = `SELECT COALESCE(json_agg(sub_q), '[]'::json) FROM (${trimmed}) sub_q;`;
  const raw = runPsql(query);
  return JSON.parse(raw);
}

let passedAssertions = 0;
let failedAssertions = 0;

function assert(condition, description) {
  if (condition) {
    console.log(`  ✓ ${description}`);
    passedAssertions++;
  } else {
    console.error(`  ✗ FAIL: ${description}`);
    failedAssertions++;
  }
}

async function runAudit() {
  console.log("====================================================================");
  console.log("404.cafe — STAGE 10: INDEPENDENT FINANCIAL & SECURITY AUDIT");
  console.log("====================================================================\n");

  // Ensure test users exist with roles
  runPsql(`
    INSERT INTO user_profiles (id, outlet_id, role, full_name, phone_number)
    VALUES
      ('${OWNER_ID}', '${OUTLET_ID}', 'owner', 'Audit Owner', '9999900010'),
      ('${MANAGER_ID}', '${OUTLET_ID}', 'manager', 'Audit Manager', '9999900020'),
      ('${KITCHEN_ID}', '${OUTLET_ID}', 'kitchen_staff', 'Audit Kitchen', '9999900030'),
      ('${CUSTOMER_ID}', '${OUTLET_ID}', 'customer', 'Audit Customer', '9999900040')
    ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
  `);

  // Import API route handlers directly
  const { GET: getSalesSummary } = await import("../app/api/admin/sales/summary/route.ts");
  const { GET: getSalesExport } = await import("../app/api/admin/sales/export/route.ts");
  const { GET: getAnalytics } = await import("../app/api/admin/analytics/route.ts");
  const { GET: getExpenses, POST: postExpenses } = await import("../app/api/admin/expenses/route.ts");
  const { GET: getOrders } = await import("../app/api/admin/orders/route.ts");

  // --------------------------------------------------------------------------
  // AUDIT SECTION 1: Gateway Fee Calculation & Distinction
  // --------------------------------------------------------------------------
  console.log("--- AUDIT SECTION 1: Gateway Fee Calculation & Separation ---");
  {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=today", {
      headers: { "x-staff-role": "owner", "x-staff-id": OWNER_ID },
    });
    const res = await getSalesSummary(req);
    const data = await res.json();
    const metrics = data.metrics;

    assert(typeof metrics.recordedGatewayFees === "number", "Sales metrics exposes explicit recordedGatewayFees");
    assert(typeof metrics.estimatedGatewayFees === "number", "Sales metrics exposes explicit estimatedGatewayFees");
    assert(typeof metrics.isGatewayFeeEstimated === "boolean", "Sales metrics indicates whether fee is estimated (isGatewayFeeEstimated)");
    assert(metrics.gatewayFeeRatePercent === 2.36, "Gateway fee estimate uses configurable rate (2.36%)");

    // Net sales must NOT have estimated fees subtracted and must NOT double-subtract discounts (clamp removed: net sales can be negative)
    const expectedNet = Math.round((metrics.grossSales - metrics.totalRefunds) * 100) / 100;
    assert(metrics.netSales === expectedNet, "Estimated gateway fees are NOT silently deducted from Net Realized Sales");

    // Check Analytics Operating Surplus breakdown
    const reqAn = new Request("http://localhost:3000/api/admin/analytics?period=today", {
      headers: { "x-staff-role": "owner", "x-staff-id": OWNER_ID },
    });
    const resAn = await getAnalytics(reqAn);
    const dataAn = await resAn.json();
    const profit = dataAn.profit;

    if (profit) {
      assert(profit.recordedGatewayFees !== undefined, "Analytics profit includes separate recordedGatewayFees");
      assert(profit.estimatedGatewayFees !== undefined, "Analytics profit includes separate estimatedGatewayFees");
      assert(typeof profit.recordedOpex === "number", "Recorded OPEX is strictly segregated from gateway fees");
      assert(!profit.disclaimer.includes("Audited Net Profit"), "Does NOT claim audited or accounting net profit");
    }
  }

  // --------------------------------------------------------------------------
  // AUDIT SECTION 2: Sales, Payments and Refund Integrity (10 Scenarios)
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 2: Sales, Payments & Refund Integrity (10 Scenarios) ---");

  // Setup unique test orders and payments
  const now = new Date();
  const isoTime = now.toISOString();

  // Scenario 1: Successful payment with no refund
  const s1Token = "S1_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s1OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s1Token}', 'completed', 'S1 Customer', '9876500011', 500.00, 0.00, 0.00, 0.00, 500.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s1OrderId}', 'sess_s1', 'merch_s1_${s1Token}', 'cf_s1_${s1Token}', 'SUCCESS', 500.00, '${isoTime}');
  `);

  // Scenario 2: Failed payment
  const s2Token = "S2_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s2OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s2Token}', 'cancelled', 'S2 Customer', '9876500012', 300.00, 0.00, 0.00, 0.00, 300.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount)
    VALUES ('${s2OrderId}', 'sess_s2', 'merch_s2_${s2Token}', 'cf_s2_${s2Token}', 'FAILED', 300.00);
  `);

  // Scenario 3: Pending payment
  const s3Token = "S3_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s3OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s3Token}', 'pending_payment', 'S3 Customer', '9876500013', 450.00, 0.00, 0.00, 0.00, 450.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount)
    VALUES ('${s3OrderId}', 'sess_s3', 'merch_s3_${s3Token}', 'cf_s3_${s3Token}', 'PENDING', 450.00);
  `);

  // Scenario 4: Cancelled unpaid order
  const s4Token = "S4_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s4OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s4Token}', 'cancelled', 'S4 Customer', '9876500014', 600.00, 0.00, 0.00, 0.00, 600.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);

  // Scenario 5: Cancelled order with a successful payment (captured funds before cancellation)
  const s5Token = "S5_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s5OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s5Token}', 'cancelled', 'S5 Customer', '9876500015', 700.00, 0.00, 0.00, 0.00, 700.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s5OrderId}', 'sess_s5', 'merch_s5_${s5Token}', 'cf_s5_${s5Token}', 'SUCCESS', 700.00, '${isoTime}');
  `);

  // Scenario 6: Fully refunded successful payment
  const s6Token = "S6_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s6OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s6Token}', 'refunded', 'S6 Customer', '9876500016', 400.00, 0.00, 0.00, 0.00, 400.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  const s6PaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s6OrderId}', 'sess_s6', 'merch_s6_${s6Token}', 'cf_s6_${s6Token}', 'SUCCESS', 400.00, '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status)
    VALUES ('${s6PaymentId}', 'rf_s6_${s6Token}', 400.00, 'Customer cancellation', 'SUCCESS');
  `);

  // Scenario 7: Partially refunded successful payment
  const s7Token = "S7_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s7OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s7Token}', 'completed', 'S7 Customer', '9876500017', 800.00, 0.00, 0.00, 0.00, 800.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  const s7PaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s7OrderId}', 'sess_s7', 'merch_s7_${s7Token}', 'cf_s7_${s7Token}', 'SUCCESS', 800.00, '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status)
    VALUES ('${s7PaymentId}', 'rf_s7_${s7Token}', 250.00, 'Missing side item', 'SUCCESS');
  `);

  // Scenario 8: Multiple payment attempts on one payment
  const s8Token = "S8_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s8OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s8Token}', 'completed', 'S8 Customer', '9876500018', 350.00, 0.00, 0.00, 0.00, 350.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  const s8PaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s8OrderId}', 'sess_s8', 'merch_s8_${s8Token}', 'cf_s8_${s8Token}', 'SUCCESS', 350.00, '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payment_attempts (payment_id, cf_payment_id, payment_status, amount, is_processed)
    VALUES
      ('${s8PaymentId}', 'cf_att_1_${s8Token}', 'FAILED', 350.00, true),
      ('${s8PaymentId}', 'cf_att_2_${s8Token}', 'SUCCESS', 350.00, true);
  `);

  // Scenario 9: Multiple refund records against one payment
  const s9Token = "S9_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s9OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s9Token}', 'completed', 'S9 Customer', '9876500019', 1000.00, 0.00, 0.00, 0.00, 1000.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  const s9PaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s9OrderId}', 'sess_s9', 'merch_s9_${s9Token}', 'cf_s9_${s9Token}', 'SUCCESS', 1000.00, '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status)
    VALUES
      ('${s9PaymentId}', 'rf_s9_1_${s9Token}', 200.00, 'Partial refund 1', 'SUCCESS'),
      ('${s9PaymentId}', 'rf_s9_2_${s9Token}', 300.00, 'Partial refund 2', 'SUCCESS');
  `);

  // Scenario 10: Attempt refund exceeding paid amount (should be rejected by database trigger)
  let refundExceededBlocked = false;
  try {
    runPsql(`
      INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status)
      VALUES ('${s9PaymentId}', 'rf_s9_excess_${s9Token}', 600.00, 'Excess refund', 'PENDING');
    `);
  } catch (err) {
    if (err.message.includes("cannot exceed total payment amount") || err.message.includes("23514")) {
      refundExceededBlocked = true;
    }
  }

  // Verifications across Scenarios
  assert(refundExceededBlocked, "trg_validate_refund_amount database trigger prevents cumulative refunds exceeding payment amount (23514)");

  // Scenario 11: Attempt inserting a second SUCCESS payment for the same order (engine-level partial unique index)
  let duplicateSuccessBlocked = false;
  try {
    runPsql(`
      INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
      VALUES ('${s1OrderId}', 'sess_s1_dup', 'merch_s1_dup_${s1Token}', 'cf_s1_dup_${s1Token}', 'SUCCESS', 500.00, '${isoTime}');
    `);
  } catch (err) {
    if (err.message.includes("idx_payments_order_success_unique") || err.message.includes("23505")) {
      duplicateSuccessBlocked = true;
    }
  }
  assert(duplicateSuccessBlocked, "idx_payments_order_success_unique database index prevents duplicate successful payments for one order (23505)");

  // Scenario 12: Promotional discount money flow & no double-deduction in net sales
  const s12Token = "S12_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s12OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s12Token}', 'completed', 'Discount Customer', '9876500020', 600.00, 0.00, 0.00, 100.00, 500.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s12OrderId}', 'sess_s12', 'merch_s12_${s12Token}', 'cf_s12_${s12Token}', 'SUCCESS', 500.00, '${isoTime}');
  `);

  // Scenario 13: Concurrent refund attempts on the same payment (row-level locking serialization)
  const s13Token = "S13_" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const s13OrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${s13Token}', 'completed', 'Conc Customer', '9876500023', 500.00, 0.00, 0.00, 0.00, 500.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  const s13PaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${s13OrderId}', 'sess_s13', 'merch_s13_${s13Token}', 'cf_s13_${s13Token}', 'SUCCESS', 500.00, '${isoTime}')
    RETURNING id;
  `);

  const [conc1, conc2] = await Promise.all([
    runPsqlAsync(`INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status) VALUES ('${s13PaymentId}', 'rf_conc_1_${s13Token}', 300.00, 'conc 1', 'SUCCESS');`),
    runPsqlAsync(`INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status) VALUES ('${s13PaymentId}', 'rf_conc_2_${s13Token}', 300.00, 'conc 2', 'SUCCESS');`)
  ]);

  const oneSucceeded = (!conc1.err && conc2.err) || (conc1.err && !conc2.err);
  const failureReason = (conc1.err ? conc1.stderr : conc2.stderr) || "";
  const totalRecordedRefund = Number(runPsqlValue(`SELECT COALESCE(SUM(amount), 0) FROM refunds WHERE payment_id = '${s13PaymentId}';`));

  assert(oneSucceeded, "Concurrent refund race condition: exactly one refund succeeds and second is rejected");
  assert(failureReason.includes("cannot exceed total payment amount") || failureReason.includes("23514"), "Rejected concurrent refund failed with custom error 23514");
  assert(totalRecordedRefund === 300.00, "Total recorded refunds in database strictly equals ₹300.00 (never exceeds ₹500.00 payment)");

  // Query sales metrics
  const reqSc = new Request("http://localhost:3000/api/admin/sales/summary?period=today", {
    headers: { "x-staff-role": "owner", "x-staff-id": OWNER_ID },
  });
  const resSc = await getSalesSummary(reqSc);
  const dataSc = await resSc.json();
  const m = dataSc.metrics;

  assert(m.grossSales >= (500 + 700 + 400 + 800 + 350 + 1000 + 500 + 500), "Gross Sales includes all successful payments (S1, S5, S6, S7, S8, S9, S12, S13)");
  assert(m.totalRefunds >= (400 + 250 + 200 + 300 + 300), "Refunds total includes all successful refunds (S6, S7, S9_1, S9_2, S13)");
  assert(m.totalDiscounts >= 100.00, "Total discounts accurately tracks ₹100 promotional concession");
  assert(m.netSales === Math.round((m.grossSales - m.totalRefunds) * 100) / 100, "Net Sales accurately reconciles: Gross Sales - Total Refunds (no double-discount subtraction)");

  // Check historical order total immutability
  const originalTotal = runPsqlValue(`SELECT total_amount FROM orders WHERE id = '${s6OrderId}';`);
  assert(Number(originalTotal) === 400.00, "Historical order total remains strictly immutable after full refund (Commandment 11)");
  const s12OrderTotal = runPsqlValue(`SELECT total_amount FROM orders WHERE id = '${s12OrderId}';`);
  const s12Discount = runPsqlValue(`SELECT discount_amount FROM orders WHERE id = '${s12OrderId}';`);
  assert(Number(s12OrderTotal) === 500.00 && Number(s12Discount) === 100.00, "Historical order retains snapshot total_amount ₹500 and discount_amount ₹100");

  // --------------------------------------------------------------------------
  // AUDIT SECTION 3: Average Order Value (AOV) Methodology
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 3: Average Order Value (AOV) Methodology ---");
  {
    assert(m.averageOrderValue === Math.round((m.grossSales / m.paidOrdersCount) * 100) / 100, "Gross AOV correctly equals grossSales / paidOrdersCount");
    assert(typeof m.netAverageOrderValue === "number", "Net AOV is provided as a distinct separated metric");
    assert(m.aovMethodology.includes("Gross AOV") && m.aovMethodology.includes("Net AOV"), "AOV methodology documentation is exposed to the client");
  }

  // --------------------------------------------------------------------------
  // AUDIT SECTION 4: COGS & Historical Cost Snapshots
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 4: COGS & Historical Cost Snapshots ---");

  // 4.1 Create test product & variant
  const catId = runPsqlValue(`SELECT id FROM categories LIMIT 1;`);
  const testProdId = runPsqlValue(`
    INSERT INTO products (outlet_id, category_id, name, slug, is_active)
    VALUES ('${OUTLET_ID}', '${catId}', 'Audit Burger', 'audit-burger-${Date.now()}', true)
    RETURNING id;
  `);
  const testVariantWithRecipeId = runPsqlValue(`
    INSERT INTO product_variants (product_id, name, price, is_default, is_active)
    VALUES ('${testProdId}', 'Standard', 250.00, true, true)
    RETURNING id;
  `);
  const testVariantNoRecipeId = runPsqlValue(`
    INSERT INTO product_variants (product_id, name, price, is_default, is_active)
    VALUES ('${testProdId}', 'Secret Recipe', 300.00, false, true)
    RETURNING id;
  `);

  // Add ingredient & recipe for first variant
  const testIngId = runPsqlValue(`
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', 'Audit Bun ${Date.now()}', 'pcs', 15.00, 20.00)
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO recipes (product_variant_id, ingredient_id, quantity)
    VALUES ('${testVariantWithRecipeId}', '${testIngId}', 2.0);
  `); // Cost = 2 * 15 = 30.00

  // Verify database function fn_calculate_variant_recipe_cost
  const calcWithRecipe = runPsqlValue(`SELECT fn_calculate_variant_recipe_cost('${testVariantWithRecipeId}');`);
  const calcNoRecipe = runPsqlValue(`SELECT COALESCE(fn_calculate_variant_recipe_cost('${testVariantNoRecipeId}')::text, 'NULL');`);
  assert(Number(calcWithRecipe) === 30.00, "fn_calculate_variant_recipe_cost calculates exact BOM sum (2 * 15 = 30.00)");
  assert(calcNoRecipe === "NULL", "fn_calculate_variant_recipe_cost returns NULL when recipe does not exist");

  // Add ingredient with NULL cost_per_unit to verify hardened fn_calculate_variant_recipe_cost returns NULL
  const testIngNullCostId = runPsqlValue(`
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', 'Null Cost Ing ${Date.now()}', 'pcs', NULL, 10.00)
    RETURNING id;
  `);
  const testVariantNullBOMId = runPsqlValue(`
    INSERT INTO product_variants (product_id, name, price, is_default, is_active)
    VALUES ('${testProdId}', 'Null Cost Variant', 200.00, false, true)
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO recipes (product_variant_id, ingredient_id, quantity)
    VALUES ('${testVariantNullBOMId}', '${testIngNullCostId}', 1.0);
  `);
  const calcNullCost = runPsqlValue(`SELECT COALESCE(fn_calculate_variant_recipe_cost('${testVariantNullBOMId}')::text, 'NULL');`);
  assert(calcNullCost === "NULL", "fn_calculate_variant_recipe_cost returns NULL when any BOM ingredient has NULL cost_per_unit");

  // Insert order with recipe item
  const cogsOrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', 'C1_${Date.now()}', 'completed', 'COGS Customer', '9876500021', 250.00, 0.00, 0.00, 0.00, 250.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${cogsOrderId}', 'sess_c1', 'merch_c1_${Date.now()}', 'cf_c1_${Date.now()}', 'SUCCESS', 250.00, '${isoTime}');
  `);
  const orderItemId = runPsqlValue(`
    INSERT INTO order_items (order_id, product_id, product_variant_id, product_name_snapshot, variant_name_snapshot, unit_price_snapshot, quantity, item_total_snapshot, estimated_ingredient_cost_snapshot)
    VALUES ('${cogsOrderId}', '${testProdId}', '${testVariantWithRecipeId}', 'Audit Burger', 'Standard', 250.00, 1, 250.00, 30.0000)
    RETURNING id;
  `);

  // Verify cost snapshot immutability trigger
  let costEditBlocked = false;
  try {
    runPsql(`
      UPDATE order_items
      SET estimated_ingredient_cost_snapshot = 50.0000
      WHERE id = '${orderItemId}';
    `);
  } catch (err) {
    if (err.message.includes("immutable and cannot be modified") || err.message.includes("42501")) {
      costEditBlocked = true;
    }
  }
  assert(costEditBlocked, "trg_protect_order_item_cost_snapshot blocks modification of historical cost snapshot (42501)");

  // Change underlying ingredient cost to verify snapshot stays frozen
  runPsql(`UPDATE ingredients SET cost_per_unit = 99.00 WHERE id = '${testIngId}';`);
  const snapshotAfterIngChange = runPsqlValue(`SELECT estimated_ingredient_cost_snapshot FROM order_items WHERE id = '${orderItemId}';`);
  assert(Number(snapshotAfterIngChange) === 30.00, "Historical cost snapshot remains frozen at ₹30.00 after ingredient price changed to ₹99.00");

  // 4.4 Incomplete COGS test: order item with NULL cost snapshot withholds profit calculations
  const incompleteOrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', 'INC_${Date.now()}', 'completed', 'Incomplete Customer', '9876500022', 300.00, 0.00, 0.00, 0.00, 300.00, '${isoTime}', '${isoTime}')
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at)
    VALUES ('${incompleteOrderId}', 'sess_inc', 'merch_inc_${Date.now()}', 'cf_inc_${Date.now()}', 'SUCCESS', 300.00, '${isoTime}');
  `);
  runPsql(`
    INSERT INTO order_items (order_id, product_id, product_variant_id, product_name_snapshot, variant_name_snapshot, unit_price_snapshot, quantity, item_total_snapshot, estimated_ingredient_cost_snapshot)
    VALUES ('${incompleteOrderId}', '${testProdId}', '${testVariantNoRecipeId}', 'Secret Burger', 'Secret Recipe', 300.00, 1, 300.00, NULL);
  `);

  const reqIncomplete = new Request("http://localhost:3000/api/admin/analytics?period=today", {
    headers: { "x-staff-role": "owner", "x-staff-id": OWNER_ID },
  });
  const resIncomplete = await getAnalytics(reqIncomplete);
  const dataIncomplete = await resIncomplete.json();
  assert(dataIncomplete.profit.cogsAvailable === false, "Incomplete recipe snapshots mark cogsAvailable as false");
  assert(dataIncomplete.profit.cogsStatus === "incomplete", "COGS status indicates incomplete recipe data");
  assert(dataIncomplete.profit.operatingSurplus === null, "Operating surplus is withheld (null) when COGS is incomplete");
  assert(dataIncomplete.profit.disclaimer.includes("unavailable"), "Accounting disclaimer warns that COGS is unavailable");

  // Clean up incomplete test fixture
  runPsql(`
    DELETE FROM order_items WHERE order_id = '${incompleteOrderId}';
    DELETE FROM payments WHERE order_id = '${incompleteOrderId}';
    DELETE FROM orders WHERE id = '${incompleteOrderId}';
  `);

  // --------------------------------------------------------------------------
  // AUDIT SECTION 5: Expense Audit Logging & Database Security
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 5: Expense Audit Logging & Database Security ---");

  // 5.1 Direct INSERT into audit_logs by authenticated users must fail (RLS error 42501)
  let directAuditInsertBlocked = false;
  try {
    runPsql(`
      SET ROLE authenticated;
      SET LOCAL request.jwt.claims = '{"sub": "${MANAGER_ID}", "role": "authenticated"}';
      INSERT INTO audit_logs (outlet_id, actor_id, entity_type, entity_id, action)
      VALUES ('${OUTLET_ID}', '${MANAGER_ID}', 'expense', '${MANAGER_ID}', 'create');
      RESET ROLE;
    `);
  } catch (err) {
    if (err.message.includes("policy") || err.message.includes("permission denied") || err.message.includes("42501")) {
      directAuditInsertBlocked = true;
    }
  }
  assert(directAuditInsertBlocked, "Authenticated users cannot forge audit entries directly (RLS blocks direct INSERT)");

  // 5.2 Trigger writes automatically via SECURITY DEFINER on expense mutation
  const auditExpId = runPsqlValue(`
    INSERT INTO expenses (outlet_id, category, amount, payment_mode, description, incurred_on, logged_by)
    VALUES ('${OUTLET_ID}', 'maintenance', 1500.00, 'upi', 'Deep fryer service', '2026-11-21', '${OWNER_ID}')
    RETURNING id;
  `);

  const auditRecord = runPsqlJson(`
    SELECT action, before_state, after_state, actor_id, outlet_id
    FROM audit_logs
    WHERE entity_type = 'expense' AND entity_id = '${auditExpId}' AND action = 'create'
    LIMIT 1;
  `);
  assert(auditRecord.length === 1, "fn_audit_expense_mutation trigger logged 'create' event automatically via SECURITY DEFINER");
  assert(auditRecord[0].after_state.amount === 1500.0, "Audit log after_state contains exact expense JSONB snapshot");

  // 5.3 Modifying or deleting audit records is strictly blocked
  let auditUpdateBlocked = false;
  try {
    runPsql(`
      SET ROLE authenticated;
      UPDATE audit_logs SET action = 'tampered' WHERE entity_id = '${auditExpId}';
      RESET ROLE;
    `);
  } catch (err) {
    auditUpdateBlocked = true;
  }
  assert(auditUpdateBlocked, "Users cannot modify historical audit records (RLS blocks UPDATE)");

  let auditDeleteBlocked = false;
  try {
    runPsql(`
      SET ROLE authenticated;
      DELETE FROM audit_logs WHERE entity_id = '${auditExpId}';
      RESET ROLE;
    `);
  } catch (err) {
    auditDeleteBlocked = true;
  }
  assert(auditDeleteBlocked, "Users cannot delete historical audit records (RLS blocks DELETE)");

  // --------------------------------------------------------------------------
  // AUDIT SECTION 6: Manager Financial-Access Boundary
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 6: Manager Financial-Access Boundary ---");

  // 6.1 Manager attempting historical sales query via parameter override
  let managerHistoricalSalesBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=30days", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getSalesSummary(req);
    if (res.status === 403) managerHistoricalSalesBlocked = true;
  } catch (err) {
    if (err.status === 403) managerHistoricalSalesBlocked = true;
  }
  assert(managerHistoricalSalesBlocked, "Manager requesting 30-day sales is rejected with HTTP 403 Forbidden");

  // 6.2 Manager attempting custom date sales query
  let managerCustomSalesBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=custom&startDate=2025-01-01&endDate=2025-01-31", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getSalesSummary(req);
    if (res.status === 403) managerCustomSalesBlocked = true;
  } catch (err) {
    if (err.status === 403) managerCustomSalesBlocked = true;
  }
  assert(managerCustomSalesBlocked, "Manager requesting custom historical date range is rejected with HTTP 403 Forbidden");

  // 6.3 Manager attempting CSV Export
  let managerCsvBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/export?type=orders&period=today", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getSalesExport(req);
    if (res.status === 403) managerCsvBlocked = true;
  } catch (err) {
    if (err.status === 403) managerCsvBlocked = true;
  }
  assert(managerCsvBlocked, "Manager requesting CSV export is strictly rejected with HTTP 403 Forbidden");

  // 6.4 Manager analytics response masks profit and margin as null
  {
    const req = new Request("http://localhost:3000/api/admin/analytics?period=today", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getAnalytics(req);
    const data = await res.json();
    assert(res.status === 200, "Manager can access daily operational analytics (HTTP 200)");
    assert(data.profit === null, "Manager analytics response strictly masks profit and margins as null");
  }

  // 6.5 Manager querying historical expenses rejected with 403
  let managerHistExpBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/expenses?startDate=2025-01-01&endDate=2025-01-31", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getExpenses(req);
    if (res.status === 403) managerHistExpBlocked = true;
  } catch (err) {
    if (err.status === 403) managerHistExpBlocked = true;
  }
  assert(managerHistExpBlocked, "Manager querying historical expenses range is rejected with HTTP 403 Forbidden");

  // 6.6 Manager querying historical orders rejected with 403
  let managerHistOrdBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/orders?startDate=2025-01-01&endDate=2025-01-31", {
      headers: { "x-staff-role": "manager", "x-staff-id": MANAGER_ID },
    });
    const res = await getOrders(req);
    if (res.status === 403) managerHistOrdBlocked = true;
  } catch (err) {
    if (err.status === 403) managerHistOrdBlocked = true;
  }
  assert(managerHistOrdBlocked, "Manager querying historical orders range is rejected with HTTP 403 Forbidden");

  // 6.7 Kitchen staff rejected across financial endpoints
  let kitchenSalesBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=today", {
      headers: { "x-staff-role": "kitchen_staff", "x-staff-id": KITCHEN_ID },
    });
    const res = await getSalesSummary(req);
    if (res.status === 403) kitchenSalesBlocked = true;
  } catch (err) {
    if (err.status === 403) kitchenSalesBlocked = true;
  }
  assert(kitchenSalesBlocked, "Kitchen staff is strictly rejected from sales summary (HTTP 403)");

  // 6.8 Customer rejected across financial endpoints
  let customerSalesBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=today", {
      headers: { "x-staff-role": "customer", "x-staff-id": CUSTOMER_ID },
    });
    const res = await getSalesSummary(req);
    if (res.status === 403) customerSalesBlocked = true;
  } catch (err) {
    if (err.status === 403) customerSalesBlocked = true;
  }
  assert(customerSalesBlocked, "Customer is strictly rejected from sales summary (HTTP 403)");

  // 6.9 Anonymous rejected across financial endpoints
  let anonSalesBlocked = false;
  try {
    const req = new Request("http://localhost:3000/api/admin/sales/summary?period=today");
    const res = await getSalesSummary(req);
    if (res.status === 401) anonSalesBlocked = true;
  } catch (err) {
    if (err.status === 401) anonSalesBlocked = true;
  }
  assert(anonSalesBlocked, "Anonymous caller is strictly rejected from sales summary (HTTP 401)");

  // --------------------------------------------------------------------------
  // AUDIT SECTION 7: Refund Reporting Date Semantics, Daily Trend & Negative Realized Sales
  // --------------------------------------------------------------------------
  console.log("\n--- AUDIT SECTION 7: Refund Date Semantics, Daily Trend & Negative Realized Sales ---");
  {
    const AUDIT_OUTLET_2 = "00000000-0000-0000-0000-000000000099";
    const AUDIT_OWNER_2 = "00000000-0000-0000-0000-000000000019";

    // Provision dedicated isolated test outlet and owner
    runPsql(`
      INSERT INTO outlets (id, name, slug, address, phone_number)
      VALUES ('${AUDIT_OUTLET_2}', 'Audit Outlet 2', 'audit-outlet-2-${Date.now()}', '123 Test St', '9999900099')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
      VALUES ('${AUDIT_OWNER_2}', 'audit-owner-2@404.cafe', '{"role": "owner"}'::jsonb, '{"full_name": "Audit Owner 2"}'::jsonb)
      ON CONFLICT (id) DO UPDATE SET raw_app_meta_data = EXCLUDED.raw_app_meta_data;

      INSERT INTO user_profiles (id, outlet_id, role, full_name, phone_number)
      VALUES ('${AUDIT_OWNER_2}', '${AUDIT_OUTLET_2}', 'owner', 'Audit Owner 2', '9999900099')
      ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
    `);

    // 1. ₹500 Payment on November 20
    const token7A = "T7A_" + Date.now().toString(36).toUpperCase();
    const order7A = runPsqlValue(`
      INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
      VALUES ('${AUDIT_OUTLET_2}', '${token7A}', 'completed', 'Audit 7A', '9876543201', 500.00, 0.00, 0.00, 0.00, 500.00, '2026-11-20T12:00:00+05:30', '2026-11-20T12:00:00+05:30')
      RETURNING id;
    `);
    const payment7A = runPsqlValue(`
      INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at, created_at)
      VALUES ('${order7A}', 'sess_7a', 'merch_7a_${token7A}', 'cf_7a_${token7A}', 'SUCCESS', 500.00, '2026-11-20T12:05:00+05:30', '2026-11-20T12:00:00+05:30')
      RETURNING id;
    `);

    // 2. ₹200 Refund created as pending on November 20 and successfully processed on November 25
    const refund7A = runPsqlValue(`
      INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status, created_at, processed_at)
      VALUES ('${payment7A}', 'rf_7a_${token7A}', 200.00, 'Delayed processing refund', 'SUCCESS', '2026-11-20T16:00:00+05:30', '2026-11-25T11:00:00+05:30')
      RETURNING id;
    `);

    const { getSalesMetricsDb } = await import("../lib/sales/db-service.ts");

    // 3. November 20 daily reporting: ₹500 gross sales, ₹0 settled refunds, ₹500 net sales
    const mNov20 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-20", endDate: "2026-11-20" }, true);
    assert(mNov20.grossSales === 500.00, "Nov 20: grossSales is ₹500.00 (payment capture date)");
    assert(mNov20.totalRefunds === 0.00, "Nov 20: totalRefunds is ₹0.00 (refund was processed on Nov 25)");
    assert(mNov20.refundCount === 0, "Nov 20: refundCount is 0");
    assert(mNov20.netSales === 500.00, "Nov 20: netSales is ₹500.00");
    assert(mNov20.paidOrdersCount === 1, "Nov 20: paidOrdersCount is 1");

    // 4. November 25 daily reporting: ₹0 gross sales, ₹200 settled refunds, -₹200 net sales
    const mNov25 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-25", endDate: "2026-11-25" }, true);
    assert(mNov25.grossSales === 0.00, "Nov 25: grossSales is ₹0.00 (no orders paid on Nov 25)");
    assert(mNov25.totalRefunds === 200.00, "Nov 25: totalRefunds is ₹200.00 (processed_at timestamp respected)");
    assert(mNov25.refundCount === 1, "Nov 25: refundCount is 1");
    assert(mNov25.netSales === -200.00, "Nov 25: netSales is -₹200.00 (negative realized sales on refund-only day)");
    assert(mNov25.paidOrdersCount === 0, "Nov 25: paidOrdersCount is 0");

    // 5. November 20–25 combined period: ₹500 gross sales, ₹200 refunds, ₹300 net sales
    const mSpan1 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-20", endDate: "2026-11-25" }, true);
    assert(mSpan1.grossSales === 500.00, "Nov 20–25: combined grossSales is ₹500.00");
    assert(mSpan1.totalRefunds === 200.00, "Nov 20–25: combined totalRefunds is ₹200.00");
    assert(mSpan1.netSales === 300.00, "Nov 20–25: combined netSales is ₹300.00 (500 - 200)");
    assert(mSpan1.paidOrdersCount === 1, "Nov 20–25: combined paidOrdersCount is 1");

    // 6. Verification of negative net sales on refund-only day (Zero clamp removed)
    assert(mNov25.netSales < 0, "Fix 3: zero clamp removed, net realized sales correctly expresses negative value");

    // 7. Multiple successful refunds on different dates
    const token7B = "T7B_" + Date.now().toString(36).toUpperCase();
    const order7B = runPsqlValue(`
      INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
      VALUES ('${AUDIT_OUTLET_2}', '${token7B}', 'completed', 'Audit 7B', '9876543202', 1000.00, 0.00, 0.00, 0.00, 1000.00, '2026-11-21T10:00:00+05:30', '2026-11-21T10:00:00+05:30')
      RETURNING id;
    `);
    const payment7B = runPsqlValue(`
      INSERT INTO payments (order_id, payment_session_id, merchant_order_id, cf_order_id, payment_status, amount, paid_at, created_at)
      VALUES ('${order7B}', 'sess_7b', 'merch_7b_${token7B}', 'cf_7b_${token7B}', 'SUCCESS', 1000.00, '2026-11-21T10:05:00+05:30', '2026-11-21T10:00:00+05:30')
      RETURNING id;
    `);

    // Refund 2 processed on Nov 22 (₹150)
    runPsql(`
      INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status, created_at, processed_at)
      VALUES ('${payment7B}', 'rf_7b_1_${token7B}', 150.00, 'Partial refund 1', 'SUCCESS', '2026-11-21T15:00:00+05:30', '2026-11-22T10:00:00+05:30');
    `);

    // Refund 3 processed on Nov 24 (₹250)
    runPsql(`
      INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status, created_at, processed_at)
      VALUES ('${payment7B}', 'rf_7b_2_${token7B}', 250.00, 'Partial refund 2', 'SUCCESS', '2026-11-21T15:00:00+05:30', '2026-11-24T14:00:00+05:30');
    `);

    const mNov22 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-22", endDate: "2026-11-22" }, true);
    assert(mNov22.totalRefunds === 150.00 && mNov22.netSales === -150.00, "Nov 22 refund-only day: ₹150 refunds, -₹150 net sales");

    const mNov24 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-24", endDate: "2026-11-24" }, true);
    assert(mNov24.totalRefunds === 250.00 && mNov24.netSales === -250.00, "Nov 24 refund-only day: ₹250 refunds, -₹250 net sales");

    // 8. Refund with null processed_at falls back to created_at
    runPsql(`
      INSERT INTO refunds (payment_id, cf_refund_id, amount, reason, status, created_at, processed_at)
      VALUES ('${payment7B}', 'rf_7b_3_${token7B}', 100.00, 'Null processed_at refund', 'SUCCESS', '2026-11-23T09:00:00+05:30', NULL);
    `);
    const mNov23 = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-23", endDate: "2026-11-23" }, true);
    assert(mNov23.totalRefunds === 100.00 && mNov23.netSales === -100.00, "Nov 23: refund with null processed_at successfully falls back to created_at");

    // 9. Daily sales trend aggregation across multi-day period (Nov 20 to Nov 25)
    const mSpanFull = await getSalesMetricsDb(AUDIT_OUTLET_2, { period: "custom", startDate: "2026-11-20", endDate: "2026-11-25" }, true);
    assert(mSpanFull.dailySalesTrend.length === 6, "dailySalesTrend contains all 6 dates in the period (Nov 20 to Nov 25)");

    const trendByDate = new Map();
    for (const d of mSpanFull.dailySalesTrend) {
      trendByDate.set(d.date, d);
    }

    const t20 = trendByDate.get("2026-11-20");
    const t21 = trendByDate.get("2026-11-21");
    const t22 = trendByDate.get("2026-11-22");
    const t23 = trendByDate.get("2026-11-23");
    const t24 = trendByDate.get("2026-11-24");
    const t25 = trendByDate.get("2026-11-25");

    assert(t20.grossSales === 500 && t20.refunds === 0 && t20.netSales === 500 && t20.orderCount === 1, "Trend Nov 20: gross 500, refunds 0, net 500, orders 1");
    assert(t21.grossSales === 1000 && t21.refunds === 0 && t21.netSales === 1000 && t21.orderCount === 1, "Trend Nov 21: gross 1000, refunds 0, net 1000, orders 1");
    assert(t22.grossSales === 0 && t22.refunds === 150 && t22.netSales === -150 && t22.orderCount === 0, "Trend Nov 22: refund-only day (gross 0, refunds 150, net -150)");
    assert(t23.grossSales === 0 && t23.refunds === 100 && t23.netSales === -100 && t23.orderCount === 0, "Trend Nov 23: refund-only day (gross 0, refunds 100, net -100)");
    assert(t24.grossSales === 0 && t24.refunds === 250 && t24.netSales === -250 && t24.orderCount === 0, "Trend Nov 24: refund-only day (gross 0, refunds 250, net -250)");
    assert(t25.grossSales === 0 && t25.refunds === 200 && t25.netSales === -200 && t25.orderCount === 0, "Trend Nov 25: refund-only day (gross 0, refunds 200, net -200)");

    // Mathematical reconciliation of trend points with summary metrics
    const sumGross = mSpanFull.dailySalesTrend.reduce((s, d) => s + d.grossSales, 0);
    const sumRefunds = mSpanFull.dailySalesTrend.reduce((s, d) => s + d.refunds, 0);
    const sumNet = mSpanFull.dailySalesTrend.reduce((s, d) => s + d.netSales, 0);
    const sumOrders = mSpanFull.dailySalesTrend.reduce((s, d) => s + d.orderCount, 0);

    assert(sumGross === mSpanFull.grossSales, "Sum of daily gross sales in trend (₹1500) equals period grossSales (₹1500)");
    assert(sumRefunds === mSpanFull.totalRefunds, "Sum of daily refunds in trend (₹700) equals period totalRefunds (₹700)");
    assert(sumNet === mSpanFull.netSales, "Sum of daily net sales in trend (₹800) equals period netSales (₹800)");
    assert(sumOrders === mSpanFull.paidOrdersCount, "Sum of daily order counts in trend (2) equals period paidOrdersCount (2)");

    // Teardown isolated test fixtures (orders, payments, refunds)
    runPsql(`
      DELETE FROM refunds WHERE payment_id IN ('${payment7A}', '${payment7B}');
      DELETE FROM payments WHERE id IN ('${payment7A}', '${payment7B}');
      DELETE FROM orders WHERE id IN ('${order7A}', '${order7B}');
    `);
  }

  console.log("\n====================================================================");
  console.log(`Stage 10 Audit Results: ${passedAssertions} Passed, ${failedAssertions} Failed`);
  console.log("====================================================================");

  if (failedAssertions > 0) {
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Stage 10 Audit crashed:", err);
  process.exit(1);
});

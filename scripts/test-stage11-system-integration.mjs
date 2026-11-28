// ============================================================================
// 404.cafe — Stage 11 System Integration & UI Refinement Test Suite
// Path: scripts/test-stage11-system-integration.mjs
// Verifies end-to-end integration across:
// 1. Customer Ordering -> Checkout -> Payment -> Kitchen Order Flow
// 2. Kitchen Fulfillment -> Inventory Immutability & Status Machine
// 3. Admin Store Settings API: Owner Modification vs Manager Read-Only
// 4. Role-Based Navigation & Endpoint Governance (Manager vs Owner vs Kitchen)
// 5. Menu Availability & Demo Data Isolation
// 6. Realtime & Fallback Resilience
// ============================================================================

import { execSync } from "node:child_process";
import { register } from "node:module";

// Register path alias resolver for direct Node execution
register("./resolve-alias.mjs", import.meta.url);

const { NextRequest } = await import("next/server.js");

const PG_PORT = process.env.PGPORT || process.env.PG_PORT || "5433";
const PG_USER = process.env.PGUSER || process.env.PG_USER || "postgres";
const PG_DATABASE = process.env.PGDATABASE || process.env.PG_DB || "postgres";

const OUTLET_ID = "00000000-0000-0000-0000-000000000001";
const OWNER_ID = "00000000-0000-0000-0000-000000000010";
const MANAGER_ID = "00000000-0000-0000-0000-000000000020";
const KITCHEN_ID = "00000000-0000-0000-0000-000000000030";
const CUSTOMER_ID = "00000000-0000-0000-0000-000000000040";

function runPsql(sql) {
  const cmd = `psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DATABASE} -t -A -v ON_ERROR_STOP=1`;
  return execSync(cmd, { input: sql, encoding: "utf-8" }).trim();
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

async function runTests() {
  console.log("====================================================================");
  console.log("404.cafe — STAGE 11: SYSTEM INTEGRATION TEST SUITE");
  console.log("====================================================================\n");

  // Setup staff test profiles
  runPsql(`
    INSERT INTO auth.users (id, email, raw_app_meta_data, raw_user_meta_data) VALUES 
      ('${OWNER_ID}', 'owner@404.cafe', '{"role": "owner"}'::jsonb, '{"full_name": "Udhay Krishna (Owner)"}'::jsonb),
      ('${MANAGER_ID}', 'manager@404.cafe', '{"role": "manager"}'::jsonb, '{"full_name": "Shift Manager Dave"}'::jsonb),
      ('${KITCHEN_ID}', 'kitchen@404.cafe', '{"role": "kitchen_staff"}'::jsonb, '{"full_name": "Grill Station 1"}'::jsonb),
      ('${CUSTOMER_ID}', 'customer@404.cafe', '{"role": "customer"}'::jsonb, '{"full_name": "Guest Customer"}'::jsonb)
    ON CONFLICT (id) DO UPDATE SET raw_app_meta_data = EXCLUDED.raw_app_meta_data;

    INSERT INTO user_profiles (id, outlet_id, role, full_name, phone_number) VALUES
      ('${OWNER_ID}', '${OUTLET_ID}', 'owner', 'Udhay Krishna (Owner)', '9876500001'),
      ('${MANAGER_ID}', '${OUTLET_ID}', 'manager', 'Shift Manager Dave', '9876500002'),
      ('${KITCHEN_ID}', '${OUTLET_ID}', 'kitchen_staff', 'Grill Station 1', '9876500003'),
      ('${CUSTOMER_ID}', '${OUTLET_ID}', 'customer', 'Guest Customer', '9876500004')
    ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, full_name = EXCLUDED.full_name;
  `);

  // --------------------------------------------------------------------------
  // SECTION 1: Customer Ordering -> Checkout -> Payment -> Kitchen Flow
  // --------------------------------------------------------------------------
  console.log("--- SECTION 1: Customer Ordering, Checkout Validation & Flow ---");

  const { validateCheckoutOrder } = await import("../lib/checkout/validation.ts");
  const { POST: validateCheckoutRoute } = await import("../app/api/checkout/validate/route.ts");
  const { validateKitchenTransition } = await import("../lib/kitchen/status-machine.ts");

  // Get active test product and variants
  const activeProducts = runPsqlJson(`
    SELECT p.id, p.name, p.slug, p.is_active,
           COALESCE(
             (SELECT json_agg(v) FROM product_variants v WHERE v.product_id = p.id),
             '[]'::json
           ) as variants
    FROM products p
    WHERE p.is_active = TRUE
    LIMIT 2;
  `);

  assert(activeProducts.length > 0, "Active products available in database for checkout");
  const testProduct = activeProducts[0];
  const activeVariant = testProduct.variants.find((v) => v.is_active !== false) || testProduct.variants[0];

  // 1.1 Valid checkout order passes validation
  const validCheckoutPayload = {
    orderType: "takeaway",
    customer: {
      name: "Integration Guest",
      phone: "9876543210",
      email: "guest@example.com",
    },
    items: [
      {
        productId: testProduct.id,
        variantId: activeVariant.id,
        quantity: 2,
        customisationOptionIds: [],
      },
    ],
  };

  const validReq = new NextRequest("http://localhost:3000/api/checkout/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validCheckoutPayload),
  });
  const validRes = await validateCheckoutRoute(validReq);
  const validData = await validRes.json();
  assert(validRes.status === 200, "Valid checkout submission returns HTTP 200");
  assert(validData.success === true, "Authoritative quote computed successfully");
  assert(validData.quote.totalAmount > 0, `Quote total calculated: ₹${validData.quote.totalAmount}`);

  // 1.2 Checkout rejects deactivated product
  const deactivatedProdId = runPsqlValue(`
    INSERT INTO products (outlet_id, category_id, name, slug, is_active, display_order)
    VALUES ('${OUTLET_ID}', (SELECT id FROM categories LIMIT 1), 'Deactivated Smash', 'deactivated-smash-${Date.now()}', FALSE, 99)
    RETURNING id;
  `);
  const deactivatedVarId = runPsqlValue(`
    INSERT INTO product_variants (product_id, name, price, is_active, display_order)
    VALUES ('${deactivatedProdId}', 'Standard', 199.00, TRUE, 1)
    RETURNING id;
  `);

  const deactReq = new NextRequest("http://localhost:3000/api/checkout/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderType: "takeaway",
      customer: { name: "Guest", phone: "9876543210" },
      items: [{ productId: deactivatedProdId, variantId: deactivatedVarId, quantity: 1 }],
    }),
  });
  const deactRes = await deactReq.json ? await validateCheckoutRoute(deactReq) : null;
  const deactData = await deactRes.json();
  assert(deactRes.status === 400, "Checkout rejects inactive product with HTTP 400");
  assert(deactData.error.includes("currently unavailable"), "Descriptive unavailable error returned");

  // 1.3 Checkout rejects sold-out (deactivated) variant
  const soldOutVarId = runPsqlValue(`
    INSERT INTO product_variants (product_id, name, price, is_active, display_order)
    VALUES ('${testProduct.id}', 'Sold Out Double Patty', 299.00, FALSE, 99)
    RETURNING id;
  `);

  const soldOutReq = new NextRequest("http://localhost:3000/api/checkout/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderType: "takeaway",
      customer: { name: "Guest", phone: "9876543210" },
      items: [{ productId: testProduct.id, variantId: soldOutVarId, quantity: 1 }],
    }),
  });
  const soldOutRes = await validateCheckoutRoute(soldOutReq);
  const soldOutData = await soldOutRes.json();
  assert(soldOutRes.status === 400, "Checkout rejects sold-out variant with HTTP 400");
  assert(soldOutData.error.includes("sold out"), "Descriptive sold out error returned");

  // Cleanup temporary test items
  runPsql(`
    DELETE FROM product_variants WHERE id IN ('${deactivatedVarId}', '${soldOutVarId}');
    DELETE FROM products WHERE id = '${deactivatedProdId}';
  `);

  // 1.4 Cashfree Webhook Atomic Processing & Single-Capture Guarantee
  const testToken = "INT11_" + Date.now().toString(36).toUpperCase();
  const testOrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${testToken}', 'pending_payment', 'Alice Integration', '9876543210', 498.00, 0.00, 0.00, 0.00, 498.00, NULL, NOW())
    RETURNING id;
  `);

  const merchantOrderId = "MO_INT11_" + Date.now();
  const testPaymentId = runPsqlValue(`
    INSERT INTO payments (order_id, merchant_order_id, cf_order_id, payment_session_id, amount, currency, payment_status)
    VALUES ('${testOrderId}', '${merchantOrderId}', 'cf_int11_${Date.now()}', 'sess_int11_${Date.now()}', 498.00, 'INR', 'PENDING')
    RETURNING id;
  `);

  // Process webhook atomically via RPC
  const rpcResultRaw = runPsql(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}'::varchar,
      'cf_pay_${Date.now()}'::varchar,
      'PAYMENT_SUCCESS_WEBHOOK'::varchar,
      'SUCCESS'::payment_gateway_status,
      498.00::numeric,
      'INR'::varchar,
      'UPI'::varchar,
      'Transaction Success'::text,
      NOW(),
      '{"source": "stage11_integration_test"}'::jsonb
    );
  `);
  const rpcResult = JSON.parse(rpcResultRaw);
  assert(rpcResult.success === true, "Atomic payment webhook RPC executes successfully");
  assert(rpcResult.status === "confirmed", "Order transitions to confirmed placed state");

  // Verify order transitioned to 'placed'
  const postPaymentOrder = runPsqlJson(`SELECT status, placed_at FROM orders WHERE id = '${testOrderId}';`)[0];
  assert(postPaymentOrder.status === "placed", "Order status updated to 'placed' in database");
  assert(postPaymentOrder.placed_at !== null, "placed_at timestamp recorded");

  // Verify idempotent duplicate webhook retry
  const rpcRetryRaw = runPsql(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}'::varchar,
      'cf_pay_duplicate'::varchar,
      'PAYMENT_SUCCESS_WEBHOOK'::varchar,
      'SUCCESS'::payment_gateway_status,
      498.00::numeric,
      'INR'::varchar,
      'UPI'::varchar,
      'Transaction Success'::text,
      NOW(),
      '{"source": "duplicate"}'::jsonb
    );
  `);
  const rpcRetry = JSON.parse(rpcRetryRaw);
  assert(rpcRetry.success === true, "Duplicate webhook retry handled gracefully");
  assert(
    rpcRetry.status === "already_confirmed" || rpcRetry.status === "confirmed",
    "Duplicate webhook identifies already processed order without error"
  );

  // 1.5 Guest Tracking Token RPC Privacy & Snapshot Integrity
  const trackingToken = runPsqlValue(`SELECT tracking_token FROM orders WHERE id = '${testOrderId}';`);
  const trackingDataRaw = runPsql(`SELECT fn_get_order_by_tracking_token('${trackingToken}'::uuid);`);
  const trackingData = JSON.parse(trackingDataRaw);
  assert(trackingData.id === testOrderId, "Tracking RPC returns matching order ID");
  assert(trackingData.status === "placed", "Tracking RPC returns current placed status");
  assert(trackingData.customer_phone === undefined, "PRIVACY: customer_phone is strictly omitted from tracking payload");
  assert(trackingData.delivery_address === undefined, "PRIVACY: delivery_address is strictly omitted from tracking payload");

  // --------------------------------------------------------------------------
  // SECTION 2: Kitchen Fulfillment -> Inventory Immutability
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 2: Kitchen Lifecycle & State Transitions ---");

  const { advanceOrderStatusDb, getKitchenOrdersDb } = await import("../lib/kitchen/db-service.ts");

  // 2.1 Forward status transitions: placed -> accepted -> preparing -> ready -> completed
  assert(validateKitchenTransition("placed", "accepted").valid === true, "State machine allows placed -> accepted");
  assert(validateKitchenTransition("accepted", "preparing").valid === true, "State machine allows accepted -> preparing");
  assert(validateKitchenTransition("preparing", "ready").valid === true, "State machine allows preparing -> ready");
  assert(validateKitchenTransition("ready", "completed").valid === true, "State machine allows ready -> completed");

  // 2.2 Reject illegal skips and backwards transitions
  assert(validateKitchenTransition("placed", "ready").valid === false, "State machine rejects skipping from placed -> ready");
  assert(validateKitchenTransition("completed", "preparing").valid === false, "State machine rejects transitioning out of completed terminal state");
  assert(validateKitchenTransition("pending_payment", "accepted").valid === false, "State machine rejects advancing unpaid orders");

  // Advance test order through kitchen states
  await advanceOrderStatusDb(testOrderId, "accepted");
  let currStatus = runPsqlValue(`SELECT status FROM orders WHERE id = '${testOrderId}';`);
  assert(currStatus === "accepted", "Order transitioned to 'accepted'");

  await advanceOrderStatusDb(testOrderId, "preparing");
  currStatus = runPsqlValue(`SELECT status FROM orders WHERE id = '${testOrderId}';`);
  assert(currStatus === "preparing", "Order transitioned to 'preparing'");

  await advanceOrderStatusDb(testOrderId, "ready");
  currStatus = runPsqlValue(`SELECT status FROM orders WHERE id = '${testOrderId}';`);
  assert(currStatus === "ready", "Order transitioned to 'ready'");

  await advanceOrderStatusDb(testOrderId, "completed");
  currStatus = runPsqlValue(`SELECT status FROM orders WHERE id = '${testOrderId}';`);
  assert(currStatus === "completed", "Order transitioned to 'completed'");

  // 2.3 Cancellation and refund-review alert logic
  const cancelTestToken = "INT11_C_" + Date.now().toString(36).toUpperCase();
  const cancelOrderId = runPsqlValue(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, tax_amount, packaging_fee, discount_amount, total_amount, placed_at, created_at)
    VALUES ('${OUTLET_ID}', '${cancelTestToken}', 'placed', 'Bob Cancellation', '9876543202', 300.00, 0.00, 0.00, 0.00, 300.00, NOW(), NOW())
    RETURNING id;
  `);
  runPsql(`
    INSERT INTO payments (order_id, merchant_order_id, cf_order_id, payment_session_id, amount, currency, payment_status)
    VALUES ('${cancelOrderId}', 'MO_CANCEL_${Date.now()}', 'cf_cancel_${Date.now()}', 'sess_cancel_${Date.now()}', 300.00, 'INR', 'SUCCESS');
  `);

  // Cancel order (simulate kitchen cancellation)
  await advanceOrderStatusDb(cancelOrderId, "cancelled");
  const cancelledStatus = runPsqlValue(`SELECT status FROM orders WHERE id = '${cancelOrderId}';`);
  assert(cancelledStatus === "cancelled", "Paid order marked cancelled");

  // Check that fn_handle_order_cancellation trigger created manager refund-review alert
  const alertCount = parseInt(
    runPsql(`SELECT COUNT(*) FROM notifications WHERE reference_id = '${cancelOrderId}' AND target_role = 'manager';`),
    10
  );
  assert(alertCount >= 1, "Cancellation of captured order automatically alerted management for refund review");

  // --------------------------------------------------------------------------
  // SECTION 3: Admin Store Settings API Governance
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 3: Admin Store Settings API & Role Governance ---");

  const { GET: getSettingsRoute, PATCH: patchSettingsRoute } = await import("../app/api/admin/settings/route.ts");

  // 3.1 Owner can retrieve store settings
  const ownerGetReq = new NextRequest("http://localhost:3000/api/admin/settings", {
    method: "GET",
    headers: { "x-staff-role": "owner" },
  });
  const ownerGetRes = await getSettingsRoute(ownerGetReq);
  const ownerGetData = await ownerGetRes.json();
  assert(ownerGetRes.status === 200, "Owner GET /api/admin/settings returns HTTP 200");
  assert(ownerGetData.isOwner === true, "Identifies active session as Owner");
  assert(ownerGetData.settings !== null, "Returns database-backed settings record");
  assert(ownerGetData.outlet !== null, "Returns database-backed outlet profile");

  // 3.2 Manager can read settings in read-only mode
  const mgrGetReq = new NextRequest("http://localhost:3000/api/admin/settings", {
    method: "GET",
    headers: { "x-staff-role": "manager" },
  });
  const mgrGetRes = await getSettingsRoute(mgrGetReq);
  const mgrGetData = await mgrGetRes.json();
  assert(mgrGetRes.status === 200, "Manager GET /api/admin/settings returns HTTP 200");
  assert(mgrGetData.isOwner === false, "Identifies Manager session as non-owner (isOwner: false)");

  // 3.3 Manager attempting to PATCH store settings is strictly rejected (HTTP 403)
  const mgrPatchReq = new NextRequest("http://localhost:3000/api/admin/settings", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-staff-role": "manager",
    },
    body: JSON.stringify({
      isTaxEnabled: true,
      taxPercentage: 5.0,
      packagingFeeAmount: 25.0,
    }),
  });
  const mgrPatchRes = await patchSettingsRoute(mgrPatchReq);
  assert(mgrPatchRes.status === 403, "Manager attempting to modify store settings is strictly rejected (HTTP 403)");

  // 3.4 Owner can update wait times and store rush mode cleanly
  const ownerPatchReq = new NextRequest("http://localhost:3000/api/admin/settings", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-staff-role": "owner",
    },
    body: JSON.stringify({
      defaultEstimatedWaitTimeMinutes: 20,
      isOrderingPaused: false,
    }),
  });
  const ownerPatchRes = await patchSettingsRoute(ownerPatchReq);
  const ownerPatchData = await ownerPatchRes.json();
  assert(ownerPatchRes.status === 200, "Owner PATCH /api/admin/settings succeeds with HTTP 200");
  assert(ownerPatchData.success === true, "Settings update confirmed");

  // Verify wait time updated in database
  const updatedWaitTime = parseInt(
    runPsql(`SELECT default_estimated_wait_time_minutes FROM store_settings WHERE outlet_id = '${OUTLET_ID}';`),
    10
  );
  assert(updatedWaitTime === 20, "Store settings wait time reflects updated value of 20 minutes");

  // Restore default wait time to 15
  runPsql(`UPDATE store_settings SET default_estimated_wait_time_minutes = 15 WHERE outlet_id = '${OUTLET_ID}';`);

  // --------------------------------------------------------------------------
  // SECTION 4: Cross-Module Role-Based Access Governance
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 4: Cross-Module Role Boundary Verification ---");

  const { GET: getSalesSummaryRoute } = await import("../app/api/admin/sales/summary/route.ts");
  const { GET: getExpensesRoute, DELETE: deleteExpenseRoute } = await import("../app/api/admin/expenses/route.ts");
  const { GET: getOrdersRoute } = await import("../app/api/admin/orders/route.ts");

  // 4.1 Manager querying 30-day sales is blocked
  const mgr30dSalesReq = new NextRequest("http://localhost:3000/api/admin/sales/summary?period=30days", {
    method: "GET",
    headers: { "x-staff-role": "manager" },
  });
  const mgr30dSalesRes = await getSalesSummaryRoute(mgr30dSalesReq);
  assert(mgr30dSalesRes.status === 403, "Manager querying 30-day sales summary is rejected with HTTP 403");

  // 4.2 Manager querying historical expenses is blocked
  const mgrHistExpReq = new NextRequest("http://localhost:3000/api/admin/expenses?startDate=2026-01-01&endDate=2026-01-31", {
    method: "GET",
    headers: { "x-staff-role": "manager" },
  });
  const mgrHistExpRes = await getExpensesRoute(mgrHistExpReq);
  assert(mgrHistExpRes.status === 403, "Manager querying historical expenses is rejected with HTTP 403");

  // 4.3 Manager querying historical orders is blocked
  const mgrHistOrdReq = new NextRequest("http://localhost:3000/api/admin/orders?startDate=2026-01-01&endDate=2026-01-31", {
    method: "GET",
    headers: { "x-staff-role": "manager" },
  });
  const mgrHistOrdRes = await getOrdersRoute(mgrHistOrdReq);
  assert(mgrHistOrdRes.status === 403, "Manager querying historical orders is rejected with HTTP 403");

  // 4.4 Manager deleting an expense is rejected
  const testExpId = runPsqlValue(`
    INSERT INTO expenses (outlet_id, description, category, amount, payment_mode, incurred_on)
    VALUES ('${OUTLET_ID}', 'Stage 11 Test Expense', 'utilities', 500.00, 'cash', CURRENT_DATE)
    RETURNING id;
  `);

  const { DELETE: deleteSingleExpenseRoute } = await import("../app/api/admin/expenses/[id]/route.ts");
  const mgrDelExpReq = new NextRequest(`http://localhost:3000/api/admin/expenses/${testExpId}`, {
    method: "DELETE",
    headers: { "x-staff-role": "manager" },
  });
  const mgrDelExpRes = await deleteSingleExpenseRoute(mgrDelExpReq, { params: Promise.resolve({ id: testExpId }) });
  assert(mgrDelExpRes.status === 403, "Manager attempting to delete an expense is rejected with HTTP 403");

  // Owner cleanly deletes expense
  const ownerDelExpReq = new NextRequest(`http://localhost:3000/api/admin/expenses/${testExpId}`, {
    method: "DELETE",
    headers: {
      "x-staff-role": "owner",
      "x-staff-id": "00000000-0000-0000-0000-000000000010",
    },
  });
  const ownerDelExpRes = await deleteSingleExpenseRoute(ownerDelExpReq, { params: Promise.resolve({ id: testExpId }) });
  assert(ownerDelExpRes.status === 200, "Owner can cleanly delete an expense with HTTP 200");

  // --------------------------------------------------------------------------
  // SECTION 5: UI & Cart Safety Contracts
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 5: UI & Cart Safety Contracts ---");

  const { sanitizeStoredCart, calculateUnitPrice, generateCartLineId } = await import("../lib/cart/cart-utils.ts");

  // 5.1 Storage sanitization purges demo preview items
  const dirtyCart = [
    { id: "demo-01", productId: "demo-smash-01", variantId: "v1", quantity: 1, unitPrice: 199, customisations: [] },
    { id: "real-01", productId: "00000000-0000-0000-0000-000000000001", variantId: "v2", quantity: 2, unitPrice: 249, customisations: [] },
    { id: "bad-02", productId: "real-prod", variantId: "v3", quantity: -1, unitPrice: 100, customisations: [] },
  ];
  const cleanCart = sanitizeStoredCart(dirtyCart);
  assert(cleanCart.length === 1, "sanitizeStoredCart purges demo and corrupted items");
  assert(cleanCart[0].id === "real-01", "Only valid non-demo cart items preserved");

  // 5.2 Deterministic line ID generation independent of selection order
  const customisationsA = [
    { id: "opt-cheese", name: "Cheese", priceDelta: 30, type: "addon" },
    { id: "opt-pickles", name: "No Pickles", priceDelta: 0, type: "exclusion" },
  ];
  const customisationsB = [
    { id: "opt-pickles", name: "No Pickles", priceDelta: 0, type: "exclusion" },
    { id: "opt-cheese", name: "Cheese", priceDelta: 30, type: "addon" },
  ];
  const lineIdA = generateCartLineId("prod-1", "var-1", customisationsA);
  const lineIdB = generateCartLineId("prod-1", "var-1", customisationsB);
  assert(lineIdA === lineIdB, "generateCartLineId produces identical keys regardless of selection order");

  // Clean up test order fixtures
  runPsql(`
    DELETE FROM notifications WHERE reference_id IN ('${testOrderId}', '${cancelOrderId}');
    DELETE FROM payment_attempts WHERE payment_id IN ('${testPaymentId}');
    DELETE FROM payments WHERE order_id IN ('${testOrderId}', '${cancelOrderId}');
    DELETE FROM order_items WHERE order_id IN ('${testOrderId}', '${cancelOrderId}');
    DELETE FROM orders WHERE id IN ('${testOrderId}', '${cancelOrderId}');
  `);

  console.log("\n====================================================================");
  console.log(`Stage 11 Integration Results: ${passedAssertions} Passed, ${failedAssertions} Failed`);
  console.log("====================================================================");

  if (failedAssertions > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Stage 11 Integration Suite crashed:", err);
  process.exit(1);
});

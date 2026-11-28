// ============================================================================
// 404.cafe — Corrective Phase Verification Test Suite
// Tests: Data cleanup, Menu restoration, Predefined ingredients,
//        Daily Stock Entry batch endpoint, Quick Add to Cart, & Latency
// ============================================================================

import { execSync } from "node:child_process";

const BASE_URL = process.env.TEST_URL || "http://localhost:3000";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

function queryPg(sql) {
  const cmd = `PGPASSWORD=postgres psql -h localhost -p 5433 -U postgres -d postgres -t -A -c "${sql.replace(/"/g, '\\"')}"`;
  return execSync(cmd, { encoding: "utf8" }).trim();
}

async function runTests() {
  console.log("=== 404.cafe — Corrective Phase Verification Suite ===\n");

  // 1. Data Cleanup Verification
  console.log("--- 1. Database Data Cleanup Audit ---");
  const orderCount = Number(queryPg("SELECT count(*) FROM orders;"));
  assert(orderCount === 0, `Orders table is clean (found ${orderCount}, expected 0)`);

  const paymentCount = Number(queryPg("SELECT count(*) FROM payments;"));
  assert(paymentCount === 0, `Payments table is clean (found ${paymentCount}, expected 0)`);

  const refundCount = Number(queryPg("SELECT count(*) FROM refunds;"));
  assert(refundCount === 0, `Refunds table is clean (found ${refundCount}, expected 0)`);

  const expenseCount = Number(queryPg("SELECT count(*) FROM expenses;"));
  assert(expenseCount === 0, `Expenses table is clean (found ${expenseCount}, expected 0)`);

  const movementCount = Number(queryPg("SELECT count(*) FROM inventory_movements;"));
  assert(movementCount === 0, `Inventory movements table is clean (found ${movementCount}, expected 0)`);

  const dailyInvCount = Number(queryPg("SELECT count(*) FROM daily_inventory;"));
  assert(dailyInvCount === 0, `Daily inventory table is clean (found ${dailyInvCount}, expected 0)`);

  // 2. Menu Restoration Verification
  console.log("\n--- 2. Menu Catalogue & Customisations Restoration ---");
  const categoryCount = Number(queryPg("SELECT count(*) FROM categories WHERE is_active = TRUE;"));
  assert(categoryCount === 5, `5 active categories exist (found ${categoryCount})`);

  const productCount = Number(queryPg("SELECT count(*) FROM products WHERE is_active = TRUE;"));
  assert(productCount === 9, `9 authentic products exist in catalogue (found ${productCount})`);

  const variantCount = Number(queryPg("SELECT count(*) FROM product_variants WHERE is_active = TRUE;"));
  assert(variantCount === 18, `18 active variants exist (2 portions per product) (found ${variantCount})`);

  const customGroupCount = Number(queryPg("SELECT count(*) FROM customisation_groups;"));
  assert(customGroupCount === 2, `2 customisation groups exist (Remove Ingredients & Extra Add-ons) (found ${customGroupCount})`);

  const customOptCount = Number(queryPg("SELECT count(*) FROM customisation_options;"));
  assert(customOptCount === 8, `8 customisation options exist (4 exclusions & 4 add-ons) (found ${customOptCount})`);

  const productGroupLinks = Number(queryPg("SELECT count(*) FROM product_customisation_groups;"));
  assert(productGroupLinks === 14, `All 7 burger products linked to 2 customisation groups (found ${productGroupLinks})`);

  // Verify specific authentic items exist
  const ogBeef = queryPg("SELECT name FROM products WHERE slug = 'og-beef-smash';");
  assert(ogBeef === "OG Beef Smash", `Found authentic burger: ${ogBeef}`);

  const buttermilkChicken = queryPg("SELECT name FROM products WHERE slug = 'crispy-buttermilk-chicken';");
  assert(buttermilkChicken === "Crispy Buttermilk Chicken", `Found authentic burger: ${buttermilkChicken}`);

  const loadedBurger = queryPg("SELECT name FROM products WHERE slug = 'towering-diner-loaded';");
  assert(loadedBurger === "Towering Diner Loaded", `Found authentic loaded burger: ${loadedBurger}`);

  // 3. Predefined Ingredients Verification
  console.log("\n--- 3. Predefined Ingredients Audit ---");
  const ingredientCount = Number(queryPg("SELECT count(*) FROM ingredients WHERE is_active = TRUE;"));
  assert(ingredientCount === 20, `20 predefined ingredients configured (found ${ingredientCount})`);

  const buns = queryPg("SELECT name FROM ingredients WHERE sku = 'ING-BUN-01';");
  assert(buns === "Brioche Burger Buns", `Found ingredient: ${buns}`);

  const beefMince = queryPg("SELECT name FROM ingredients WHERE sku = 'ING-BEEF-01';");
  assert(beefMince === "Beef Mince (80/20)", `Found ingredient: ${beefMince}`);

  // 4. Batch Daily Stock Entry Endpoint Verification
  console.log("\n--- 4. Batch Daily Stock Entry API ---");
  // Test empty/blank rejection
  const blankRes = await fetch(`${BASE_URL}/api/inventory/batch-receipt`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-test-role": "manager" },
    body: JSON.stringify({ entries: [{ ingredientId: "ce6c8ab9-50c7-4c07-bbd6-cda1960a70da", quantity: "" }] }),
  });
  assert(blankRes.status === 400, `POST /api/inventory/batch-receipt rejects blank quantity with HTTP 400 (got ${blankRes.status})`);
  const blankData = await blankRes.json();
  assert(blankData.code === "NO_ENTRIES", `Returns NO_ENTRIES code on empty entries`);

  // Test customer/unauthorized rejection
  const anonRes = await fetch(`${BASE_URL}/api/inventory/batch-receipt`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-test-role": "customer" },
    body: JSON.stringify({ entries: [{ ingredientId: "ce6c8ab9-50c7-4c07-bbd6-cda1960a70da", quantity: 5 }] }),
  });
  assert(anonRes.status === 403, `POST /api/inventory/batch-receipt blocks non-management roles with HTTP 403 (got ${anonRes.status})`);

  // Test successful batch entry
  const bunsId = queryPg("SELECT id FROM ingredients WHERE sku = 'ING-BUN-01';");
  const eggsId = queryPg("SELECT id FROM ingredients WHERE sku = 'ING-EGG-01';");
  const batchRes = await fetch(`${BASE_URL}/api/inventory/batch-receipt`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-test-role": "manager" },
    body: JSON.stringify({
      entries: [
        { ingredientId: bunsId, quantity: 45, notes: "Morning batch test" },
        { ingredientId: eggsId, quantity: 30, notes: "Morning batch test" },
        { ingredientId: "00000000-0000-0000-0000-000000000000", quantity: "" }, // blank field ignored
      ],
      defaultNotes: "Morning delivery batch",
    }),
  });
  assert(batchRes.status === 200, `POST /api/inventory/batch-receipt succeeds with HTTP 200 (got ${batchRes.status})`);
  const batchData = await batchRes.json();
  assert(batchData.success === true, `Returns success: true`);
  assert(batchData.updatedCount === 2, `Updated exactly 2 valid ingredients, blank row ignored (got ${batchData.updatedCount})`);

  // Clean up test batch movements
  queryPg("SET session_replication_role = 'replica'; DELETE FROM inventory_movements WHERE reason LIKE '%batch test%'; DELETE FROM daily_inventory; RESET session_replication_role;");

  // 5. Clean Admin & Kitchen State Verification
  console.log("\n--- 5. Clean Admin & Kitchen Views ---");
  const adminOrdersRes = await fetch(`${BASE_URL}/api/admin/orders`, {
    headers: { "x-test-role": "owner" },
  });
  const adminOrdersData = await adminOrdersRes.json();
  assert(adminOrdersData.orders?.length === 0, `Admin orders table reports 0 orders (got ${adminOrdersData.orders?.length})`);

  const kitchenRes = await fetch(`${BASE_URL}/api/kitchen/orders`, {
    headers: { "x-test-role": "kitchen_staff" },
  });
  const kitchenData = await kitchenRes.json();
  assert(kitchenData.orders?.length === 0, `Kitchen board reports 0 active orders (got ${kitchenData.orders?.length})`);
  assert(kitchenData.counts?.totalActive === 0, `Kitchen totalActive stat is 0 (got ${kitchenData.counts?.totalActive})`);

  const expensesRes = await fetch(`${BASE_URL}/api/admin/expenses`, {
    headers: { "x-test-role": "owner" },
  });
  const expensesData = await expensesRes.json();
  assert(expensesData.expenses?.length === 0, `Admin expenses reports 0 expenses (got ${expensesData.expenses?.length})`);

  const analyticsRes = await fetch(`${BASE_URL}/api/admin/analytics?period=today`, {
    headers: { "x-test-role": "owner" },
  });
  const analyticsData = await analyticsRes.json();
  assert(analyticsData.sales?.grossSales === 0, `Analytics reports 0 gross sales on clean DB (got ${analyticsData.sales?.grossSales})`);

  // 6. Latency & Performance Verification
  console.log("\n--- 6. Latency & Performance Benchmark ---");
  const startHome = performance.now();
  const homeRes = await fetch(`${BASE_URL}/`);
  const homeDuration = performance.now() - startHome;
  assert(homeRes.status === 200, `Homepage loads with HTTP 200 (duration: ${homeDuration.toFixed(1)}ms)`);
  assert(homeDuration < 1500, `Homepage latency is sub-1.5s (measured: ${homeDuration.toFixed(1)}ms, prev: 7500ms-15000ms)`);

  const startMenu = performance.now();
  const menuRes = await fetch(`${BASE_URL}/menu`);
  const menuDuration = performance.now() - startMenu;
  assert(menuRes.status === 200, `Menu page loads with HTTP 200 (duration: ${menuDuration.toFixed(1)}ms)`);
  assert(menuDuration < 1500, `Menu page latency is sub-1.5s (measured: ${menuDuration.toFixed(1)}ms, prev: 7500ms-15000ms)`);

  const startProduct = performance.now();
  const productRes = await fetch(`${BASE_URL}/product/og-beef-smash`);
  const productDuration = performance.now() - startProduct;
  assert(productRes.status === 200, `Product detail page loads with HTTP 200 (duration: ${productDuration.toFixed(1)}ms)`);
  assert(productDuration < 1500, `Product page latency is sub-1.5s (measured: ${productDuration.toFixed(1)}ms, prev: 7500ms-15000ms)`);

  // Summary
  console.log(`\n========================================`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});

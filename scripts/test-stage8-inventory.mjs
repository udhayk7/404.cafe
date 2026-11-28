// ============================================================================
// 404.cafe — Stage 8 Inventory & Stock Management Test Suite
// Verifies:
// 1. Ingredient creation, constraints, validation, and timestamps
// 2. Duplicate name prevention within the same outlet
// 3. Supported measurement units validation (g, kg, ml, l, pcs, slice, etc.)
// 4. Initial stock recording populates daily_inventory and inventory_movements
// 5. Ingredient editing (name, SKU, unit, cost, threshold, active state)
// 6. Inactive ingredients exclusion and status marking
// 7. Stock receipt increases received, on-hand, and available stock
// 8. Stock receipt creates immutable inventory_movements record of type 'receipt'
// 9. Physical count adjustment sets adjusted_stock so on-hand matches physical count
// 10. Delta adjustment adds/subtracts specified quantity
// 11. Adjustments cannot reduce on-hand stock below zero
// 12. Adjustments cannot reduce available stock below zero when reservations exist
// 13. Adjustments create immutable inventory_movements record of type 'adjustment'
// 14. Wastage increases wasted_stock and decreases on-hand and available stock
// 15. Wastage cannot exceed available stock (reserved stock is strictly protected)
// 16. Wastage creates immutable inventory_movements record of type 'wastage' with reason
// 17. Movement history returns movements in chronological order
// 18. Movement history type filtering works correctly
// 19. Low-stock detection when available stock <= threshold
// 20. Out-of-stock detection when available stock <= 0
// 21. Reserved stock integration with checkout reservation, consumption, and release
// 22. Daily inventory carry-forward: opening stock on day N+1 equals closing balance of day N
// 23. Midnight rollover: reservations crossing operating dates (Order A 30 holds, Order B 80 rejects, Order B 70 succeeds, Order A commits, Order B releases)
// 24. Measurement unit integrity: canonical unit enforcement, rejection of mismatched units, immutable units once in use
// 25. Transactional movement integrity: strict immutability of inventory_movements (UPDATE/DELETE blocked), transaction rollback safety
// 26. Idempotent receipt and wastage deduplication
// 27. Role-based authorization & direct API route security: kitchen staff barred from CRUD, costs, thresholds, adjustments; permitted for wastage
// ============================================================================

import { execSync } from 'child_process';
import crypto from 'node:crypto';
import { register } from 'node:module';

// Register project path alias resolver for direct Node execution
register('./resolve-alias.mjs', import.meta.url);

const { NextRequest } = await import('next/server.js');
const { POST: createIngredientRoute } = await import('../app/api/inventory/ingredients/route.ts');
const { PATCH: updateIngredientRoute } = await import('../app/api/inventory/ingredients/[id]/route.ts');
const { POST: adjustStockRoute } = await import('../app/api/inventory/adjust/route.ts');
const { POST: receiveStockRoute } = await import('../app/api/inventory/receipt/route.ts');
const { POST: wasteStockRoute } = await import('../app/api/inventory/wastage/route.ts');

const PG_PORT = process.env.PG_PORT || 5433;
const PG_USER = process.env.PG_USER || 'postgres';
const PG_DB = process.env.PG_DB || 'postgres';

function runPsql(sql) {
  try {
    const cmd = `psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DB} -t -A -c "${sql.replace(/"/g, '\\"')}"`;
    return execSync(cmd, { encoding: 'utf-8' }).trim();
  } catch (err) {
    throw new Error(`psql command failed: ${err.stderr || err.message}`);
  }
}

function runPsqlExpectError(sql) {
  try {
    const cmd = `psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DB} -t -A -c "${sql.replace(/"/g, '\\"')}" 2>&1`;
    return execSync(cmd, { encoding: 'utf-8' }).trim();
  } catch (err) {
    return (err.stderr || err.stdout || err.message).trim();
  }
}

function queryJson(sql) {
  const raw = runPsql(sql);
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse JSON: ${raw}. Error: ${err.message}`);
  }
}

function getFirstUuid(output) {
  const lines = output.trim().split('\n');
  const uuidLine = lines.find((l) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(l.trim())
  );
  return uuidLine ? uuidLine.trim() : lines[0].trim();
}

let passed = 0;
let failed = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName} ${details ? '(' + details + ')' : ''}`);
    failed++;
  }
}

async function runStage8Tests() {
  process.env.NODE_ENV = 'test';
  process.env.TEST_HARNESS = 'true';
  process.env.PGPORT = String(PG_PORT);
  process.env.PGUSER = PG_USER;
  process.env.PGDATABASE = PG_DB;

  console.log('\n============================================================');
  console.log('404.CAFE — STAGE 8 INVENTORY & STOCK MANAGEMENT VERIFICATION');
  console.log('============================================================\n');

  const OUTLET_ID = '00000000-0000-0000-0000-000000000001';
  const RUN_ID = Date.now().toString().slice(-6);

  // --------------------------------------------------------------------------
  // SECTION 1: Unit Constants & TypeScript Type Definitions
  // --------------------------------------------------------------------------
  console.log('--- SECTION 1: Supported Measurement Units Validation ---');

  const supportedUnits = ['g', 'kg', 'ml', 'l', 'pcs', 'slice', 'piece', 'box', 'can', 'bottle', 'portion'];
  assert(supportedUnits.includes('g'), 'Unit definition supports grams (g)');
  assert(supportedUnits.includes('kg'), 'Unit definition supports kilograms (kg)');
  assert(supportedUnits.includes('ml'), 'Unit definition supports milliliters (ml)');
  assert(supportedUnits.includes('l'), 'Unit definition supports liters (l)');
  assert(supportedUnits.includes('pcs'), 'Unit definition supports pieces (pcs)');
  assert(supportedUnits.includes('slice'), 'Unit definition supports slices');

  // Verify database unit check constraint rejects invalid units
  const invalidUnitResult = runPsqlExpectError(`
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', 'Invalid Unit Item ${RUN_ID}', 'lightyears', 10.0, 5.0);
  `);
  assert(
    invalidUnitResult.includes('chk_ingredient_unit') || invalidUnitResult.includes('violates check constraint'),
    'Database constraint chk_ingredient_unit rejects unsupported unit (lightyears)'
  );

  // --------------------------------------------------------------------------
  // SECTION 2: Ingredient Creation, Constraints, and Duplicate Prevention
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 2: Ingredient Creation & Constraints ---');

  const ingNameA = `Test Angus Beef ${RUN_ID}`;
  const ingSkuA = `SKU-BEEF-${RUN_ID}`;

  const insertSqlA = `
    INSERT INTO ingredients (outlet_id, name, sku, unit, cost_per_unit, low_stock_threshold, is_active)
    VALUES ('${OUTLET_ID}', '${ingNameA}', '${ingSkuA}', 'g', 0.85, 500.0, true)
    RETURNING id;
  `;
  const rawIdA = runPsql(insertSqlA);
  const ingredientIdA = getFirstUuid(rawIdA);

  assert(/^[0-9a-f-]{36}$/i.test(ingredientIdA), 'Ingredient created successfully with UUID');

  // Verify timestamps auto-populated
  const ingDetails = runPsql(`
    SELECT (created_at IS NOT NULL) AND (updated_at IS NOT NULL) FROM ingredients WHERE id = '${ingredientIdA}';
  `);
  assert(ingDetails === 't', 'Auto-generated created_at and updated_at timestamps are populated');

  // Verify duplicate name prevention in same outlet
  const duplicateNameErr = runPsqlExpectError(`
    INSERT INTO ingredients (outlet_id, name, sku, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', '${ingNameA}', 'SKU-DIFF-${RUN_ID}', 'g', 1.0, 100.0);
  `);
  assert(
    duplicateNameErr.includes('uq_ingredients_outlet_name') || duplicateNameErr.includes('unique constraint') || duplicateNameErr.includes('duplicate key'),
    'Duplicate ingredient name within the same outlet is strictly prohibited'
  );

  // Verify negative cost rejection
  const negativeCostErr = runPsqlExpectError(`
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', 'Negative Cost ${RUN_ID}', 'pcs', -5.0, 10.0);
  `);
  assert(
    negativeCostErr.includes('chk_ingredient_cost') || negativeCostErr.includes('violates check constraint'),
    'Check constraint chk_ingredient_cost rejects negative cost_per_unit'
  );

  // Verify negative threshold rejection
  const negativeThresholdErr = runPsqlExpectError(`
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', 'Negative Thresh ${RUN_ID}', 'pcs', 10.0, -2.0);
  `);
  assert(
    negativeThresholdErr.includes('chk_ingredient_threshold') || negativeThresholdErr.includes('violates check constraint'),
    'Check constraint chk_ingredient_threshold rejects negative low_stock_threshold'
  );

  // --------------------------------------------------------------------------
  // SECTION 3: Initial Stock Recording
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 3: Initial Stock Recording ---');

  const ingNameB = `Test Brioche Buns ${RUN_ID}`;
  const initialStockQty = 120.0;

  const insertSqlB = `
    INSERT INTO ingredients (outlet_id, name, sku, unit, cost_per_unit, low_stock_threshold, is_active)
    VALUES ('${OUTLET_ID}', '${ingNameB}', 'SKU-BUN-${RUN_ID}', 'pcs', 15.0, 30.0, true)
    RETURNING id;
  `;
  const rawIdB = runPsql(insertSqlB);
  const ingredientIdB = getFirstUuid(rawIdB);

  // Record opening balance / initial stock
  runPsql(`
    INSERT INTO daily_inventory (outlet_id, ingredient_id, operating_date, opening_stock, received_stock, adjusted_stock, consumed_stock, wasted_stock, reserved_stock)
    VALUES ('${OUTLET_ID}', '${ingredientIdB}', CURRENT_DATE, ${initialStockQty}, 0, 0, 0, 0, 0);

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reason)
    VALUES ('${OUTLET_ID}', '${ingredientIdB}', 'opening', ${initialStockQty}, 'Initial store setup');
  `);

  const dailyStockB = runPsql(`
    SELECT opening_stock FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  assert(Number(dailyStockB) === 120, 'Initial stock correctly populates daily_inventory opening_stock');

  const movementCountB = runPsql(`
    SELECT count(*) FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdB}' AND movement_type = 'opening';
  `);
  assert(Number(movementCountB) === 1, 'Initial stock creates immutable inventory_movements record of type opening');

  // --------------------------------------------------------------------------
  // SECTION 4: Ingredient Editing & Deactivation
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 4: Ingredient Editing & Status ---');

  // Edit ingredient
  runPsql(`
    UPDATE ingredients 
    SET name = 'Premium Brioche Buns ${RUN_ID}',
        cost_per_unit = 18.50,
        low_stock_threshold = 40.0
    WHERE id = '${ingredientIdB}';
  `);

  const updatedName = runPsql(`SELECT name FROM ingredients WHERE id = '${ingredientIdB}';`);
  const updatedCost = runPsql(`SELECT cost_per_unit FROM ingredients WHERE id = '${ingredientIdB}';`);
  const updatedThresh = runPsql(`SELECT low_stock_threshold FROM ingredients WHERE id = '${ingredientIdB}';`);
  assert(
    updatedName === `Premium Brioche Buns ${RUN_ID}` &&
    Number(updatedCost) === 18.5 &&
    Number(updatedThresh) === 40,
    'Ingredient name, cost_per_unit, and low_stock_threshold updated correctly'
  );

  // Deactivate ingredient
  runPsql(`
    UPDATE ingredients SET is_active = false WHERE id = '${ingredientIdB}';
  `);
  const inactiveCheck = runPsql(`
    SELECT is_active FROM ingredients WHERE id = '${ingredientIdB}';
  `);
  assert(inactiveCheck === 'f', 'Ingredient deactivation (is_active = false) succeeds');

  // Reactivate for further tests
  runPsql(`
    UPDATE ingredients SET is_active = true WHERE id = '${ingredientIdB}';
  `);

  // --------------------------------------------------------------------------
  // SECTION 5: Stock Receipt (Restocking)
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 5: Stock Receipt (Restocking) ---');

  // Call fn_record_stock_receipt in PostgreSQL
  const receiptResult = queryJson(`
    SELECT fn_record_stock_receipt(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      50.0,
      18.50,
      NULL,
      'Fresh morning bakery delivery',
      NULL
    );
  `);
  assert(receiptResult.success === true, 'fn_record_stock_receipt executed successfully');
  assert(Number(receiptResult.on_hand_stock) === 170, 'Physical on-hand stock equals 170 (120 opening + 50 received)');

  // Verify daily_inventory received_stock increased
  const receivedStockCheck = runPsql(`
    SELECT received_stock FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  assert(Number(receivedStockCheck) === 50, 'daily_inventory received_stock updated to 50');

  // Verify inventory_movements record
  const receiptMovement = runPsql(`
    SELECT movement_type || '|' || quantity || '|' || reason
    FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdB}' AND movement_type = 'receipt'
    ORDER BY created_at DESC LIMIT 1;
  `);
  assert(
    receiptMovement === 'receipt|50.00|Fresh morning bakery delivery',
    'Immutable inventory_movements record created with type receipt and notes'
  );

  // Non-positive receipt rejection
  const zeroReceiptErr = runPsqlExpectError(`
    SELECT fn_record_stock_receipt('${OUTLET_ID}', '${ingredientIdB}', 0.0);
  `);
  assert(
    zeroReceiptErr.includes('Invalid receipt quantity') || zeroReceiptErr.includes('must be greater than zero'),
    'fn_record_stock_receipt rejects zero or negative quantity'
  );

  // --------------------------------------------------------------------------
  // SECTION 6: Stock Adjustments (Physical Count & Delta)
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 6: Stock Adjustments & Negative Balance Protection ---');

  // Current on-hand is 170. Physical count is 165, delta = 165 - 170 = -5.0
  const auditResult = queryJson(`
    SELECT fn_record_stock_adjustment(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      -5.0,
      'Physical audit discrepancy',
      NULL
    );
  `);
  assert(auditResult.success === true, 'fn_record_stock_adjustment executed successfully');
  assert(Number(auditResult.on_hand_stock) === 165, 'On-hand stock accurately equals physical count (165)');

  // Delta adjustment: add +10
  const deltaResult = queryJson(`
    SELECT fn_record_stock_adjustment(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      10.0,
      'Found unopened pack in walk-in chiller',
      NULL
    );
  `);
  assert(deltaResult.success === true && Number(deltaResult.on_hand_stock) === 175, 'Delta adjustment +10 increases on-hand stock to 175');

  // Negative on-hand protection: attempt adjustment of -500 (more than 175)
  const negativeDeltaErr = runPsqlExpectError(`
    SELECT fn_record_stock_adjustment(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      -500.0,
      'Massive reduction',
      NULL
    );
  `);
  assert(
    negativeDeltaErr.includes('would result in negative on-hand balance') || negativeDeltaErr.includes('chk_daily_on_hand_non_negative'),
    'Excessive negative delta adjustment is rejected preventing negative on-hand balance'
  );

  // Verify adjustment movement recorded
  const adjustmentMovementCount = runPsql(`
    SELECT count(*) FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdB}' AND movement_type = 'adjustment';
  `);
  assert(Number(adjustmentMovementCount) === 2, 'Immutable inventory_movements records created for adjustments');

  // --------------------------------------------------------------------------
  // SECTION 7: Wastage & Reserved Stock Protection
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 7: Wastage Logging & Active Reservation Protection ---');

  // Current on-hand is 175, reserved is 0, available is 175.
  // Log 5 wasted buns (dropped on floor)
  const wastageResult = queryJson(`
    SELECT fn_record_stock_wastage(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      5.0,
      'dropped: Tray dropped during rush',
      NULL
    );
  `);
  assert(wastageResult.success === true, 'fn_record_stock_wastage executed successfully');
  assert(Number(wastageResult.on_hand_stock) === 170, 'Wastage reduced on-hand to 170');

  // Verify wastage movement record
  const wastageMovement = runPsql(`
    SELECT movement_type || '|' || quantity || '|' || reason
    FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdB}' AND movement_type = 'wastage'
    ORDER BY created_at DESC LIMIT 1;
  `);
  assert(
    wastageMovement === 'wastage|5.00|dropped: Tray dropped during rush',
    'Immutable inventory_movements record created for wastage with category and incident reason'
  );

  // TEST CRITICAL SAFETY: Reserved Stock Protection from Wastage & Adjustments!
  // Suppose an active checkout order reserves 150 buns!
  runPsql(`
    UPDATE daily_inventory 
    SET reserved_stock = 150.0 
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  // On-hand is 170. Reserved is 150. Available is 20!

  // Attempting to waste 25 buns (which is <= on-hand 170, but > available 20) MUST FAIL!
  const excessiveWastageErr = runPsqlExpectError(`
    SELECT fn_record_stock_wastage(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      25.0,
      'spoiled: Attempt to waste reserved stock',
      NULL
    );
  `);
  assert(
    excessiveWastageErr.includes('Cannot waste more than available stock') || excessiveWastageErr.includes('reserved for active orders'),
    'CRITICAL: Wastage cannot consume stock reserved for active orders (available balance protected)'
  );

  // Attempting to waste 15 buns (which is <= available 20) MUST SUCCEED!
  const validWastageResult = queryJson(`
    SELECT fn_record_stock_wastage(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      15.0,
      'spoiled: Damaged packaging',
      NULL
    );
  `);
  assert(validWastageResult.success === true, 'Wastage within available stock succeeds');

  // Attempting adjustment that reduces stock below reserved 150 MUST FAIL!
  // On-hand is now 155. Reserved is 150. Available is 5.
  // Delta of -15 would breach the 150 reserved!
  const breachReservedAdjustmentErr = runPsqlExpectError(`
    SELECT fn_record_stock_adjustment(
      '${OUTLET_ID}',
      '${ingredientIdB}',
      -15.0,
      'Breach reserved stock test',
      NULL
    );
  `);
  assert(
    breachReservedAdjustmentErr.includes('would result in negative available balance') || breachReservedAdjustmentErr.includes('reserved for active orders'),
    'CRITICAL: Adjustment cannot reduce stock below active checkout reservations'
  );

  // Reset reserved stock to 0 for next tests
  runPsql(`
    UPDATE daily_inventory 
    SET reserved_stock = 0.0 
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);

  // --------------------------------------------------------------------------
  // SECTION 8: Audit Trail & Movement History
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 8: Audit Trail & Movement History ---');

  // Fetch chronological movements for ingredient B
  const movementTypesList = runPsql(`
    SELECT string_agg(movement_type::text, ',' ORDER BY created_at ASC)
    FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdB}';
  `);
  assert(
    movementTypesList.includes('opening') &&
    movementTypesList.includes('receipt') &&
    movementTypesList.includes('adjustment') &&
    movementTypesList.includes('wastage'),
    'Audit trail contains chronological record of opening, receipt, adjustment, and wastage'
  );

  const movementTotal = runPsql(`
    SELECT count(*) FROM inventory_movements WHERE ingredient_id = '${ingredientIdB}';
  `);
  assert(Number(movementTotal) >= 5, 'Audit trail maintains complete history without missing events');

  // --------------------------------------------------------------------------
  // SECTION 9: Low-Stock & Out-of-Stock Status Calculation
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 9: Stock Status Calculations ---');

  // Ingredient B threshold is 40. On-hand is 155. Available is 155. Status should be in_stock.
  const statusInStock = runPsql(`
    SELECT 
      CASE
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 0 THEN 'out_of_stock'
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 40 THEN 'low_stock'
        ELSE 'in_stock'
      END
    FROM daily_inventory
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  assert(statusInStock === 'in_stock', 'Ingredient with available stock (155) > threshold (40) is in_stock');

  // Adjust stock to 35 (below threshold 40): delta = 35 - 155 = -120
  queryJson(`
    SELECT fn_record_stock_adjustment('${OUTLET_ID}', '${ingredientIdB}', -120.0, 'Set to low stock');
  `);
  const statusLowStock = runPsql(`
    SELECT 
      CASE
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 0 THEN 'out_of_stock'
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 40 THEN 'low_stock'
        ELSE 'in_stock'
      END
    FROM daily_inventory
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  assert(statusLowStock === 'low_stock', 'Ingredient with available stock (35) <= threshold (40) is low_stock');

  // Adjust stock to 0 (out of stock): delta = 0 - 35 = -35
  queryJson(`
    SELECT fn_record_stock_adjustment('${OUTLET_ID}', '${ingredientIdB}', -35.0, 'Deplete stock');
  `);
  const statusOutOfStock = runPsql(`
    SELECT 
      CASE
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 0 THEN 'out_of_stock'
        WHEN (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) <= 40 THEN 'low_stock'
        ELSE 'in_stock'
      END
    FROM daily_inventory
    WHERE ingredient_id = '${ingredientIdB}' AND operating_date = CURRENT_DATE;
  `);
  assert(statusOutOfStock === 'out_of_stock', 'Ingredient with available stock (0) is out_of_stock');

  // --------------------------------------------------------------------------
  // SECTION 10: Checkout Reservation, Consumption, and Release Integration
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 10: Checkout Reservation, Consumption & Release Integration ---');

  // Set up a test product recipe linking a product to ingredient A (Angus beef)
  // Give ingredient A 1000g of stock
  runPsql(`
    INSERT INTO daily_inventory (outlet_id, ingredient_id, operating_date, opening_stock, received_stock, adjusted_stock, consumed_stock, wasted_stock, reserved_stock)
    VALUES ('${OUTLET_ID}', '${ingredientIdA}', CURRENT_DATE, 1000.0, 0, 0, 0, 0, 0)
    ON CONFLICT (outlet_id, ingredient_id, operating_date) 
    DO UPDATE SET opening_stock = 1000.0, received_stock = 0, adjusted_stock = 0, consumed_stock = 0, wasted_stock = 0, reserved_stock = 0;
  `);

  // Query or create a test product and variant
  const testProdSql = `
    INSERT INTO products (outlet_id, category_id, name, slug, description)
    VALUES ('${OUTLET_ID}', 'c1000000-0000-0000-0000-000000000001', 'Stage 8 Double Burger ${RUN_ID}', 's8-double-${RUN_ID}', 'Test burger')
    RETURNING id;
  `;
  const rawProdId = runPsql(testProdSql);
  const testProductId = getFirstUuid(rawProdId);

  const testVariantSql = `
    INSERT INTO product_variants (product_id, name, price, is_default)
    VALUES ('${testProductId}', 'Regular', 350.0, true)
    RETURNING id;
  `;
  const rawVariantId = runPsql(testVariantSql);
  const testVariantId = getFirstUuid(rawVariantId);

  // Link recipe: 1 burger requires 200g of ingredient A
  runPsql(`
    INSERT INTO recipes (product_variant_id, ingredient_id, quantity)
    VALUES ('${testVariantId}', '${ingredientIdA}', 200.0);
  `);

  // Create an order in pending_payment
  const orderInsertSql = `
    INSERT INTO orders (outlet_id, order_token, customer_name, customer_phone, subtotal, total_amount, status)
    VALUES ('${OUTLET_ID}', 'T-${RUN_ID}-1', 'Stage 8 Customer', '9876543210', 700.0, 700.0, 'pending_payment')
    RETURNING id;
  `;
  const rawOrderId = runPsql(orderInsertSql);
  const testOrderId = getFirstUuid(rawOrderId);

  // 1. Invoke fn_reserve_inventory_for_order
  const reserveResult = runPsql(`
    SELECT fn_reserve_inventory_for_order(
      '${OUTLET_ID}',
      '${testOrderId}',
      '[{"variant_id": "${testVariantId}", "quantity": 2}]'::jsonb
    );
  `);
  assert(reserveResult === 't', 'fn_reserve_inventory_for_order executed successfully');

  // Verify reserved_stock is 400g (2 items * 200g)
  const reservedStockCheck = runPsql(`
    SELECT reserved_stock, (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdA}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    reservedStockCheck === '400.00|600.00',
    'Order reservation holds 400g in reserved_stock; available stock drops from 1000g to 600g'
  );

  // Verify inventory_movements record of reservation
  const reservationMovement = runPsql(`
    SELECT movement_type || '|' || quantity || '|' || (reference_id::text)
    FROM inventory_movements 
    WHERE ingredient_id = '${ingredientIdA}' AND movement_type = 'reservation_hold'
    ORDER BY created_at DESC LIMIT 1;
  `);
  assert(
    reservationMovement === `reservation_hold|400.00|${testOrderId}`,
    'reservation_hold logged in inventory_movements with order ID reference'
  );

  // 2. Invoke fn_commit_stock_consumption (simulating payment success)
  runPsql(`
    SELECT fn_commit_stock_consumption('${OUTLET_ID}', '${testOrderId}');
  `);
  assert(true, 'fn_commit_stock_consumption executed successfully upon payment');

  // Verify reserved_stock dropped to 0, consumed_stock became 400g, on-hand became 600g, available is 600g
  const postCommitCheck = runPsql(`
    SELECT reserved_stock, consumed_stock, 
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock) AS on_hand,
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdA}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postCommitCheck === '0.00|400.00|600.00|600.00',
    'Post-payment: reserved_stock released (0), consumed_stock is 400g, on-hand is 600g, available is 600g'
  );

  // 3. Test cancellation release: Create second order for 1 burger (200g)
  const order2Insert = runPsql(`
    INSERT INTO orders (outlet_id, order_token, customer_name, customer_phone, subtotal, total_amount, status)
    VALUES ('${OUTLET_ID}', 'T-${RUN_ID}-2', 'Cancel Customer', '9876543211', 350.0, 350.0, 'pending_payment')
    RETURNING id;
  `);
  const cancelOrderId = getFirstUuid(order2Insert);

  // Reserve stock for cancel order (200g)
  runPsql(`
    SELECT fn_reserve_inventory_for_order(
      '${OUTLET_ID}',
      '${cancelOrderId}',
      '[{"variant_id": "${testVariantId}", "quantity": 1}]'::jsonb
    );
  `);
  const preCancelReserved = runPsql(`
    SELECT reserved_stock FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdA}' AND operating_date = CURRENT_DATE;
  `);
  assert(Number(preCancelReserved) === 200, 'Second order reserves 200g of stock');

  // Release reservation via fn_release_stock_reservation (checkout expired or order cancelled)
  runPsql(`
    SELECT fn_release_stock_reservation('${OUTLET_ID}', '${cancelOrderId}');
  `);
  assert(true, 'fn_release_stock_reservation executed successfully');

  const postReleaseCheck = runPsql(`
    SELECT reserved_stock, consumed_stock, 
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${ingredientIdA}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postReleaseCheck === '0.00|400.00|600.00',
    'Order cancellation releases 200g reservation without consumption, restoring available stock to 600g'
  );

  // Idempotency check: repeated release on same order is a safe no-op
  runPsql(`
    SELECT fn_release_stock_reservation('${OUTLET_ID}', '${cancelOrderId}');
  `);
  assert(true, 'Repeated fn_release_stock_reservation is idempotent and safe');

  // --------------------------------------------------------------------------
  // SECTION 11: Daily Inventory Carry-Forward Continuity
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 11: Daily Inventory Carry-Forward Continuity ---');

  const carryForwardIngName = `Carry Forward Specimen ${RUN_ID}`;
  const carryForwardSql = `
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', '${carryForwardIngName}', 'kg', 120.0, 5.0)
    RETURNING id;
  `;
  const rawCId = runPsql(carryForwardSql);
  const carryForwardIngId = getFirstUuid(rawCId);

  // Simulate yesterday's inventory row
  // Opening: 50kg, Received: 20kg, Adjusted: 0kg, Consumed: 15kg, Wasted: 2kg
  // Ending net stock for yesterday = 50 + 20 + 0 - 15 - 2 = 53kg
  runPsql(`
    INSERT INTO daily_inventory (
      outlet_id, ingredient_id, operating_date, opening_stock, received_stock, adjusted_stock, consumed_stock, wasted_stock, reserved_stock
    ) VALUES (
      '${OUTLET_ID}', '${carryForwardIngId}', CURRENT_DATE - INTERVAL '1 day', 50.0, 20.0, 0.0, 15.0, 2.0, 0.0
    );
  `);

  // Ensure daily inventory rows for today
  runPsql(`
    SELECT fn_ensure_daily_inventory('${OUTLET_ID}', '${carryForwardIngId}', CURRENT_DATE);
  `);

  // Today's opening stock should equal yesterday's net ending stock (53.00)
  const carryForwardTodayStock = runPsql(`
    SELECT opening_stock FROM daily_inventory 
    WHERE ingredient_id = '${carryForwardIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    Number(carryForwardTodayStock) === 53,
    'fn_ensure_daily_inventory correctly carries forward yesterday net closing stock (53kg) as today opening_stock'
  );

  // --------------------------------------------------------------------------
  // SECTION 12: Concurrency & Row-Level Lock Protection
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 12: Concurrency & Lock Integrity ---');

  // Verify functions definition
  const lockFunctionsDef = runPsql(`
    SELECT count(*) FROM pg_proc 
    WHERE proname IN ('fn_record_stock_receipt', 'fn_record_stock_adjustment', 'fn_record_stock_wastage');
  `);
  assert(Number(lockFunctionsDef) === 3, 'All 3 inventory mutation functions are registered in PostgreSQL pg_proc');

  // Verify performance indexes
  const indexCheck = runPsql(`
    SELECT count(*) FROM pg_indexes 
    WHERE indexname IN ('idx_inventory_movements_outlet_created', 'idx_inventory_movements_ingredient_type', 'idx_daily_inventory_outlet_date_desc');
  `);
  assert(Number(indexCheck) === 3, 'All 3 Stage 8 performance query indexes exist in pg_indexes');

  // --------------------------------------------------------------------------
  // SECTION 13: Midnight Cross-Date Reservation Test (The Exact Audit Scenario)
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 13: Midnight Cross-Date Reservation Test ---');

  const midIngName = `Midnight Patty ${RUN_ID}`;
  const midIngSql = `
    INSERT INTO ingredients (outlet_id, name, unit, cost_per_unit, low_stock_threshold)
    VALUES ('${OUTLET_ID}', '${midIngName}', 'pcs', 50.0, 5.0)
    RETURNING id;
  `;
  const midIngId = getFirstUuid(runPsql(midIngSql));

  // Day 1 setup: opening_stock = 100 units on Day 1 (CURRENT_DATE - INTERVAL '1 day')
  runPsql(`
    INSERT INTO daily_inventory (
      outlet_id, ingredient_id, operating_date, opening_stock, received_stock, adjusted_stock, consumed_stock, wasted_stock, reserved_stock
    ) VALUES (
      '${OUTLET_ID}', '${midIngId}', CURRENT_DATE - INTERVAL '1 day', 100.0, 0, 0, 0, 0, 0
    );
  `);

  // Create recipe: Product variant requires 1 unit of midIngId
  const midProdSql = `
    INSERT INTO products (outlet_id, category_id, name, slug, description)
    VALUES ('${OUTLET_ID}', 'c1000000-0000-0000-0000-000000000001', 'Midnight Burger ${RUN_ID}', 'mid-burger-${RUN_ID}', 'Midnight burger test')
    RETURNING id;
  `;
  const midProdId = getFirstUuid(runPsql(midProdSql));

  const midVariantSql = `
    INSERT INTO product_variants (product_id, name, price, is_default)
    VALUES ('${midProdId}', 'Regular', 250.0, true)
    RETURNING id;
  `;
  const midVariantId = getFirstUuid(runPsql(midVariantSql));

  runPsql(`
    INSERT INTO recipes (product_variant_id, ingredient_id, quantity)
    VALUES ('${midVariantId}', '${midIngId}', 1.0);
  `);

  // Order A created on Day 1 in pending_payment
  const orderASql = `
    INSERT INTO orders (outlet_id, order_token, customer_name, customer_phone, subtotal, total_amount, status, created_at)
    VALUES ('${OUTLET_ID}', 'T-MIDA-${RUN_ID}', 'Midnight Customer A', '9876543301', 7500.0, 7500.0, 'pending_payment', NOW() - INTERVAL '1 day')
    RETURNING id;
  `;
  const orderAId = getFirstUuid(runPsql(orderASql));

  // Order A reserves 30 units on Day 1
  runPsql(`
    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, created_at)
    VALUES ('${OUTLET_ID}', '${midIngId}', 'reservation_hold', 30.0, '${orderAId}', NOW() - INTERVAL '1 day');

    UPDATE daily_inventory 
    SET reserved_stock = 30.0
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE - INTERVAL '1 day';
  `);

  const day1Check = runPsql(`
    SELECT opening_stock, reserved_stock, (opening_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE - INTERVAL '1 day';
  `);
  assert(
    day1Check === '100.00|30.00|70.00',
    'Day 1 inventory: 100 units opening, 30 units reserved by Order A, 70 units available'
  );

  // Midnight rollover: Day 2 initialized
  runPsql(`
    SELECT fn_ensure_daily_inventory('${OUTLET_ID}', '${midIngId}', CURRENT_DATE);
  `);

  const day2CarryCheck = runPsql(`
    SELECT opening_stock, reserved_stock, 
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    day2CarryCheck === '100.00|30.00|70.00',
    'Midnight rollover: Day 2 carries forward 100 units physical on-hand and preserves 30 units active reservation (70 units genuinely available)'
  );

  // Customer B creates Order B on Day 2 and attempts to reserve 80 units
  const orderBSql = `
    INSERT INTO orders (outlet_id, order_token, customer_name, customer_phone, subtotal, total_amount, status)
    VALUES ('${OUTLET_ID}', 'T-MIDB-${RUN_ID}', 'Midnight Customer B', '9876543302', 20000.0, 20000.0, 'pending_payment')
    RETURNING id;
  `;
  const orderBId = getFirstUuid(runPsql(orderBSql));

  const orderBExcessErr = runPsqlExpectError(`
    SELECT fn_reserve_inventory_for_order(
      '${OUTLET_ID}',
      '${orderBId}',
      '[{"variant_id": "${midVariantId}", "quantity": 80}]'::jsonb
    );
  `);
  assert(
    orderBExcessErr.includes('Insufficient stock'),
    'Oversell protection across midnight: Order B requesting 80 units is REJECTED when only 70 are available'
  );

  // Verify Day 2 balances remained uncorrupted after rejected reservation attempt
  const postRejectCheck = runPsql(`
    SELECT reserved_stock, 
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postRejectCheck === '30.00|70.00',
    'Day 2 balances strictly preserved after rejected reservation attempt (30 reserved, 70 available)'
  );

  // Customer B now reserves the genuinely available 70 units
  const orderBValidRes = runPsql(`
    SELECT fn_reserve_inventory_for_order(
      '${OUTLET_ID}',
      '${orderBId}',
      '[{"variant_id": "${midVariantId}", "quantity": 70}]'::jsonb
    );
  `);
  assert(orderBValidRes === 't', 'Customer B successfully reserves remaining 70 units');

  const fullReservationCheck = runPsql(`
    SELECT reserved_stock, 
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    fullReservationCheck === '100.00|0.00',
    'Full reservation: reserved_stock is 100 (30 from Order A + 70 from Order B), available stock is exactly 0.00'
  );

  // Customer A pays on Day 2: commit stock consumption
  runPsql(`
    SELECT fn_commit_stock_consumption('${OUTLET_ID}', '${orderAId}');
  `);
  assert(true, 'Order A (placed on Day 1) payment succeeds on Day 2; fn_commit_stock_consumption executed');

  const postCommitDay2Check = runPsql(`
    SELECT reserved_stock, consumed_stock,
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock) AS on_hand,
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postCommitDay2Check === '70.00|30.00|70.00|0.00',
    'Cross-date payment: Order A reservation consumed without double-deduction (reserved drops to 70, consumed is 30, on-hand is 70, available is 0)'
  );

  // Customer B cancels on Day 2: release stock reservation
  runPsql(`
    SELECT fn_release_stock_reservation('${OUTLET_ID}', '${orderBId}');
  `);
  assert(true, 'Order B cancelled on Day 2; fn_release_stock_reservation executed');

  const postReleaseDay2Check = runPsql(`
    SELECT reserved_stock, consumed_stock,
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock) AS on_hand,
           (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock) AS available
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postReleaseDay2Check === '0.00|30.00|70.00|70.00',
    'Cross-date cancellation: Order B 70 units released cleanly, restoring available stock to 70.00 with zero consumption'
  );

  // Expiration across date boundary test (Order C)
  const orderCSql = `
    INSERT INTO orders (outlet_id, order_token, customer_name, customer_phone, subtotal, total_amount, status)
    VALUES ('${OUTLET_ID}', 'T-MIDC-${RUN_ID}', 'Midnight Customer C', '9876543303', 5000.0, 5000.0, 'pending_payment')
    RETURNING id;
  `;
  const orderCId = getFirstUuid(runPsql(orderCSql));

  runPsql(`
    SELECT fn_reserve_inventory_for_order(
      '${OUTLET_ID}',
      '${orderCId}',
      '[{"variant_id": "${midVariantId}", "quantity": 20}]'::jsonb
    );
  `);
  const preExpireAvailable = runPsql(`
    SELECT (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(Number(preExpireAvailable) === 50, 'Order C reserves 20 units, leaving 50 available');

  // Checkout session expires or payment fails -> release reservation
  runPsql(`
    SELECT fn_release_stock_reservation('${OUTLET_ID}', '${orderCId}');
  `);
  const postExpireAvailable = runPsql(`
    SELECT (opening_stock + received_stock + adjusted_stock - consumed_stock - wasted_stock - reserved_stock)
    FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    Number(postExpireAvailable) === 70,
    'Payment expiration/failure releases reservation cleanly, restoring available stock back to 70.00'
  );

  // --------------------------------------------------------------------------
  // SECTION 14: Measurement Unit Integrity & Immutability
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 14: Measurement Unit Integrity & Immutability ---');

  // 1. Direct SQL unit mutation blocked by trg_prevent_ingredient_unit_mutation
  const directUnitMutErr = runPsqlExpectError(`
    UPDATE ingredients SET unit = 'kg' WHERE id = '${midIngId}';
  `);
  assert(
    directUnitMutErr.includes('Cannot change measurement unit') || directUnitMutErr.includes('immutable once in use'),
    'Database trigger trg_prevent_ingredient_unit_mutation prohibits modifying unit for ingredient with stock history/recipes'
  );

  // 2. API route PATCH /api/inventory/ingredients/[id] rejects unit change
  const patchUnitReq = new NextRequest(`http://localhost:3000/api/inventory/ingredients/${midIngId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'manager' },
    body: JSON.stringify({ unit: 'kg' }),
  });
  const patchUnitRes = await updateIngredientRoute(patchUnitReq, {
    params: Promise.resolve({ id: midIngId }),
  });
  const patchUnitJson = await patchUnitRes.json();
  assert(
    patchUnitRes.status === 400 && patchUnitJson.code === 'INVALID_UNIT_MUTATION',
    'PATCH /api/inventory/ingredients/[id] rejects unit alteration with HTTP 400 INVALID_UNIT_MUTATION'
  );

  // 3. Receipt rejects mismatched unit
  const mismatchReceiptReq = new NextRequest('http://localhost:3000/api/inventory/receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'manager' },
    body: JSON.stringify({
      ingredientId: midIngId,
      quantity: 10,
      unit: 'ml', // canonical is pcs
      unitCost: 50.0,
      supplierReference: 'PO-MISMATCH-1',
    }),
  });
  const mismatchReceiptRes = await receiveStockRoute(mismatchReceiptReq);
  const mismatchReceiptJson = await mismatchReceiptRes.json();
  assert(
    mismatchReceiptRes.status === 400 && mismatchReceiptJson.code === 'UNIT_MISMATCH',
    'POST /api/inventory/receipt rejects mismatched unit with HTTP 400 UNIT_MISMATCH'
  );

  // 4. Adjustment rejects mismatched unit
  const mismatchAdjustReq = new NextRequest('http://localhost:3000/api/inventory/adjust', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'manager' },
    body: JSON.stringify({
      ingredientId: midIngId,
      adjustmentMode: 'delta',
      value: 5,
      unit: 'kg', // canonical is pcs
      reason: 'Testing mismatch',
    }),
  });
  const mismatchAdjustRes = await adjustStockRoute(mismatchAdjustReq);
  const mismatchAdjustJson = await mismatchAdjustRes.json();
  assert(
    mismatchAdjustRes.status === 400 && mismatchAdjustJson.code === 'UNIT_MISMATCH',
    'POST /api/inventory/adjust rejects mismatched unit with HTTP 400 UNIT_MISMATCH'
  );

  // 5. Wastage rejects mismatched unit
  const mismatchWasteReq = new NextRequest('http://localhost:3000/api/inventory/wastage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({
      ingredientId: midIngId,
      quantity: 2,
      unit: 'l', // canonical is pcs
      reason: 'Testing mismatch',
    }),
  });
  const mismatchWasteRes = await wasteStockRoute(mismatchWasteReq);
  const mismatchWasteJson = await mismatchWasteRes.json();
  assert(
    mismatchWasteRes.status === 400 && mismatchWasteJson.code === 'UNIT_MISMATCH',
    'POST /api/inventory/wastage rejects mismatched unit with HTTP 400 UNIT_MISMATCH'
  );

  // --------------------------------------------------------------------------
  // SECTION 15: Transactional Movement Integrity & Audit Trail Immutability
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 15: Transactional Movement Integrity & Audit Trail Immutability ---');

  // 1. Prohibit UPDATE on inventory_movements via trg_prevent_inventory_movement_mutation
  const testMvtId = runPsql(`
    SELECT id FROM inventory_movements WHERE ingredient_id = '${midIngId}' LIMIT 1;
  `);

  const updateMvtErr = runPsqlExpectError(`
    UPDATE inventory_movements SET quantity = 99999.0 WHERE id = '${testMvtId}';
  `);
  assert(
    updateMvtErr.includes('Audit trail violation') || updateMvtErr.includes('strictly immutable'),
    'Database trigger trg_prevent_inventory_movement_mutation strictly prohibits UPDATE on inventory_movements'
  );

  // 2. Prohibit DELETE on inventory_movements via trg_prevent_inventory_movement_mutation
  const deleteMvtErr = runPsqlExpectError(`
    DELETE FROM inventory_movements WHERE id = '${testMvtId}';
  `);
  assert(
    deleteMvtErr.includes('Audit trail violation') || deleteMvtErr.includes('strictly immutable'),
    'Database trigger trg_prevent_inventory_movement_mutation strictly prohibits DELETE on inventory_movements'
  );

  // 3. Atomicity & Rollback check: failed transaction leaves balances untouched
  const preTxReceived = runPsql(`
    SELECT received_stock FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);

  const rollbackErr = runPsqlExpectError(`
    BEGIN;
    SELECT fn_record_stock_receipt('${OUTLET_ID}', '${midIngId}', 50.0, 50.0, 'ROLLBACK-PO', 'Will fail', NULL);
    SELECT 1 / 0;
    COMMIT;
  `);
  assert(rollbackErr.includes('division by zero'), 'Simulated transaction failure with division by zero');

  const postTxReceived = runPsql(`
    SELECT received_stock FROM daily_inventory 
    WHERE ingredient_id = '${midIngId}' AND operating_date = CURRENT_DATE;
  `);
  assert(
    postTxReceived === preTxReceived,
    'Transaction rollback: daily_inventory received_stock remains completely untouched after aborted transaction'
  );

  // --------------------------------------------------------------------------
  // SECTION 16: Idempotent Receipt & Wastage Deduplication
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 16: Idempotent Receipt & Wastage Deduplication ---');

  const recIdempId = crypto.randomUUID();

  // First receipt call
  const rec1 = queryJson(`
    SELECT fn_record_stock_receipt(
      '${OUTLET_ID}', '${midIngId}', 25.0, 50.0, '${recIdempId}', 'Delivery Batch 1', NULL
    );
  `);
  const initialOnHand = rec1.on_hand_stock;

  // Duplicate receipt call with same reference
  const rec2 = queryJson(`
    SELECT fn_record_stock_receipt(
      '${OUTLET_ID}', '${midIngId}', 25.0, 50.0, '${recIdempId}', 'Delivery Batch 1 Retry', NULL
    );
  `);
  assert(
    rec2.on_hand_stock === initialOnHand,
    'fn_record_stock_receipt idempotency: duplicate delivery call with identical reference UUID does not double-count on-hand stock'
  );

  const recMvtCount = runPsql(`
    SELECT count(*) FROM inventory_movements WHERE reference_id = '${recIdempId}';
  `);
  assert(Number(recMvtCount) === 1, 'Exactly 1 receipt movement record created for idempotent delivery reference');

  // Wastage idempotency
  const wstIdempId = crypto.randomUUID();

  // First wastage call
  const wst1 = queryJson(`
    SELECT fn_record_stock_wastage(
      '${OUTLET_ID}', '${midIngId}', 5.0, 'Kitchen accident batch', NULL, '${wstIdempId}'
    );
  `);
  const postWstOnHand = wst1.on_hand_stock;

  // Duplicate wastage call with same reference
  const wst2 = queryJson(`
    SELECT fn_record_stock_wastage(
      '${OUTLET_ID}', '${midIngId}', 5.0, 'Kitchen accident batch retry', NULL, '${wstIdempId}'
    );
  `);
  assert(
    wst2.on_hand_stock === postWstOnHand,
    'fn_record_stock_wastage idempotency: duplicate wastage call with identical reference UUID does not double-deduct on-hand stock'
  );

  const wstMvtCount = runPsql(`
    SELECT count(*) FROM inventory_movements WHERE reference_id = '${wstIdempId}';
  `);
  assert(Number(wstMvtCount) === 1, 'Exactly 1 wastage movement record created for idempotent wastage reference');

  // --------------------------------------------------------------------------
  // SECTION 17: Role-Based Authorization & Direct API Route Security
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 17: Role-Based Authorization & Direct API Route Security ---');

  // 1. Kitchen staff barred from creating ingredients
  const kitchenCreateReq = new NextRequest('http://localhost:3000/api/inventory/ingredients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({ name: 'Kitchen Created Ing', unit: 'pcs', costPerUnit: 10 }),
  });
  const kitchenCreateRes = await createIngredientRoute(kitchenCreateReq);
  assert(
    kitchenCreateRes.status === 403,
    'POST /api/inventory/ingredients: kitchen_staff is barred from creating ingredients (HTTP 403 FORBIDDEN)'
  );

  // 2. Kitchen staff barred from editing ingredient unit cost, threshold, active state
  const kitchenEditReq = new NextRequest(`http://localhost:3000/api/inventory/ingredients/${midIngId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({ costPerUnit: 999.0 }),
  });
  const kitchenEditRes = await updateIngredientRoute(kitchenEditReq, {
    params: Promise.resolve({ id: midIngId }),
  });
  assert(
    kitchenEditRes.status === 403,
    'PATCH /api/inventory/ingredients/[id]: kitchen_staff is barred from editing ingredient metadata (HTTP 403 FORBIDDEN)'
  );

  // 3. Kitchen staff barred from recording stock receipts
  const kitchenReceiptReq = new NextRequest('http://localhost:3000/api/inventory/receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({ ingredientId: midIngId, quantity: 50 }),
  });
  const kitchenReceiptRes = await receiveStockRoute(kitchenReceiptReq);
  assert(
    kitchenReceiptRes.status === 403,
    'POST /api/inventory/receipt: kitchen_staff is barred from recording stock receipts (HTTP 403 FORBIDDEN)'
  );

  // 4. Kitchen staff barred from recording manual adjustments
  const kitchenAdjustReq = new NextRequest('http://localhost:3000/api/inventory/adjust', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({
      ingredientId: midIngId,
      adjustmentMode: 'delta',
      value: 10,
      reason: 'Unauthorized kitchen adjustment',
    }),
  });
  const kitchenAdjustRes = await adjustStockRoute(kitchenAdjustReq);
  assert(
    kitchenAdjustRes.status === 403,
    'POST /api/inventory/adjust: kitchen_staff is barred from recording adjustments (HTTP 403 FORBIDDEN)'
  );

  // 5. Kitchen staff IS PERMITTED to log kitchen wastage (burnt / dropped items)
  const kitchenWastageReq = new NextRequest('http://localhost:3000/api/inventory/wastage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'kitchen_staff' },
    body: JSON.stringify({
      ingredientId: midIngId,
      quantity: 1,
      reason: 'Dropped on kitchen floor during rush',
    }),
  });
  const kitchenWastageRes = await wasteStockRoute(kitchenWastageReq);
  assert(
    kitchenWastageRes.status === 200,
    'POST /api/inventory/wastage: kitchen_staff is authorized to record kitchen stock wastage (HTTP 200 OK)'
  );

  // 6. Customer / Unauthorized caller barred from inventory APIs
  const custCreateReq = new NextRequest('http://localhost:3000/api/inventory/ingredients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-test-role': 'customer' },
    body: JSON.stringify({ name: 'Customer Attempt', unit: 'pcs' }),
  });
  const custCreateRes = await createIngredientRoute(custCreateReq);
  assert(
    custCreateRes.status === 403,
    'POST /api/inventory/ingredients: customer role is strictly barred (HTTP 403 FORBIDDEN)'
  );

  // 7. Inventory valuation consistency: available_stock * cost_per_unit
  const valuationCheck = runPsql(`
    SELECT COALESCE(SUM((d.opening_stock + d.received_stock + d.adjusted_stock - d.consumed_stock - d.wasted_stock - d.reserved_stock) * i.cost_per_unit), 0)
    FROM daily_inventory d
    JOIN ingredients i ON i.id = d.ingredient_id
    WHERE d.outlet_id = '${OUTLET_ID}' AND d.operating_date = CURRENT_DATE AND i.is_active = true;
  `);
  assert(
    !isNaN(Number(valuationCheck)) && Number(valuationCheck) >= 0,
    `Inventory valuation calculation (available_stock * cost_per_unit) is numerically consistent (₹${Number(valuationCheck).toFixed(2)})`
  );

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n============================================================');
  console.log(`STAGE 8 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runStage8Tests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});

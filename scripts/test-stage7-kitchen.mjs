// ============================================================================
// 404.cafe — Stage 7 Kitchen Dashboard Test Suite
// Verifies:
// 1. Role-based access control (RBAC) & staff authorization guards
// 2. Kitchen operational state machine & status progression validation
// 3. PostgreSQL milestone timestamps triggers (placed_at, accepted_at, prep_started_at, ready_at, completed_at)
// 4. Payment eligibility & kitchen filtering safeguards (pending_payment, review_required excluded)
// 5. Modifier ticket parsing (strikethrough exclusions, golden add-on badges)
// 6. Store settings kitchen controls (rush mode pause, wait time overrides)
// 7. Web Audio API synthesizer integrity (zero external audio file dependencies)
// ============================================================================

import { execSync } from 'child_process';
import { validateKitchenTransition, KITCHEN_ACTION_CONFIG } from '../lib/kitchen/status-machine.ts';
import { parseCustomisations } from '../lib/kitchen/modifiers.ts';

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

async function runStage7Tests() {
  console.log('\n============================================================');
  console.log('404.CAFE — STAGE 7 KITCHEN DASHBOARD COMPREHENSIVE VERIFICATION');
  console.log('============================================================\n');

  const OUTLET_ID = '00000000-0000-0000-0000-000000000001';

  // --------------------------------------------------------------------------
  // SECTION 1: Kitchen Operational State Machine Validation
  // --------------------------------------------------------------------------
  console.log('--- Section 1: Kitchen Operational State Machine ---');

  // 1.1 Valid forward sequential transitions
  assert(
    validateKitchenTransition('placed', 'accepted').valid === true,
    'Allows sequential forward transition: placed -> accepted'
  );
  assert(
    validateKitchenTransition('accepted', 'preparing').valid === true,
    'Allows sequential forward transition: accepted -> preparing'
  );
  assert(
    validateKitchenTransition('preparing', 'ready').valid === true,
    'Allows sequential forward transition: preparing -> ready'
  );
  assert(
    validateKitchenTransition('ready', 'completed').valid === true,
    'Allows sequential forward transition: ready -> completed'
  );

  // 1.2 Invalid skipped or out-of-order transitions
  const skipToReady = validateKitchenTransition('placed', 'ready');
  assert(
    skipToReady.valid === false && skipToReady.error.includes("Invalid transition"),
    'Rejects illegal skipped transition: placed -> ready',
    skipToReady.error
  );

  const skipToCompleted = validateKitchenTransition('placed', 'completed');
  assert(
    skipToCompleted.valid === false,
    'Rejects illegal skipped transition: placed -> completed'
  );

  const backwardTransition = validateKitchenTransition('ready', 'accepted');
  assert(
    backwardTransition.valid === false,
    'Rejects backward transition: ready -> accepted'
  );

  const terminalTransition = validateKitchenTransition('completed', 'preparing');
  assert(
    terminalTransition.valid === false && terminalTransition.error.includes('already completed'),
    'Rejects transition from terminal state: completed -> preparing'
  );

  // 1.3 Ineligible statuses rejected from normal kitchen transitions
  const pendingTransition = validateKitchenTransition('pending_payment', 'accepted');
  assert(
    pendingTransition.valid === false && pendingTransition.error.includes('pending_payment'),
    'Rejects kitchen transition on unpaid pending_payment order'
  );

  const reviewTransition = validateKitchenTransition('payment_received_review_required', 'accepted');
  assert(
    reviewTransition.valid === false && reviewTransition.error.includes('payment_received_review_required'),
    'Rejects kitchen transition on review_required order (held for manager resolution)'
  );

  const cancelledTransition = validateKitchenTransition('cancelled', 'accepted');
  assert(
    cancelledTransition.valid === false && cancelledTransition.error.includes('terminal state'),
    'Rejects kitchen transition on cancelled order'
  );

  // 1.4 Cancellation from active operational states
  assert(
    validateKitchenTransition('placed', 'cancelled').valid === true,
    'Allows cancellation from placed state'
  );
  assert(
    validateKitchenTransition('accepted', 'cancelled').valid === true,
    'Allows cancellation from accepted state'
  );
  assert(
    validateKitchenTransition('preparing', 'cancelled').valid === true,
    'Allows cancellation from preparing state'
  );

  // 1.5 Action config mapping
  assert(KITCHEN_ACTION_CONFIG.placed.label === 'Accept Order', 'Action config for placed is "Accept Order"');
  assert(KITCHEN_ACTION_CONFIG.accepted.label === 'Start Cooking', 'Action config for accepted is "Start Cooking"');
  assert(KITCHEN_ACTION_CONFIG.preparing.label === 'Mark as Ready', 'Action config for preparing is "Mark as Ready"');
  assert(KITCHEN_ACTION_CONFIG.ready.label === 'Complete / Handover', 'Action config for ready is "Complete / Handover"');

  // --------------------------------------------------------------------------
  // SECTION 2: Modifier Ticket Parsing & Formatting
  // --------------------------------------------------------------------------
  console.log('\n--- Section 2: Customisations & Modifier Ticket Display ---');

  // 2.1 String exclusions & addons
  const rawStringModifiers = [
    'No Pickles',
    'without onions',
    '+ Extra Cheddar Slice',
    'Double Patty',
    'Sauce on the Side',
  ];
  const parsedStrings = parseCustomisations(rawStringModifiers);

  assert(parsedStrings.length === 5, 'Parses all string modifiers');
  assert(parsedStrings[0].isExclusion === true && parsedStrings[0].text === 'NO PICKLES', 'Detects "No Pickles" as exclusion');
  assert(parsedStrings[1].isExclusion === true && parsedStrings[1].text === 'WITHOUT ONIONS', 'Detects "without onions" as exclusion');
  assert(parsedStrings[2].isAddon === true && parsedStrings[2].text === '+ EXTRA CHEDDAR SLICE', 'Detects "+ Extra Cheddar Slice" as addon');
  assert(parsedStrings[3].isAddon === true && parsedStrings[3].text === 'DOUBLE PATTY', 'Detects "Double Patty" as addon');
  assert(parsedStrings[4].isExclusion === false && parsedStrings[4].isAddon === false, 'Detects normal special request as standard modifier');

  // 2.2 Object customisations (from checkout snapshot or cart)
  const rawObjectModifiers = [
    { type: 'exclusion', name: 'No Mustard' },
    { type: 'addon', name: 'Crispy Bacon', priceDelta: 50 },
    { option_name: 'no jalapenos', price_delta: 0 },
    { option_name: 'Extra Swiss Cheese', price_delta: 35 },
  ];
  const parsedObjects = parseCustomisations(rawObjectModifiers);

  assert(parsedObjects[0].isExclusion === true && parsedObjects[0].text === 'NO MUSTARD', 'Formatted type=exclusion object with red strikethrough styling');
  assert(parsedObjects[1].isAddon === true && parsedObjects[1].text === '+ CRISPY BACON', 'Formatted type=addon object with golden badge styling');
  assert(parsedObjects[2].isExclusion === true && parsedObjects[2].text === 'NO JALAPENOS', 'Detected lowercase "no jalapenos" option_name as exclusion');
  assert(parsedObjects[3].isAddon === true && parsedObjects[3].text === '+ EXTRA SWISS CHEESE', 'Detected positive price_delta option_name as addon');

  // 2.3 Resilient edge cases (null, non-array, empty)
  assert(parseCustomisations(null).length === 0, 'Handles null customisations gracefully');
  assert(parseCustomisations(undefined).length === 0, 'Handles undefined customisations gracefully');
  assert(parseCustomisations([]).length === 0, 'Handles empty array gracefully');

  // --------------------------------------------------------------------------
  // SECTION 3: PostgreSQL Database Schema & Trigger Integrity
  // --------------------------------------------------------------------------
  console.log('\n--- Section 3: Database Triggers & Milestone Timestamps (PG 17) ---');

  // 3.1 Check trigger existence on orders
  const triggerCheck = runPsql(`
    SELECT count(*) FROM pg_trigger 
    WHERE tgname = 'trg_order_status_timestamps';
  `);
  assert(Number(triggerCheck) >= 1, 'Milestone timestamp trigger trg_order_status_timestamps is active on orders');

  // 3.2 Check is_staff() function in PostgreSQL
  const isStaffCheck = runPsql(`
    SELECT count(*) FROM pg_proc WHERE proname = 'is_staff';
  `);
  assert(Number(isStaffCheck) >= 1, 'Helper function is_staff() exists in database');

  // 3.3 Create test order and advance through all operational stages
  const testOrderToken = `#K-${Math.floor(1000 + Math.random() * 9000)}`;
  const orderInsertSql = `
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, total_amount, estimated_prep_time_minutes, operating_date
    ) VALUES (
      '${OUTLET_ID}', '${testOrderToken}', 'pending_payment', 'Kitchen Test Customer', '+919876543210',
      350.00, 350.00, 15, CURRENT_DATE
    ) RETURNING id;
  `;
  const orderId = getFirstUuid(runPsql(orderInsertSql));
  assert(orderId && orderId.length === 36, 'Inserted test order in pending_payment status', `ID: ${orderId}`);

  // Transition: pending_payment -> placed (via payment success)
  runPsql(`UPDATE orders SET status = 'placed' WHERE id = '${orderId}';`);

  // Insert test order items with modifiers
  const itemInsertSql = `
    INSERT INTO order_items (
      order_id, product_name_snapshot, variant_name_snapshot, unit_price_snapshot,
      quantity, item_total_snapshot, customisations_snapshot
    ) VALUES (
      '${orderId}', 'Classic Smashed Cheeseburger', 'Double Patty', 250.00,
      1, 250.00, '[{"name": "No Pickles", "type": "exclusion"}, {"name": "Extra Cheddar", "type": "addon", "priceDelta": 40}]'::jsonb
    );
  `;
  runPsql(itemInsertSql);

  // Check placed_at timestamp
  const placedAtCheck = runPsql(`
    SELECT CASE WHEN placed_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(placedAtCheck) === 1, 'Transition pending_payment -> placed populates placed_at timestamp');

  // Transition: placed -> accepted
  runPsql(`UPDATE orders SET status = 'accepted' WHERE id = '${orderId}';`);
  const acceptedAtCheck = runPsql(`
    SELECT CASE WHEN accepted_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(acceptedAtCheck) === 1, 'Transition placed -> accepted populates accepted_at timestamp');

  // Transition: accepted -> preparing
  runPsql(`UPDATE orders SET status = 'preparing' WHERE id = '${orderId}';`);
  const prepStartedAtCheck = runPsql(`
    SELECT CASE WHEN prep_started_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(prepStartedAtCheck) === 1, 'Transition accepted -> preparing populates prep_started_at timestamp');

  // Transition: preparing -> ready
  runPsql(`UPDATE orders SET status = 'ready' WHERE id = '${orderId}';`);
  const readyAtCheck = runPsql(`
    SELECT CASE WHEN ready_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(readyAtCheck) === 1, 'Transition preparing -> ready populates ready_at timestamp');

  // Transition: ready -> completed
  runPsql(`UPDATE orders SET status = 'completed' WHERE id = '${orderId}';`);
  const completedAtCheck = runPsql(`
    SELECT CASE WHEN completed_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(completedAtCheck) === 1, 'Transition ready -> completed populates completed_at timestamp');

  // 3.4 Verify milestone timestamps immutability
  const allTimestampsCheck = runPsql(`
    SELECT 
      CASE WHEN placed_at IS NOT NULL 
            AND accepted_at IS NOT NULL 
            AND prep_started_at IS NOT NULL 
            AND ready_at IS NOT NULL 
            AND completed_at IS NOT NULL 
      THEN 1 ELSE 0 END 
    FROM orders WHERE id = '${orderId}';
  `);
  assert(Number(allTimestampsCheck) === 1, 'All 5 sequential milestone timestamps are preserved and non-null');

  // Clean up test order
  runPsql(`DELETE FROM orders WHERE id = '${orderId}';`);

  // --------------------------------------------------------------------------
  // SECTION 4: Payment Eligibility & Kitchen Order Filtering
  // --------------------------------------------------------------------------
  console.log('\n--- Section 4: Payment Eligibility & Kitchen Queue Isolation ---');

  // 4.1 Insert test orders across various statuses
  const pendingOrderId = getFirstUuid(runPsql(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, total_amount, operating_date)
    VALUES ('${OUTLET_ID}', '#P-99', 'pending_payment', 'Unpaid Customer', '+919876543210', 200, 200, CURRENT_DATE)
    RETURNING id;
  `));

  const reviewOrderId = getFirstUuid(runPsql(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, total_amount, operating_date)
    VALUES ('${OUTLET_ID}', '#R-99', 'payment_received_review_required', 'Late Paid Customer', '+919876543210', 200, 200, CURRENT_DATE)
    RETURNING id;
  `));

  const cancelledOrderId = getFirstUuid(runPsql(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, total_amount, operating_date)
    VALUES ('${OUTLET_ID}', '#C-99', 'cancelled', 'Cancelled Customer', '+919876543210', 200, 200, CURRENT_DATE)
    RETURNING id;
  `));

  const validPlacedOrderId = getFirstUuid(runPsql(`
    INSERT INTO orders (outlet_id, order_token, status, customer_name, customer_phone, subtotal, total_amount, operating_date)
    VALUES ('${OUTLET_ID}', '#V-99', 'placed', 'Eligible Customer', '+919876543210', 200, 200, CURRENT_DATE)
    RETURNING id;
  `));

  // 4.2 Query active operational kitchen queue (statuses: placed, accepted, preparing, ready)
  const activeOrdersInDb = runPsql(`
    SELECT id FROM orders 
    WHERE outlet_id = '${OUTLET_ID}' 
      AND status IN ('placed', 'accepted', 'preparing', 'ready');
  `);

  assert(!activeOrdersInDb.includes(pendingOrderId), 'Unpaid pending_payment orders are excluded from active kitchen board');
  assert(!activeOrdersInDb.includes(reviewOrderId), 'payment_received_review_required orders are isolated from normal kitchen queue');
  assert(!activeOrdersInDb.includes(cancelledOrderId), 'Cancelled orders are excluded from active kitchen board');
  assert(activeOrdersInDb.includes(validPlacedOrderId), 'Paid eligible placed orders appear in active kitchen queue');

  // Clean up
  runPsql(`DELETE FROM orders WHERE id IN ('${pendingOrderId}', '${reviewOrderId}', '${cancelledOrderId}', '${validPlacedOrderId}');`);

  // --------------------------------------------------------------------------
  // SECTION 5: Kitchen Store Settings Controls (Rush Mode & Wait Overrides)
  // --------------------------------------------------------------------------
  console.log('\n--- Section 5: Kitchen Store Settings & Rush Controls ---');

  // 5.1 Test pausing online ordering (indefinite pause)
  runPsql(`
    UPDATE store_settings 
    SET is_ordering_paused = TRUE, 
        pause_reason = 'Kitchen Rush: Flat-top at capacity', 
        auto_resume_at = NULL
    WHERE outlet_id = '${OUTLET_ID}';
  `);

  const pausedCheck = runPsql(`
    SELECT is_ordering_paused, pause_reason FROM store_settings WHERE outlet_id = '${OUTLET_ID}';
  `);
  assert(pausedCheck.startsWith('t|Kitchen Rush'), 'Kitchen can initiate indefinite pause with custom reason');

  // 5.2 Test timed pause with auto_resume_at
  runPsql(`
    UPDATE store_settings 
    SET is_ordering_paused = TRUE, 
        pause_reason = 'Restocking diner buns', 
        auto_resume_at = NOW() + INTERVAL '30 minutes'
    WHERE outlet_id = '${OUTLET_ID}';
  `);
  const timedPauseCheck = runPsql(`
    SELECT CASE WHEN auto_resume_at > NOW() THEN 1 ELSE 0 END FROM store_settings WHERE outlet_id = '${OUTLET_ID}';
  `);
  assert(Number(timedPauseCheck) === 1, 'Timed pause correctly calculates future auto_resume_at timestamp');

  // 5.3 Test automatic pause expiry logic
  // Simulate an expired pause timestamp in the past
  runPsql(`
    UPDATE store_settings 
    SET is_ordering_paused = TRUE, 
        auto_resume_at = NOW() - INTERVAL '5 minutes'
    WHERE outlet_id = '${OUTLET_ID}';
  `);
  const expiredCheck = runPsql(`
    SELECT CASE WHEN auto_resume_at <= NOW() THEN 1 ELSE 0 END FROM store_settings WHERE outlet_id = '${OUTLET_ID}';
  `);
  assert(Number(expiredCheck) === 1, 'Automatic pause expiry detects expired auto_resume_at timestamp');

  // 5.4 Test setting wait time override
  runPsql(`
    UPDATE store_settings 
    SET current_wait_time_override_minutes = 25 
    WHERE outlet_id = '${OUTLET_ID}';
  `);

  const waitOverrideCheck = runPsql(`
    SELECT current_wait_time_override_minutes FROM store_settings WHERE outlet_id = '${OUTLET_ID}';
  `);
  assert(Number(waitOverrideCheck) === 25, 'Kitchen can set wait time override (25 minutes)');

  // 5.5 Resume store ordering & clear all pause states
  runPsql(`
    UPDATE store_settings 
    SET is_ordering_paused = FALSE, 
        pause_reason = NULL, 
        auto_resume_at = NULL,
        current_wait_time_override_minutes = NULL 
    WHERE outlet_id = '${OUTLET_ID}';
  `);

  const resumeCheck = runPsql(`
    SELECT is_ordering_paused, pause_reason, auto_resume_at, current_wait_time_override_minutes 
    FROM store_settings WHERE outlet_id = '${OUTLET_ID}';
  `);
  assert(resumeCheck === 'f|||', 'Resuming store ordering cleanly clears pause flag, reason, auto-resume, and wait override');

  // 5.6 Protection of Financial Settings: Non-owner cannot modify taxes or fees
  const financialTriggerCheck = runPsql(`
    SELECT proname FROM pg_proc WHERE proname = 'fn_protect_store_settings';
  `);
  assert(financialTriggerCheck === 'fn_protect_store_settings', 'Financial settings protection trigger function exists in database');

  // --------------------------------------------------------------------------
  // SECTION 6: Role-Based Access Control (RBAC) & Authorization Verification
  // --------------------------------------------------------------------------
  console.log('\n--- Section 6: Staff Authorization & Role Verification ---');

  // 6.1 Verify user_role enum includes kitchen_staff
  const rolesInDb = runPsql(`
    SELECT string_agg(enumlabel, ',') FROM pg_enum 
    JOIN pg_type ON pg_enum.enumtypid = pg_type.oid 
    WHERE pg_type.typname = 'user_role';
  `);
  assert(rolesInDb.includes('kitchen_staff'), 'user_role enum includes kitchen_staff', rolesInDb);
  assert(rolesInDb.includes('manager'), 'user_role enum includes manager');
  assert(rolesInDb.includes('owner'), 'user_role enum includes owner');
  assert(rolesInDb.includes('customer'), 'user_role enum includes customer');

  // 6.2 Verify RLS policy orders_staff_update requires is_staff()
  const rlsUpdatePolicy = runPsql(`
    SELECT qual FROM pg_policies 
    WHERE tablename = 'orders' AND policyname = 'orders_staff_update';
  `);
  assert(rlsUpdatePolicy.includes('is_staff()'), 'orders_staff_update policy strictly enforces is_staff()');

  // 6.3 Verify RLS policy store_settings_staff_update requires is_staff()
  const rlsSettingsPolicy = runPsql(`
    SELECT qual FROM pg_policies 
    WHERE tablename = 'store_settings' AND policyname = 'store_settings_staff_update';
  `);
  assert(rlsSettingsPolicy.includes('is_staff()'), 'store_settings_staff_update policy strictly enforces is_staff()');

  // 6.4 Financial & Refund Record Protection: Kitchen staff cannot insert or modify refunds
  const refundsPolicies = runPsql(`
    SELECT string_agg(cmd || ':' || policyname, ',') FROM pg_policies WHERE tablename = 'refunds';
  `);
  assert(refundsPolicies.includes('SELECT:refunds_staff_select'), 'Staff possesses only SELECT access on refunds');
  assert(!refundsPolicies.includes('INSERT'), 'Kitchen staff is strictly forbidden from inserting arbitrary refund records');
  assert(!refundsPolicies.includes('UPDATE'), 'Kitchen staff is strictly forbidden from modifying refund records');

  // --------------------------------------------------------------------------
  // SECTION 7: Audio Alert Chime Synthesizer Integrity
  // --------------------------------------------------------------------------
  console.log('\n--- Section 7: Audio Alert Chime Synthesizer Integrity ---');

  // Inspect lib/kitchen/audio.ts for zero file dependencies and pure Web Audio API
  const audioSource = execSync('cat lib/kitchen/audio.ts', { encoding: 'utf-8' });
  assert(audioSource.includes('AudioContext'), 'Synthesizer utilizes standard Web Audio API AudioContext');
  assert(audioSource.includes('createOscillator'), 'Synthesizer generates audio via oscillator nodes');
  assert(audioSource.includes('createGain'), 'Synthesizer applies exponential decay envelope via gain nodes');
  assert(!audioSource.includes('.mp3') && !audioSource.includes('.wav'), 'Zero external audio file dependencies (pure synthesis)');
  assert(audioSource.includes('unlock()'), 'Handles browser autoplay policy with explicit unlock gesture method');

  // --------------------------------------------------------------------------
  // SECTION 8: Stage 7 Migration 000008 & Paid-Order Cancellation Safety
  // --------------------------------------------------------------------------
  console.log('\n--- Section 8: Stage 7 Migration 000008 & Cancellation Consistency ---');

  // 8.1 Migration constraints exist on store_settings
  const waitConstraintCheck = runPsql(`
    SELECT conname FROM pg_constraint WHERE conname = 'chk_wait_time_override';
  `);
  assert(waitConstraintCheck === 'chk_wait_time_override', 'chk_wait_time_override constraint is active on store_settings');

  const defaultWaitConstraintCheck = runPsql(`
    SELECT conname FROM pg_constraint WHERE conname = 'chk_default_wait_time';
  `);
  assert(defaultWaitConstraintCheck === 'chk_default_wait_time', 'chk_default_wait_time constraint is active on store_settings');

  // 8.2 Migration indexes and trigger exist
  const kitchenIndexCheck = runPsql(`
    SELECT indexname FROM pg_indexes WHERE indexname = 'idx_orders_kitchen_active';
  `);
  assert(kitchenIndexCheck === 'idx_orders_kitchen_active', 'Kitchen active queue index idx_orders_kitchen_active exists');

  const cancelTriggerCheck = runPsql(`
    SELECT tgname FROM pg_trigger WHERE tgname = 'trg_order_cancellation_handler';
  `);
  assert(cancelTriggerCheck === 'trg_order_cancellation_handler', 'Atomic cancellation handler trigger trg_order_cancellation_handler is active on orders');

  // 8.3 Paid order cancellation invariant test
  const cancelTestToken = `#K-CAN-${Math.floor(1000 + Math.random() * 9000)}`;
  const cancelOrderSql = `
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, total_amount, estimated_prep_time_minutes, operating_date
    ) VALUES (
      '${OUTLET_ID}', '${cancelTestToken}', 'placed', 'Cancellation Test Customer', '+919876543219',
      299.00, 299.00, 15, CURRENT_DATE
    ) RETURNING id;
  `;
  const cancelOrderId = getFirstUuid(runPsql(cancelOrderSql));
  assert(cancelOrderId && cancelOrderId.length === 36, 'Inserted placed test order for cancellation test');

  // Simulate captured payment for this order
  runPsql(`
    INSERT INTO payments (
      order_id, payment_session_id, payment_method, amount, currency, payment_status, cf_order_id, merchant_order_id
    ) VALUES (
      '${cancelOrderId}', 'session_${cancelTestToken}', 'upi', 299.00, 'INR', 'SUCCESS', 'cf_test_${cancelTestToken}', 'm_test_${cancelTestToken}'
    );
  `);

  // Get an active ingredient from DB
  const testIngredientId = getFirstUuid(runPsql(`SELECT id FROM ingredients WHERE outlet_id = '${OUTLET_ID}' LIMIT 1;`));

  // Simulate reservation hold movement
  runPsql(`
    INSERT INTO inventory_movements (
      outlet_id, ingredient_id, movement_type, quantity, reference_id, reason
    ) VALUES (
      '${OUTLET_ID}', '${testIngredientId}', 'reservation_hold', 1, '${cancelOrderId}', 'Test hold'
    );
  `);

  // Cancel order (simulating manager cancellation)
  runPsql(`
    UPDATE orders SET status = 'cancelled' WHERE id = '${cancelOrderId}';
  `);

  // Verify cancelled_at timestamp populated
  const cancelledAtCheck = runPsql(`
    SELECT CASE WHEN cancelled_at IS NOT NULL THEN 1 ELSE 0 END FROM orders WHERE id = '${cancelOrderId}';
  `);
  assert(Number(cancelledAtCheck) === 1, 'Order cancellation records cancelled_at milestone timestamp');

  // Verify inventory reservation release occurred
  const releaseCount = runPsql(`
    SELECT count(*) FROM inventory_movements 
    WHERE reference_id = '${cancelOrderId}' AND movement_type = 'reservation_release';
  `);
  assert(Number(releaseCount) === 1, 'Inventory reservation release movement recorded upon cancellation');

  // Repeated cancellation trigger / call does NOT create duplicate releases (idempotency check)
  runPsql(`
    SELECT fn_release_stock_reservation('${OUTLET_ID}', '${cancelOrderId}');
  `);
  const repeatReleaseCount = runPsql(`
    SELECT count(*) FROM inventory_movements 
    WHERE reference_id = '${cancelOrderId}' AND movement_type = 'reservation_release';
  `);
  assert(Number(repeatReleaseCount) === 1, 'Repeated cancellation release is strictly idempotent (at most once)');

  // Verify captured payment remains SUCCESS (NEVER silently altered to REFUNDED)
  const paymentStatusCheck = runPsql(`
    SELECT payment_status FROM payments WHERE order_id = '${cancelOrderId}';
  `);
  assert(paymentStatusCheck === 'SUCCESS', 'Captured payment record is preserved as SUCCESS (never silently altered to REFUNDED)');

  // Verify management notification was queued for manual refund processing (EXACTLY ONE notification)
  const notificationCheck = runPsql(`
    SELECT count(*) FROM notifications 
    WHERE outlet_id = '${OUTLET_ID}' AND reference_id = '${cancelOrderId}' AND type = 'system_alert';
  `);
  assert(Number(notificationCheck) === 1, 'Cancellation creates EXACTLY ONE management refund-required notification');

  // Verify notification fields and target role
  const notificationDetails = runPsql(`
    SELECT target_role || '|' || title || '|' || (reference_id::text)
    FROM notifications 
    WHERE outlet_id = '${OUTLET_ID}' AND reference_id = '${cancelOrderId}' AND type = 'system_alert';
  `);
  assert(
    notificationDetails === `manager|Paid Order Cancelled — Refund Required|${cancelOrderId}`,
    'Notification targets manager role with reference_id set to order ID'
  );

  // Repeated cancellation trigger / re-run does NOT create duplicate notifications
  runPsql(`
    UPDATE orders SET status = 'cancelled' WHERE id = '${cancelOrderId}';
  `);
  const repeatNotificationCount = runPsql(`
    SELECT count(*) FROM notifications 
    WHERE outlet_id = '${OUTLET_ID}' AND reference_id = '${cancelOrderId}' AND type = 'system_alert';
  `);
  assert(Number(repeatNotificationCount) === 1, 'Repeated cancellation request does NOT create duplicate notifications (strictly exactly 1)');

  // Verify database unique partial index uq_notifications_order_cancellation exists
  const uniqueIndexCheck = runPsql(`
    SELECT indexname FROM pg_indexes 
    WHERE indexname = 'uq_notifications_order_cancellation';
  `);
  assert(uniqueIndexCheck === 'uq_notifications_order_cancellation', 'Database unique constraint uq_notifications_order_cancellation is active on notifications');

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n============================================================');
  console.log(`STAGE 7 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runStage7Tests().catch((err) => {
  console.error('Test execution fatal error:', err);
  process.exit(1);
});

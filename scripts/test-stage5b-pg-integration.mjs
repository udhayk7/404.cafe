// ============================================================================
// 404.cafe — Stage 5B Real PostgreSQL 17 Database Integration Test Suite
// Verifies real transactional behaviour, row-level locks, atomicity,
// and rollback failure-injection against actual PostgreSQL 17 instance.
// ============================================================================

import assert from "node:assert";
import { execFileSync, spawn } from "node:child_process";

const PG_PORT = "5433";
const PG_USER = "postgres";
const PG_DATABASE = "postgres";

function runSql(sql) {
  const result = execFileSync(
    "psql",
    ["-p", PG_PORT, "-U", PG_USER, "-d", PG_DATABASE, "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql],
    { encoding: "utf8" }
  );
  return result.trim();
}

function queryJson(sql) {
  const raw = runSql(sql);
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse JSON from SQL output: "${raw}". Error: ${err.message}`);
  }
}

console.log("================================================================================");
console.log("404.CAFE — STAGE 5B REAL POSTGRESQL 17 INTEGRATION & ATOMICITY TEST SUITE");
console.log("================================================================================\n");

let passedCount = 0;

// Helper: Seed common test prerequisites
const OUTLET_ID = "00000000-0000-0000-0000-000000000001";
const INGREDIENT_ID = "00000000-0000-0000-0000-000000000099";

function setupBaseData() {
  runSql(`
    -- Clean up test records from prior runs
    DELETE FROM payment_attempts WHERE payment_id IN (SELECT id FROM payments WHERE merchant_order_id LIKE 'order_404_pg_%');
    DELETE FROM payments WHERE merchant_order_id LIKE 'order_404_pg_%';
    SET session_replication_role = 'replica';
    DELETE FROM inventory_movements WHERE reference_id::text LIKE '11111111-0000-0000-0000-%';
    SET session_replication_role = 'origin';
    DELETE FROM notifications WHERE reference_id::text LIKE '11111111-0000-0000-0000-%';
    DELETE FROM orders WHERE id::text LIKE '11111111-0000-0000-0000-%';

    -- Seed base ingredient and inventory
    INSERT INTO ingredients (id, outlet_id, name, unit, cost_per_unit, is_active)
    VALUES ('${INGREDIENT_ID}', '${OUTLET_ID}', 'OG Beef Patty', 'piece', 50.00, true)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO daily_inventory (outlet_id, ingredient_id, operating_date, opening_stock, reserved_stock, consumed_stock)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', CURRENT_DATE, 100, 0, 0)
    ON CONFLICT (outlet_id, ingredient_id, operating_date) DO UPDATE
    SET opening_stock = 100, reserved_stock = 0, consumed_stock = 0;
  `);
}

setupBaseData();

// ----------------------------------------------------------------------------
// CASE 1: Normal payment success
// ----------------------------------------------------------------------------
console.log("CASE 1: Normal payment success against real PostgreSQL 17");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000001";
  const paymentId = "22222222-0000-0000-0000-000000000001";
  const merchantOrderId = "order_404_pg_case1";

  // Setup order, payment, and reservation hold
  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-01', 'Test Customer', '9876543210', 'pending_payment', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_1', 'PENDING', 199.00, 'INR');

    UPDATE daily_inventory SET reserved_stock = reserved_stock + 1 WHERE outlet_id = '${OUTLET_ID}' AND ingredient_id = '${INGREDIENT_ID}' AND operating_date = CURRENT_DATE;

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_hold', 1, '${orderId}', 'Hold for order');
  `);

  // Execute procedure
  const res = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case1_101',
      'PAYMENT_SUCCESS_WEBHOOK',
      'SUCCESS'::payment_gateway_status,
      199.00,
      'INR',
      'UPI',
      'Transaction successful',
      NOW(),
      '{"source": "test"}'::jsonb
    )::text;
  `);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.status, "confirmed");

  // Verify DB state
  const orderStatus = runSql(`SELECT status FROM orders WHERE id = '${orderId}';`);
  assert.strictEqual(orderStatus, "placed");

  const paymentStatus = runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`);
  assert.strictEqual(paymentStatus, "SUCCESS");

  const attemptProcessed = runSql(`SELECT is_processed FROM payment_attempts WHERE cf_payment_id = 'cf_pay_case1_101';`);
  assert.strictEqual(attemptProcessed, "t");

  const consumptionCount = Number(runSql(`SELECT count(*) FROM inventory_movements WHERE reference_id = '${orderId}' AND movement_type = 'consumption';`));
  assert.strictEqual(consumptionCount, 1);

  console.log("  ✔ Case 1: Payment verified, order placed, stock committed, attempt is_processed=true.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 2: Duplicate success webhook
// ----------------------------------------------------------------------------
console.log("\nCASE 2: Duplicate success webhook");
(() => {
  const merchantOrderId = "order_404_pg_case1";

  const res = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case1_101',
      'PAYMENT_SUCCESS_WEBHOOK',
      'SUCCESS'::payment_gateway_status,
      199.00
    )::text;
  `);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.status, "already_confirmed");

  const consumptionCount = Number(runSql(`SELECT count(*) FROM inventory_movements WHERE reference_id = '11111111-0000-0000-0000-000000000001' AND movement_type = 'consumption';`));
  assert.strictEqual(consumptionCount, 1, "Duplicate webhook must NOT create duplicate stock movements");

  console.log("  ✔ Case 2: Duplicate webhook safely acknowledged (already_confirmed) with zero side effects.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 3: Existing unprocessed payment attempt (is_processed = false)
// ----------------------------------------------------------------------------
console.log("\nCASE 3: Existing unprocessed payment attempt (resuming interrupted processing)");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000003";
  const paymentId = "22222222-0000-0000-0000-000000000003";
  const merchantOrderId = "order_404_pg_case3";
  const cfPaymentId = "cf_pay_case3_303";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-03', 'Unprocessed Customer', '9876543210', 'pending_payment', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_3', 'PENDING', 199.00, 'INR');

    UPDATE daily_inventory SET reserved_stock = reserved_stock + 1 WHERE outlet_id = '${OUTLET_ID}' AND ingredient_id = '${INGREDIENT_ID}' AND operating_date = CURRENT_DATE;

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_hold', 1, '${orderId}', 'Hold for order');

    -- Pre-insert attempt with is_processed = false (simulating crash before completion)
    INSERT INTO payment_attempts (payment_id, cf_payment_id, payment_status, amount, is_processed)
    VALUES ('${paymentId}', '${cfPaymentId}', 'SUCCESS', 199.00, false);
  `);

  // Retry arrives
  const res = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      '${cfPaymentId}',
      'PAYMENT_SUCCESS_WEBHOOK',
      'SUCCESS'::payment_gateway_status,
      199.00
    )::text;
  `);

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.status, "confirmed");

  const orderStatus = runSql(`SELECT status FROM orders WHERE id = '${orderId}';`);
  assert.strictEqual(orderStatus, "placed");

  const attemptProcessed = runSql(`SELECT is_processed FROM payment_attempts WHERE cf_payment_id = '${cfPaymentId}';`);
  assert.strictEqual(attemptProcessed, "t");

  const consumptionCount = Number(runSql(`SELECT count(*) FROM inventory_movements WHERE reference_id = '${orderId}' AND movement_type = 'consumption';`));
  assert.strictEqual(consumptionCount, 1);

  console.log("  ✔ Case 3: Unprocessed attempt (is_processed=false) successfully resumed and healed.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 4: Failed attempt followed by successful retry
// ----------------------------------------------------------------------------
console.log("\nCASE 4: Failed attempt followed by successful retry");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000004";
  const paymentId = "22222222-0000-0000-0000-000000000004";
  const merchantOrderId = "order_404_pg_case4";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-04', 'Retry Customer', '9876543210', 'pending_payment', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_4', 'PENDING', 199.00, 'INR');

    UPDATE daily_inventory SET reserved_stock = reserved_stock + 1 WHERE outlet_id = '${OUTLET_ID}' AND ingredient_id = '${INGREDIENT_ID}' AND operating_date = CURRENT_DATE;

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_hold', 1, '${orderId}', 'Hold for order');
  `);

  // 1. Failed attempt
  const resFail = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case4_fail',
      'PAYMENT_FAILED_WEBHOOK',
      'FAILED'::payment_gateway_status,
      199.00
    )::text;
  `);
  assert.strictEqual(resFail.status, "attempt_recorded");
  assert.strictEqual(resFail.can_retry, true);

  // Verify order is still pending_payment and stock is still held
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "pending_payment");
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "PENDING");

  // 2. Successful retry
  const resSuccess = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case4_success',
      'PAYMENT_SUCCESS_WEBHOOK',
      'SUCCESS'::payment_gateway_status,
      199.00
    )::text;
  `);
  assert.strictEqual(resSuccess.status, "confirmed");

  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "placed");
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "SUCCESS");

  const totalAttempts = Number(runSql(`SELECT count(*) FROM payment_attempts WHERE payment_id = '${paymentId}';`));
  assert.strictEqual(totalAttempts, 2, "Both attempts must exist in relational ledger");

  console.log("  ✔ Case 4: Failed attempt kept order pending; subsequent retry confirmed order and committed stock.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 5: Successful payment followed by an older failed event
// ----------------------------------------------------------------------------
console.log("\nCASE 5: Successful payment followed by an older failed event");
(() => {
  const paymentId = "22222222-0000-0000-0000-000000000004";
  const merchantOrderId = "order_404_pg_case4";

  const resDelayedFail = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case4_delayed_fail',
      'PAYMENT_FAILED_WEBHOOK',
      'FAILED'::payment_gateway_status,
      199.00
    )::text;
  `);

  assert.strictEqual(resDelayedFail.status, "already_confirmed");

  // Verify monotonic state: payment status is still SUCCESS, order status is still placed
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "SUCCESS");
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '11111111-0000-0000-0000-000000000004';`), "placed");

  console.log("  ✔ Case 5: Verified SUCCESS payment cannot be overwritten by delayed out-of-order failed events.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 6: Late success after inventory reservation release
// ----------------------------------------------------------------------------
console.log("\nCASE 6: Late success after inventory reservation release");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000006";
  const paymentId = "22222222-0000-0000-0000-000000000006";
  const merchantOrderId = "order_404_pg_case6";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-06', 'Late Customer', '9876543210', 'cancelled', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_6', 'PENDING', 199.00, 'INR');

    -- Reservation release movement
    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_release', 1, '${orderId}', 'Order cancelled');
  `);

  const resLate = queryJson(`
    SELECT fn_process_payment_webhook_atomic(
      '${merchantOrderId}',
      'cf_pay_case6_late',
      'PAYMENT_SUCCESS_WEBHOOK',
      'SUCCESS'::payment_gateway_status,
      199.00
    )::text;
  `);

  assert.strictEqual(resLate.status, "payment_received_review_required");

  // Verify order transitioned to review required
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "payment_received_review_required");
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "SUCCESS");

  // Zero consumption movements!
  const consumptionCount = Number(runSql(`SELECT count(*) FROM inventory_movements WHERE reference_id = '${orderId}' AND movement_type = 'consumption';`));
  assert.strictEqual(consumptionCount, 0, "Late payment after release must NEVER commit consumption");

  // Notification and audit log created
  const notifCount = Number(runSql(`SELECT count(*) FROM notifications WHERE reference_id = '${orderId}' AND type = 'system_alert';`));
  assert.strictEqual(notifCount, 1);

  const auditCount = Number(runSql(`SELECT count(*) FROM audit_logs WHERE entity_id = '${orderId}' AND action = 'reconcile';`));
  assert.strictEqual(auditCount, 1);

  console.log("  ✔ Case 6: Late success safely transitioned to review_required, owner alerted, zero false consumption.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 7: Concurrent duplicate webhook calls
// ----------------------------------------------------------------------------
console.log("\nCASE 7: Concurrent duplicate webhook calls (row-level locking serialization)");
await (async () => {
  const orderId = "11111111-0000-0000-0000-000000000007";
  const paymentId = "22222222-0000-0000-0000-000000000007";
  const merchantOrderId = "order_404_pg_case7";
  const cfPaymentId = "cf_pay_case7_conc";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-07', 'Concurrent Customer', '9876543210', 'pending_payment', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_7', 'PENDING', 199.00, 'INR');

    UPDATE daily_inventory SET reserved_stock = reserved_stock + 1 WHERE outlet_id = '${OUTLET_ID}' AND ingredient_id = '${INGREDIENT_ID}' AND operating_date = CURRENT_DATE;

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_hold', 1, '${orderId}', 'Hold for order');
  `);

  const invokeProcedure = () => {
    return new Promise((resolve, reject) => {
      const child = spawn("psql", [
        "-p", PG_PORT, "-U", PG_USER, "-d", PG_DATABASE, "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c",
        `SELECT fn_process_payment_webhook_atomic('${merchantOrderId}', '${cfPaymentId}', 'PAYMENT_SUCCESS_WEBHOOK', 'SUCCESS'::payment_gateway_status, 199.00)::text;`
      ]);
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("close", (code) => {
        if (code === 0) resolve(JSON.parse(stdout.trim()));
        else reject(new Error(stderr));
      });
    });
  };

  // Launch two concurrent invocations simultaneously
  const [res1, res2] = await Promise.all([invokeProcedure(), invokeProcedure()]);

  const statuses = [res1.status, res2.status];
  assert.strictEqual(statuses.includes("confirmed"), true);
  assert.strictEqual(statuses.includes("already_confirmed"), true);

  const consumptionCount = Number(runSql(`SELECT count(*) FROM inventory_movements WHERE reference_id = '${orderId}' AND movement_type = 'consumption';`));
  assert.strictEqual(consumptionCount, 1, "Exactly 1 consumption movement under concurrent delivery");

  console.log("  ✔ Case 7: Concurrent webhooks serialized cleanly via row locks; exactly 1 committed, 1 already_confirmed.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 8: Failure during stock commitment (Transaction Rollback Verification)
// ----------------------------------------------------------------------------
console.log("\nCASE 8: Injected failure during stock commitment (Transaction Rollback Verification)");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000008";
  const paymentId = "22222222-0000-0000-0000-000000000008";
  const merchantOrderId = "order_404_pg_case8";
  const cfPaymentId = "cf_pay_case8_err";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-08', 'Fail Stock Customer', '9876543210', 'pending_payment', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_8', 'PENDING', 199.00, 'INR');

    -- Create reservation with a non-existent ingredient to force fn_commit_stock_consumption to fail on foreign key
    -- or add a trigger that raises exception on inventory_movements
    CREATE OR REPLACE FUNCTION trg_fail_stock_commit() RETURNS TRIGGER AS $$
    BEGIN
      IF NEW.movement_type = 'consumption' AND NEW.reference_id = '${orderId}' THEN
        RAISE EXCEPTION 'INJECTED_STOCK_COMMITMENT_FAILURE';
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_test_stock_fail
    BEFORE INSERT ON inventory_movements
    FOR EACH ROW EXECUTE FUNCTION trg_fail_stock_commit();

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_hold', 1, '${orderId}', 'Hold for order');
  `);

  // Attempt atomic webhook execution - MUST FAIL
  let failedAsExpected = false;
  try {
    runSql(`
      SELECT fn_process_payment_webhook_atomic(
        '${merchantOrderId}',
        '${cfPaymentId}',
        'PAYMENT_SUCCESS_WEBHOOK',
        'SUCCESS'::payment_gateway_status,
        199.00
      );
    `);
  } catch (err) {
    failedAsExpected = true;
    assert.match(err.message, /INJECTED_STOCK_COMMITMENT_FAILURE/);
  } finally {
    // Cleanup trigger
    runSql(`
      DROP TRIGGER IF EXISTS trg_test_stock_fail ON inventory_movements;
      DROP FUNCTION IF EXISTS trg_fail_stock_commit();
    `);
  }

  assert.strictEqual(failedAsExpected, true, "Procedure must throw when stock commit fails");

  // VERIFY TOTAL ROLLBACK:
  // 1. Order status must NOT be 'placed' (remains 'pending_payment')
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "pending_payment");
  // 2. Payment status must NOT be 'SUCCESS' (remains 'PENDING')
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "PENDING");
  // 3. Attempt must NOT be saved!
  const attemptCount = Number(runSql(`SELECT count(*) FROM payment_attempts WHERE cf_payment_id = '${cfPaymentId}';`));
  assert.strictEqual(attemptCount, 0, "Payment attempt must be completely rolled back upon exception");

  console.log("  ✔ Case 8: Injected failure in stock commitment triggered complete PostgreSQL rollback.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 9: Failure during notification creation (Transaction Rollback Verification)
// ----------------------------------------------------------------------------
console.log("\nCASE 9: Injected failure during notification creation (Transaction Rollback Verification)");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000009";
  const paymentId = "22222222-0000-0000-0000-000000000009";
  const merchantOrderId = "order_404_pg_case9";
  const cfPaymentId = "cf_pay_case9_notif_err";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-09', 'Fail Notif Customer', '9876543210', 'cancelled', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_9', 'PENDING', 199.00, 'INR');

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_release', 1, '${orderId}', 'Order cancelled');

    CREATE OR REPLACE FUNCTION trg_fail_notif_insert() RETURNS TRIGGER AS $$
    BEGIN
      IF NEW.reference_id = '${orderId}' THEN
        RAISE EXCEPTION 'INJECTED_NOTIFICATION_FAILURE';
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_test_notif_fail
    BEFORE INSERT ON notifications
    FOR EACH ROW EXECUTE FUNCTION trg_fail_notif_insert();
  `);

  let failedAsExpected = false;
  try {
    runSql(`
      SELECT fn_process_payment_webhook_atomic(
        '${merchantOrderId}',
        '${cfPaymentId}',
        'PAYMENT_SUCCESS_WEBHOOK',
        'SUCCESS'::payment_gateway_status,
        199.00
      );
    `);
  } catch (err) {
    failedAsExpected = true;
    assert.match(err.message, /INJECTED_NOTIFICATION_FAILURE/);
  } finally {
    runSql(`
      DROP TRIGGER IF EXISTS trg_test_notif_fail ON notifications;
      DROP FUNCTION IF EXISTS trg_fail_notif_insert();
    `);
  }

  assert.strictEqual(failedAsExpected, true);

  // VERIFY TOTAL ROLLBACK:
  // Order remains 'cancelled' (not 'payment_received_review_required')
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "cancelled");
  // Payment remains 'PENDING'
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "PENDING");
  // Attempt rolled back
  assert.strictEqual(Number(runSql(`SELECT count(*) FROM payment_attempts WHERE cf_payment_id = '${cfPaymentId}';`)), 0);

  console.log("  ✔ Case 9: Injected failure in notification creation triggered complete PostgreSQL rollback.");
  passedCount++;
})();

// ----------------------------------------------------------------------------
// CASE 10: Failure during audit-log creation (Transaction Rollback Verification)
// ----------------------------------------------------------------------------
console.log("\nCASE 10: Injected failure during audit-log creation (Transaction Rollback Verification)");
(() => {
  const orderId = "11111111-0000-0000-0000-000000000010";
  const paymentId = "22222222-0000-0000-0000-000000000010";
  const merchantOrderId = "order_404_pg_case10";
  const cfPaymentId = "cf_pay_case10_audit_err";

  runSql(`
    INSERT INTO orders (id, outlet_id, order_token, customer_name, customer_phone, status, subtotal, total_amount)
    VALUES ('${orderId}', '${OUTLET_ID}', '#A-10', 'Fail Audit Customer', '9876543210', 'cancelled', 199.00, 199.00);

    INSERT INTO payments (id, order_id, merchant_order_id, payment_session_id, payment_status, amount, currency)
    VALUES ('${paymentId}', '${orderId}', '${merchantOrderId}', 'sess_10', 'PENDING', 199.00, 'INR');

    INSERT INTO inventory_movements (outlet_id, ingredient_id, movement_type, quantity, reference_id, reason)
    VALUES ('${OUTLET_ID}', '${INGREDIENT_ID}', 'reservation_release', 1, '${orderId}', 'Order cancelled');

    CREATE OR REPLACE FUNCTION trg_fail_audit_insert() RETURNS TRIGGER AS $$
    BEGIN
      IF NEW.entity_id = '${orderId}' THEN
        RAISE EXCEPTION 'INJECTED_AUDIT_LOG_FAILURE';
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_test_audit_fail
    BEFORE INSERT ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION trg_fail_audit_insert();
  `);

  let failedAsExpected = false;
  try {
    runSql(`
      SELECT fn_process_payment_webhook_atomic(
        '${merchantOrderId}',
        '${cfPaymentId}',
        'PAYMENT_SUCCESS_WEBHOOK',
        'SUCCESS'::payment_gateway_status,
        199.00
      );
    `);
  } catch (err) {
    failedAsExpected = true;
    assert.match(err.message, /INJECTED_AUDIT_LOG_FAILURE/);
  } finally {
    runSql(`
      DROP TRIGGER IF EXISTS trg_test_audit_fail ON audit_logs;
      DROP FUNCTION IF EXISTS trg_fail_audit_insert();
    `);
  }

  assert.strictEqual(failedAsExpected, true);

  // VERIFY TOTAL ROLLBACK:
  assert.strictEqual(runSql(`SELECT status FROM orders WHERE id = '${orderId}';`), "cancelled");
  assert.strictEqual(runSql(`SELECT payment_status FROM payments WHERE id = '${paymentId}';`), "PENDING");
  assert.strictEqual(Number(runSql(`SELECT count(*) FROM payment_attempts WHERE cf_payment_id = '${cfPaymentId}';`)), 0);
  assert.strictEqual(Number(runSql(`SELECT count(*) FROM notifications WHERE reference_id = '${orderId}';`)), 0);

  console.log("  ✔ Case 10: Injected failure in audit-log creation triggered complete PostgreSQL rollback.");
  passedCount++;
})();

console.log("\n================================================================================");
console.log(`ALL ${passedCount} REAL POSTGRESQL 17 INTEGRATION TEST CASES PASSED SUCCESSFULLY!`);
console.log("================================================================================\n");

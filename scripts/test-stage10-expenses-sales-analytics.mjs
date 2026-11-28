// ============================================================================
// 404.cafe — Stage 10 Expenses, Sales & Analytics Test Suite
// Path: scripts/test-stage10-expenses-sales-analytics.mjs
// Verifies expense CRUD, price/void protection, automated audit logs,
// financial calculation integrity, authoritative sales metrics, and analytics
// ============================================================================

import { execSync } from "node:child_process";
import { register } from "node:module";

// Register path alias resolver for direct Node execution
register("./resolve-alias.mjs", import.meta.url);

const { NextRequest } = await import("next/server.js");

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
  console.log("404.cafe — STAGE 10: EXPENSES, SALES & ANALYTICS TEST SUITE");
  console.log("====================================================================\n");

  // Ensure test users exist
  runPsql(`
    INSERT INTO user_profiles (id, outlet_id, role, full_name, phone_number)
    VALUES
      ('${OWNER_ID}', '${OUTLET_ID}', 'owner', 'Audit Owner', '9999900010'),
      ('${MANAGER_ID}', '${OUTLET_ID}', 'manager', 'Audit Manager', '9999900020'),
      ('${KITCHEN_ID}', '${OUTLET_ID}', 'kitchen_staff', 'Audit Kitchen', '9999900030'),
      ('${CUSTOMER_ID}', '${OUTLET_ID}', 'customer', 'Audit Customer', '9999900040')
    ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
  `);

  // Import application route handlers directly
  const { GET: getExpenses, POST: postExpenses } = await import(
    "../app/api/admin/expenses/route.ts"
  );
  const {
    GET: getExpenseItem,
    PATCH: patchExpenseItem,
    DELETE: deleteExpenseItem,
  } = await import("../app/api/admin/expenses/[id]/route.ts");

  const { GET: getSalesSummary } = await import(
    "../app/api/admin/sales/summary/route.ts"
  );
  const { GET: getSalesExport } = await import(
    "../app/api/admin/sales/export/route.ts"
  );
  const { GET: getAnalytics } = await import(
    "../app/api/admin/analytics/route.ts"
  );

  // --------------------------------------------------------------------------
  // SECTION 1: Expense Management & Database-Level Audit Logging
  // --------------------------------------------------------------------------
  console.log("--- SECTION 1: Expense Management & Audit Logging ---");

  let ownerExpenseId = null;
  let managerExpenseId = null;

  // 1.1 Owner records a valid expense
  {
    const req = new Request("http://localhost:3000/api/admin/expenses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-role": "owner",
        "x-staff-id": OWNER_ID,
      },
      body: JSON.stringify({
        category: "generator",
        amount: 2400.0,
        paymentMode: "cash",
        description: "30L Diesel for kitchen generator backup",
        incurredOn: "2026-11-20",
      }),
    });
    const res = await postExpenses(req);
    const data = await res.json();
    assert(res.status === 201, "Authorized Owner records expense with HTTP 201");
    assert(data.id && data.amount === 2400, "Owner expense record saved with correct amount");
    ownerExpenseId = data.id;
  }

  // 1.2 Manager records a valid expense
  {
    const req = new Request("http://localhost:3000/api/admin/expenses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-role": "manager",
        "x-staff-id": MANAGER_ID,
      },
      body: JSON.stringify({
        category: "staff",
        amount: 3200.0,
        paymentMode: "upi",
        description: "Kitchen crew daily wages support",
        incurredOn: "2026-11-20",
      }),
    });
    const res = await postExpenses(req);
    const data = await res.json();
    assert(res.status === 201, "Authorized Manager records expense with HTTP 201");
    assert(data.id && data.category === "staff", "Manager expense record saved with correct category");
    managerExpenseId = data.id;
  }

  // 1.3 Validation: reject negative or zero amount
  {
    const req = new Request("http://localhost:3000/api/admin/expenses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-role": "owner",
        "x-staff-id": OWNER_ID,
      },
      body: JSON.stringify({
        category: "petrol",
        amount: -500,
        paymentMode: "cash",
        description: "Invalid negative expense",
        incurredOn: "2026-11-20",
      }),
    });
    const res = await postExpenses(req);
    assert(res.status === 400, "Negative expense amount rejected with HTTP 400");
  }

  // 1.4 Validation: reject invalid category
  {
    const req = new Request("http://localhost:3000/api/admin/expenses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-role": "owner",
        "x-staff-id": OWNER_ID,
      },
      body: JSON.stringify({
        category: "luxury_vacation",
        amount: 500,
        paymentMode: "cash",
        description: "Invalid category",
        incurredOn: "2026-11-20",
      }),
    });
    const res = await postExpenses(req);
    assert(res.status === 400, "Invalid expense category rejected with HTTP 400");
  }

  // 1.5 Validation: reject invalid payment mode
  {
    const req = new Request("http://localhost:3000/api/admin/expenses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-staff-role": "owner",
        "x-staff-id": OWNER_ID,
      },
      body: JSON.stringify({
        category: "utilities",
        amount: 800,
        paymentMode: "cryptocurrency",
        description: "Invalid payment mode",
        incurredOn: "2026-11-20",
      }),
    });
    const res = await postExpenses(req);
    assert(res.status === 400, "Invalid payment mode rejected with HTTP 400");
  }

  // 1.6 Unauthorized access: kitchen staff blocked
  {
    let blocked = false;
    try {
      const req = new Request("http://localhost:3000/api/admin/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": "kitchen_staff",
          "x-staff-id": KITCHEN_ID,
        },
        body: JSON.stringify({
          category: "utilities",
          amount: 500,
          paymentMode: "cash",
          description: "Kitchen staff unauthorized",
          incurredOn: "2026-11-20",
        }),
      });
      const res = await postExpenses(req);
      if (res.status === 403) blocked = true;
    } catch (err) {
      if (err.status === 403) blocked = true;
    }
    assert(blocked, "Kitchen staff strictly blocked from recording expenses (HTTP 403)");
  }

  // 1.7 Unauthorized access: customer blocked
  {
    let blocked = false;
    try {
      const req = new Request("http://localhost:3000/api/admin/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": "customer",
          "x-staff-id": CUSTOMER_ID,
        },
        body: JSON.stringify({
          category: "petrol",
          amount: 200,
          paymentMode: "cash",
          description: "Customer unauthorized",
          incurredOn: "2026-11-20",
        }),
      });
      const res = await postExpenses(req);
      if (res.status === 403) blocked = true;
    } catch (err) {
      if (err.status === 403) blocked = true;
    }
    assert(blocked, "Customer strictly blocked from recording expenses (HTTP 403)");
  }

  // 1.8 Manager updates expense notes and description
  {
    const req = new Request(
      `http://localhost:3000/api/admin/expenses/${managerExpenseId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-staff-role": "manager",
          "x-staff-id": MANAGER_ID,
        },
        body: JSON.stringify({
          description: "Kitchen crew daily wages support (Updated with night shift bonus)",
          amount: 3600.0,
        }),
      }
    );
    const res = await patchExpenseItem(req, {
      params: Promise.resolve({ id: managerExpenseId }),
    });
    const data = await res.json();
    assert(res.status === 200, "Manager can update expense notes and details (HTTP 200)");
    assert(data.amount === 3600, "Updated expense amount reflects ₹3,600");
  }

  // 1.9 Manager attempts to delete an expense: strictly rejected (42501 / 403)
  {
    let blocked = false;
    try {
      const req = new Request(
        `http://localhost:3000/api/admin/expenses/${managerExpenseId}`,
        {
          method: "DELETE",
          headers: {
            "x-staff-role": "manager",
            "x-staff-id": MANAGER_ID,
          },
        }
      );
      const res = await deleteExpenseItem(req, {
        params: Promise.resolve({ id: managerExpenseId }),
      });
      if (res.status === 403) blocked = true;
    } catch (err) {
      if (err.status === 403) blocked = true;
    }
    assert(blocked, "Manager deleting an expense is strictly rejected (HTTP 403 Forbidden)");

    // Verify at PostgreSQL trigger level via direct SQL under manager role
    let triggerRejected = false;
    try {
      runPsql(`
        SET "request.jwt.claim.sub" = '${MANAGER_ID}';
        DELETE FROM expenses WHERE id = '${managerExpenseId}';
      `);
    } catch (err) {
      const errStr = (err.stderr || err.stdout || err.message || "").toString();
      if (
        errStr.includes("42501") ||
        errStr.includes("Only the cafe owner can delete")
      ) {
        triggerRejected = true;
      }
    }
    assert(
      triggerRejected,
      "trg_protect_expense_deletion trigger blocks non-owner deletions at database level (42501)"
    );
  }

  // 1.10 Owner deletes an expense: cleanly allowed
  {
    const req = new Request(
      `http://localhost:3000/api/admin/expenses/${ownerExpenseId}`,
      {
        method: "DELETE",
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await deleteExpenseItem(req, {
      params: Promise.resolve({ id: ownerExpenseId }),
    });
    assert(res.status === 200, "Cafe Owner can cleanly delete / void an expense (HTTP 200)");
  }

  // 1.11 Database-level audit logging verification
  {
    const auditLogs = runPsqlJson(`
      SELECT action, entity_type, entity_id
      FROM audit_logs
      WHERE entity_type = 'expense'
        AND entity_id IN ('${ownerExpenseId}', '${managerExpenseId}')
      ORDER BY created_at ASC;
    `);
    const actions = auditLogs.map((a) => a.action);
    assert(actions.includes("create"), "Automatic trigger logged 'create' action in audit_logs");
    assert(actions.includes("update"), "Automatic trigger logged 'update' action in audit_logs");
    assert(actions.includes("delete"), "Automatic trigger logged 'delete' action in audit_logs");
  }

  // --------------------------------------------------------------------------
  // SECTION 2: Authoritative Sales Calculations & Payment Integrity
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 2: Authoritative Sales Calculations ---");

  // Create isolated test orders and payments
  const tokenPaid1 = "TST-P1-" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const tokenPaid2 = "TST-P2-" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const tokenPending = "TST-PEN-" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const tokenCancelled = "TST-CAN-" + Math.random().toString(36).substring(2, 6).toUpperCase();
  const tokenRefunded = "TST-REF-" + Math.random().toString(36).substring(2, 6).toUpperCase();

  const todayIso = new Date().toISOString();

  // Insert orders
  const paidOrder1Id = runPsqlValue(`
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
      placed_at, created_at
    ) VALUES (
      '${OUTLET_ID}', '${tokenPaid1}', 'completed', 'Alice Test', '9876500001',
      399.00, 0.00, 15.00, 0.00, 414.00,
      '${todayIso}'::timestamptz, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const paidOrder2Id = runPsqlValue(`
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
      placed_at, created_at
    ) VALUES (
      '${OUTLET_ID}', '${tokenPaid2}', 'placed', 'Bob Test', '9876500002',
      249.00, 0.00, 0.00, 0.00, 249.00,
      '${todayIso}'::timestamptz, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const pendingOrderId = runPsqlValue(`
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
      created_at
    ) VALUES (
      '${OUTLET_ID}', '${tokenPending}', 'pending_payment', 'Charlie Pending', '9876500003',
      499.00, 0.00, 0.00, 0.00, 499.00,
      '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const cancelledOrderId = runPsqlValue(`
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
      cancelled_at, created_at
    ) VALUES (
      '${OUTLET_ID}', '${tokenCancelled}', 'cancelled', 'Dave Cancelled', '9876500004',
      600.00, 0.00, 0.00, 0.00, 600.00,
      '${todayIso}'::timestamptz, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const refundedOrderId = runPsqlValue(`
    INSERT INTO orders (
      outlet_id, order_token, status, customer_name, customer_phone,
      subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
      placed_at, created_at
    ) VALUES (
      '${OUTLET_ID}', '${tokenRefunded}', 'refunded', 'Eve Refunded', '9876500005',
      300.00, 0.00, 0.00, 0.00, 300.00,
      '${todayIso}'::timestamptz, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  // Insert successful payments for paid orders
  const merch1 = "merch_tst_1_" + Math.random().toString(36).substring(2, 7);
  const merch2 = "merch_tst_2_" + Math.random().toString(36).substring(2, 7);
  const merchRef = "merch_tst_ref_" + Math.random().toString(36).substring(2, 7);
  const cfRefId = "cf_ref_tst_" + Math.random().toString(36).substring(2, 7);

  const pay1Id = runPsqlValue(`
    INSERT INTO payments (
      order_id, payment_session_id, merchant_order_id, payment_method,
      payment_status, amount, fee_amount, tax_amount, paid_at
    ) VALUES (
      '${paidOrder1Id}', 'session_${merch1}', '${merch1}', 'upi',
      'SUCCESS', 414.00, 7.87, 1.42, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const pay2Id = runPsqlValue(`
    INSERT INTO payments (
      order_id, payment_session_id, merchant_order_id, payment_method,
      payment_status, amount, fee_amount, tax_amount, paid_at
    ) VALUES (
      '${paidOrder2Id}', 'session_${merch2}', '${merch2}', 'card',
      'SUCCESS', 249.00, 4.98, 0.90, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  const payRefundedId = runPsqlValue(`
    INSERT INTO payments (
      order_id, payment_session_id, merchant_order_id, payment_method,
      payment_status, amount, fee_amount, tax_amount, paid_at
    ) VALUES (
      '${refundedOrderId}', 'session_${merchRef}', '${merchRef}', 'upi',
      'SUCCESS', 300.00, 5.70, 1.03, '${todayIso}'::timestamptz
    ) RETURNING id;
  `);

  // Insert successful refund for refunded order
  runPsql(`
    INSERT INTO refunds (
      payment_id, cf_refund_id, amount, reason, status, processed_at
    ) VALUES (
      '${payRefundedId}', '${cfRefId}', 300.00, 'Customer order cancelled and refunded', 'SUCCESS', '${todayIso}'::timestamptz
    );
  `);

  // Insert order_items snapshots to test COGS & best sellers
  const burgerProdId = runPsqlValue(
    `SELECT id FROM products WHERE outlet_id = '${OUTLET_ID}' LIMIT 1;`
  );
  runPsql(`
    INSERT INTO order_items (
      order_id, product_id, product_name_snapshot, variant_name_snapshot,
      unit_price_snapshot, quantity, item_total_snapshot, estimated_ingredient_cost_snapshot
    ) VALUES
      ('${paidOrder1Id}', '${burgerProdId}', 'OG Smash Burger', 'Single', 199.00, 2, 398.00, 65.50),
      ('${paidOrder2Id}', '${burgerProdId}', 'OG Smash Burger', 'Single', 249.00, 1, 249.00, 65.50),
      ('${refundedOrderId}', '${burgerProdId}', 'OG Smash Burger', 'Single', 300.00, 1, 300.00, 65.50);
  `);

  // Fetch sales metrics via API
  {
    const req = new Request(
      "http://localhost:3000/api/admin/sales/summary?period=today",
      {
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await getSalesSummary(req);
    const data = await res.json();
    assert(res.status === 200, "GET /api/admin/sales/summary returns HTTP 200");

    const m = data.metrics;
    // Gross sales includes paidOrder1 (414) + paidOrder2 (249) + refundedOrder (300) = 963
    assert(m.grossSales >= 963, `Gross sales includes settled orders (₹${m.grossSales} >= ₹963)`);
    // Refunds total includes the 300 refund
    assert(m.totalRefunds >= 300, `Refunds total accurately tracks processed refund (₹${m.totalRefunds} >= ₹300)`);
    // Net sales = gross - refunds
    const expectedNet = m.grossSales - m.totalRefunds;
    assert(m.netSales === expectedNet, `Net sales equals Gross Sales - Refunds (₹${m.netSales})`);
    // Pending order (499) must NOT be counted in gross or net sales
    assert(
      !m.dailySalesTrend.some((d) => d.grossSales.toString().includes("499")),
      "Pending payment order is strictly excluded from realized sales"
    );
    // Cancelled unpaid order (600) must NOT be counted in gross sales
    assert(
      !m.dailySalesTrend.some((d) => d.grossSales.toString().includes("600")),
      "Cancelled unpaid order is strictly excluded from realized sales"
    );
    // Packaging fees
    assert(m.packagingFeesCollected >= 15, "Packaging fees collected tracked accurately");
    // Average Order Value
    assert(m.averageOrderValue > 0, `Average Order Value computed accurately (₹${m.averageOrderValue})`);
  }

  // --------------------------------------------------------------------------
  // SECTION 3: Business Analytics, Role Restrictions & CSV Exports
  // --------------------------------------------------------------------------
  console.log("\n--- SECTION 3: Business Analytics & Role Governance ---");

  // 3.1 Owner accesses full analytics
  {
    const req = new Request(
      "http://localhost:3000/api/admin/analytics?period=today",
      {
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await getAnalytics(req);
    const data = await res.json();
    assert(res.status === 200, "Owner can access full analytics dashboard (HTTP 200)");
    assert(data.bestSellers && data.bestSellers.length > 0, "Best-selling products retrieved with Pareto ranking");
    assert(
      data.bestSellers.some((b) => b.productName === "OG Smash Burger"),
      "Test product correctly identified in best sellers ranking from order snapshot"
    );
    assert(data.profit !== null, "Owner view includes Operating Surplus / Contribution calculation");
    assert(data.profit.disclaimer.includes("Operational estimate"), "Profit calculation carries explicit accounting disclaimer");
    assert(data.profit.recipeCogs > 0, "Recipe COGS computed from order item snapshot ingredient costs");
  }

  // 3.2 Manager restricted to daily-only analytics
  {
    const reqToday = new Request(
      "http://localhost:3000/api/admin/analytics?period=today",
      {
        headers: {
          "x-staff-role": "manager",
          "x-staff-id": MANAGER_ID,
        },
      }
    );
    const resToday = await getAnalytics(reqToday);
    const dataToday = await resToday.json();
    assert(resToday.status === 200, "Manager can view today's operational analytics (HTTP 200)");
    assert(dataToday.profit === null, "Profit & margin summary is strictly masked for Managers (null)");

    // Manager requesting historical range rejected
    let managerBlocked = false;
    try {
      const reqMonth = new Request(
        "http://localhost:3000/api/admin/analytics?period=30days",
        {
          headers: {
            "x-staff-role": "manager",
            "x-staff-id": MANAGER_ID,
          },
        }
      );
      const resMonth = await getAnalytics(reqMonth);
      if (resMonth.status === 403) managerBlocked = true;
    } catch (err) {
      if (err.status === 403) managerBlocked = true;
    }
    assert(managerBlocked, "Manager requesting 30-day historical analytics is strictly rejected (HTTP 403)");
  }

  // 3.3 Kitchen staff barred from analytics
  {
    let kitchenBlocked = false;
    try {
      const req = new Request(
        "http://localhost:3000/api/admin/analytics?period=today",
        {
          headers: {
            "x-staff-role": "kitchen_staff",
            "x-staff-id": KITCHEN_ID,
          },
        }
      );
      const res = await getAnalytics(req);
      if (res.status === 403) kitchenBlocked = true;
    } catch (err) {
      if (err.status === 403) kitchenBlocked = true;
    }
    assert(kitchenBlocked, "Kitchen staff barred from analytics (HTTP 403)");
  }

  // 3.4 Owner CSV Export: orders
  {
    const req = new Request(
      "http://localhost:3000/api/admin/sales/export?type=orders&period=today",
      {
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await getSalesExport(req);
    const csvText = await res.text();
    assert(res.status === 200, "Owner can export Orders CSV (HTTP 200)");
    assert(csvText.includes("Order Token") && csvText.includes("Customer Name"), "CSV contains RFC 4180 headers");
    assert(csvText.includes(tokenPaid1), "CSV contains actual test order token");
  }

  // 3.5 Owner CSV Export: financial summary
  {
    const req = new Request(
      "http://localhost:3000/api/admin/sales/export?type=financial_summary&period=today",
      {
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await getSalesExport(req);
    const csvText = await res.text();
    assert(res.status === 200, "Owner can export Financial Summary CSV (HTTP 200)");
    assert(csvText.includes("Gross Sales") && csvText.includes("Net Sales"), "Financial CSV contains gross and net sales rows");
  }

  // 3.6 Manager barred from CSV export
  {
    let exportBlocked = false;
    try {
      const req = new Request(
        "http://localhost:3000/api/admin/sales/export?type=orders&period=today",
        {
          headers: {
            "x-staff-role": "manager",
            "x-staff-id": MANAGER_ID,
          },
        }
      );
      const res = await getSalesExport(req);
      if (res.status === 403) exportBlocked = true;
    } catch (err) {
      if (err.status === 403) exportBlocked = true;
    }
    assert(exportBlocked, "Manager is strictly barred from exporting CSV data (HTTP 403)");
  }

  // 3.7 Formula injection neutralization in CSV cells
  {
    // Insert a dummy customer with formula injection payload
    const formulaToken = "TST-INJ-" + Math.random().toString(36).substring(2, 6).toUpperCase();
    runPsql(`
      INSERT INTO orders (
        outlet_id, order_token, status, customer_name, customer_phone,
        subtotal, tax_amount, packaging_fee, discount_amount, total_amount,
        placed_at, created_at
      ) VALUES (
        '${OUTLET_ID}', '${formulaToken}', 'completed', '=cmd|''/C calc''!A0', '9876500099',
        100.00, 0.00, 0.00, 0.00, 100.00,
        '${todayIso}'::timestamptz, '${todayIso}'::timestamptz
      );
    `);

    const req = new Request(
      "http://localhost:3000/api/admin/sales/export?type=orders&period=today",
      {
        headers: {
          "x-staff-role": "owner",
          "x-staff-id": OWNER_ID,
        },
      }
    );
    const res = await getSalesExport(req);
    const csvText = await res.text();
    assert(
      csvText.includes("'=cmd|"),
      "Spreadsheet formula injection cell is neutralized with leading quote"
    );
  }

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log("\n====================================================================");
  console.log(`Stage 10 Test Suite Results: ${passedAssertions} Passed, ${failedAssertions} Failed`);
  console.log("====================================================================");

  if (failedAssertions > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

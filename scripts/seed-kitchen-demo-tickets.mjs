// ============================================================================
// 404.cafe — Seed Kitchen Test Orders for Screenshots & Demo
// ============================================================================

import { execSync } from 'child_process';

const PG_PORT = process.env.PG_PORT || 5433;
const PG_USER = process.env.PG_USER || 'postgres';
const PG_DB = process.env.PG_DB || 'postgres';
const OUTLET_ID = '00000000-0000-0000-0000-000000000001';

function runPsql(sql) {
  const cmd = `psql -p ${PG_PORT} -U ${PG_USER} -d ${PG_DB} -t -A -c "${sql.replace(/"/g, '\\"')}"`;
  return execSync(cmd, { encoding: 'utf-8' }).trim();
}

function getFirstUuid(output) {
  const lines = output.trim().split('\n');
  const uuidLine = lines.find((l) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(l.trim())
  );
  return uuidLine ? uuidLine.trim() : lines[0].trim();
}

console.log('Seeding diverse operational tickets for Kitchen Display...');

// Clear existing test orders for clean view
runPsql(`DELETE FROM orders WHERE outlet_id = '${OUTLET_ID}';`);

const tickets = [
  // COLUMN 1: PLACED (Incoming)
  {
    token: '#A-101',
    status: 'placed',
    type: 'takeaway',
    name: 'Rahul Sharma',
    phone: '+919876543210',
    notes: 'Extra crispy smash edges please! Well done.',
    items: [
      {
        product: 'Classic Smashed Cheeseburger',
        variant: 'Double Patty',
        price: 274.0,
        qty: 2,
        customisations: [
          { name: 'No Pickles', type: 'exclusion' },
          { name: 'Extra Cheddar Slice', type: 'addon', priceDelta: 35.0 },
        ],
      },
      {
        product: 'Vintage Diner Fries',
        variant: 'Large',
        price: 129.0,
        qty: 1,
        customisations: [{ name: 'Secret Diner Dip', type: 'addon', priceDelta: 25.0 }],
      },
    ],
  },
  {
    token: '#A-102',
    status: 'placed',
    type: 'dine_in',
    name: 'Priya Sundaram',
    phone: '+919840123456',
    notes: null,
    items: [
      {
        product: 'Smoked Bacon Double Smash',
        variant: 'Double Patty',
        price: 349.0,
        qty: 1,
        customisations: [{ name: 'Extra Crispy Bacon', type: 'addon', priceDelta: 60.0 }],
      },
      {
        product: 'Diner Malt Vanilla Shake',
        variant: 'Standard 400ml',
        price: 159.0,
        qty: 1,
        customisations: [],
      },
    ],
  },

  // COLUMN 2: ACCEPTED (Queued for Grill)
  {
    token: '#A-103',
    status: 'accepted',
    type: 'dine_in',
    name: 'Vikram Mehta',
    phone: '+919821098765',
    notes: 'Table 4 — allergy: NO RAW ONIONS',
    items: [
      {
        product: 'Oklahoma Onion Smashburger',
        variant: 'Single Patty',
        price: 219.0,
        qty: 1,
        customisations: [
          { name: 'No Raw Onions', type: 'exclusion' },
          { name: 'Grilled Mushrooms', type: 'addon', priceDelta: 45.0 },
        ],
      },
    ],
  },
  {
    token: '#A-104',
    status: 'accepted',
    type: 'takeaway',
    name: 'Ananya Roy',
    phone: '+919833445566',
    notes: null,
    items: [
      {
        product: 'Crispy Truffle Chicken Smash',
        variant: 'Double Chicken',
        price: 319.0,
        qty: 1,
        customisations: [{ name: 'Extra Truffle Aioli', type: 'addon', priceDelta: 40.0 }],
      },
      {
        product: 'House Lemon Iced Tea',
        variant: '350ml Can',
        price: 99.0,
        qty: 2,
        customisations: [],
      },
    ],
  },

  // COLUMN 3: PREPARING (On Flat-Top)
  {
    token: '#A-105',
    status: 'preparing',
    type: 'takeaway',
    name: 'Arjun Das',
    phone: '+919811223344',
    notes: 'Packaging: separate sauce container',
    items: [
      {
        product: 'Classic Smashed Cheeseburger',
        variant: 'Single Patty',
        price: 199.0,
        qty: 2,
        customisations: [
          { name: 'No Mustard', type: 'exclusion' },
          { name: 'Double American Cheese', type: 'addon', priceDelta: 50.0 },
        ],
      },
    ],
  },
  {
    token: '#A-106',
    status: 'preparing',
    type: 'dine_in',
    name: 'Deepak Verma',
    phone: '+919944556677',
    notes: null,
    items: [
      {
        product: 'Fiery Jalapeño Smash',
        variant: 'Double Patty',
        price: 299.0,
        qty: 1,
        customisations: [
          { name: 'Extra Pickled Jalapeños', type: 'addon', priceDelta: 30.0 },
          { name: 'Ghost Pepper Glaze', type: 'addon', priceDelta: 35.0 },
        ],
      },
    ],
  },

  // COLUMN 4: READY (Counter Callout)
  {
    token: '#A-107',
    status: 'ready',
    type: 'takeaway',
    name: 'Sneha Kulkarni',
    phone: '+919766554433',
    notes: null,
    items: [
      {
        product: 'Central Diner Triple Patty Smash',
        variant: 'Triple Beast',
        price: 429.0,
        qty: 1,
        customisations: [{ name: 'Triple Cheddar Melt', type: 'addon', priceDelta: 70.0 }],
      },
      {
        product: 'Vintage Diner Fries',
        variant: 'Regular',
        price: 99.0,
        qty: 1,
        customisations: [],
      },
    ],
  },

  // COMPLETED TODAY
  {
    token: '#A-098',
    status: 'completed',
    type: 'takeaway',
    name: 'Aditya Nair',
    phone: '+919877001122',
    notes: null,
    items: [
      {
        product: 'Classic Smashed Cheeseburger',
        variant: 'Double Patty',
        price: 274.0,
        qty: 1,
        customisations: [],
      },
    ],
  },
  {
    token: '#A-099',
    status: 'completed',
    type: 'dine_in',
    name: 'Rohan Gupta',
    phone: '+919811002233',
    notes: null,
    items: [
      {
        product: 'Smoked Bacon Double Smash',
        variant: 'Single Patty',
        price: 269.0,
        qty: 1,
        customisations: [],
      },
    ],
  },
];

for (const t of tickets) {
  const subtotal = t.items.reduce((s, it) => s + it.price * it.qty, 0);
  const total = subtotal;

  const insertOrderSql = `
    INSERT INTO orders (
      outlet_id, order_token, order_type, status, customer_name, customer_phone,
      notes, subtotal, total_amount, estimated_prep_time_minutes, operating_date,
      created_at, placed_at
    ) VALUES (
      '${OUTLET_ID}', '${t.token}', '${t.type}', '${t.status}', '${t.name}', '${t.phone}',
      ${t.notes ? `'${t.notes}'` : 'NULL'}, ${subtotal}, ${total}, 15, CURRENT_DATE,
      NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '12 minutes'
    ) RETURNING id;
  `;

  const orderId = getFirstUuid(runPsql(insertOrderSql));

  if (t.status === 'accepted') {
    runPsql(`UPDATE orders SET accepted_at = NOW() - INTERVAL '8 minutes' WHERE id = '${orderId}';`);
  } else if (t.status === 'preparing') {
    runPsql(`UPDATE orders SET accepted_at = NOW() - INTERVAL '10 minutes', prep_started_at = NOW() - INTERVAL '6 minutes' WHERE id = '${orderId}';`);
  } else if (t.status === 'ready') {
    runPsql(`UPDATE orders SET accepted_at = NOW() - INTERVAL '15 minutes', prep_started_at = NOW() - INTERVAL '12 minutes', ready_at = NOW() - INTERVAL '2 minutes' WHERE id = '${orderId}';`);
  } else if (t.status === 'completed') {
    runPsql(`UPDATE orders SET accepted_at = NOW() - INTERVAL '30 minutes', prep_started_at = NOW() - INTERVAL '25 minutes', ready_at = NOW() - INTERVAL '10 minutes', completed_at = NOW() - INTERVAL '5 minutes' WHERE id = '${orderId}';`);
  }

  for (const it of t.items) {
    const customisationsJson = JSON.stringify(it.customisations);
    const insertItemSql = `
      INSERT INTO order_items (
        order_id, product_name_snapshot, variant_name_snapshot, unit_price_snapshot,
        quantity, item_total_snapshot, customisations_snapshot
      ) VALUES (
        '${orderId}', '${it.product}', '${it.variant}', ${it.price},
        ${it.qty}, ${it.price * it.qty}, '${customisationsJson}'::jsonb
      );
    `;
    runPsql(insertItemSql);
  }
}

console.log(`Successfully seeded ${tickets.length} realistic diner tickets into local database.`);

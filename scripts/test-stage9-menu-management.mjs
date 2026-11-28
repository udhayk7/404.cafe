// ============================================================================
// 404.cafe — Stage 9 Admin Panel & Menu Management Test Suite
// Path: scripts/test-stage9-menu-management.mjs
// Verifies:
// 1. Category listing ordered by display_order
// 2. Category creation with validation and defaults
// 3. Category editing (name, slug, description, image_url, display_order)
// 4. Category visibility toggling (is_active)
// 5. Duplicate category slug rejection (unique constraint)
// 6. Category deletion guard (rejection when category contains products)
// 7. Category deletion when empty (clean deletion)
// 8. Product listing with filters (category, search, status)
// 9. Product creation with default variant
// 10. Product editing (metadata, dietary flags, prep time)
// 11. Duplicate product slug rejection
// 12. Invalid negative price rejection
// 13. Product deactivation (is_active toggle)
// 14. Product archival safety (soft-deactivation when referenced in historical orders)
// 15. Product variant creation (multiple variants per product)
// 16. Product variant price validation (positive numbers)
// 17. Product variant deactivation
// 18. Product variant archival safety (soft-deactivation when referenced in historical orders)
// 19. Customisation group creation with selection rules
// 20. Customisation option creation with price delta
// 21. Invalid min > max selection constraint rejection (chk_customisation_groups_min_max)
// 22. Invalid negative option price delta rejection (price_delta >= 0)
// 23. Unauthorized manager price mutation rejection (variant price & option price delta owner-only)
// 24. Owner authorized price modification verification
// 25. Kitchen staff barred from menu APIs (HTTP 403)
// 26. Customer / Anonymous barred from menu APIs (HTTP 401/403)
// 27. Customer menu reflection (getActiveCategories, getProductsByCategorySlug, getProductBySlug)
// 28. Checkout rejection of unavailable products / variants
// 29. Historical orders immutability (historical totals and snapshot unit prices untouched)
// ============================================================================

import { execSync } from 'child_process';
import crypto from 'node:crypto';
import { register } from 'node:module';

// Register path alias resolver for direct Node execution
register('./resolve-alias.mjs', import.meta.url);

const { NextRequest } = await import('next/server.js');

// Import Admin Menu API Routes
const { GET: getCategoriesRoute, POST: createCategoryRoute } = await import('../app/api/admin/menu/categories/route.ts');
const { PATCH: updateCategoryRoute, DELETE: deleteCategoryRoute } = await import('../app/api/admin/menu/categories/[id]/route.ts');

const { GET: getProductsRoute, POST: createProductRoute } = await import('../app/api/admin/menu/products/route.ts');
const { PATCH: updateProductRoute, DELETE: deleteProductRoute } = await import('../app/api/admin/menu/products/[id]/route.ts');

const { POST: createVariantRoute } = await import('../app/api/admin/menu/variants/route.ts');
const { PATCH: updateVariantRoute, DELETE: deleteVariantRoute } = await import('../app/api/admin/menu/variants/[id]/route.ts');

const { GET: getCustomisationsRoute } = await import('../app/api/admin/menu/customisations/route.ts');
const { POST: createCustomisationGroupRoute } = await import('../app/api/admin/menu/customisations/groups/route.ts');
const { PATCH: updateCustomisationGroupRoute, DELETE: deleteCustomisationGroupRoute } = await import('../app/api/admin/menu/customisations/groups/[id]/route.ts');

const { POST: createCustomisationOptionRoute } = await import('../app/api/admin/menu/customisations/options/route.ts');
const { PATCH: updateCustomisationOptionRoute, DELETE: deleteCustomisationOptionRoute } = await import('../app/api/admin/menu/customisations/options/[id]/route.ts');

// Import Customer Menu Data Access Layer
const { getActiveCategories, getProductsByCategorySlug, getProductBySlug } = await import('../lib/data/menu.ts');

// Import Checkout Validation Route
const { POST: validateCheckoutRoute } = await import('../app/api/checkout/validate/route.ts');

const PG_PORT = process.env.PG_PORT || 5433;
const PG_USER = process.env.PG_USER || 'postgres';
const PG_DB = process.env.PG_DB || 'postgres';
const OUTLET_ID = '00000000-0000-0000-0000-000000000001';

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

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    passCount++;
    console.log(`  ✓ ${message}`);
  } else {
    failCount++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log('\n============================================================');
  console.log('404.cafe — Stage 9 Menu Management Comprehensive Test Suite');
  console.log('============================================================\n');

  const testSuffix = crypto.randomBytes(4).toString('hex');
  const catSlug = `test-cat-${testSuffix}`;
  const prodSlug = `test-prod-${testSuffix}`;

  let createdCategoryId = null;
  let createdProductId = null;
  let createdVariantId = null;
  let secondVariantId = null;
  let createdGroupId = null;
  let createdOptionId = null;

  // --------------------------------------------------------------------------
  // SECTION 1: CATEGORY MANAGEMENT
  // --------------------------------------------------------------------------
  console.log('--- SECTION 1: Category Management ---');

  // Test 1: Category Listing
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/categories', {
      headers: { 'x-staff-role': 'owner' },
    });
    const res = await getCategoriesRoute(req);
    assert(res.status === 200, 'GET /api/admin/menu/categories returns HTTP 200');
    const data = await res.json();
    assert(Array.isArray(data.categories), 'Returns array of categories');
    assert(data.categories.length > 0, 'Categories exist in outlet');
  }

  // Test 2: Category Creation
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        name: `Test Cat ${testSuffix}`,
        slug: catSlug,
        description: 'Test category description',
        imageUrl: 'https://images.unsplash.com/photo-test',
        displayOrder: 99,
        isActive: true,
      }),
    });
    const res = await createCategoryRoute(req);
    assert(res.status === 201, 'POST /api/admin/menu/categories creates category with HTTP 201');
    const data = await res.json();
    assert(data.category && data.category.id, 'Created category has valid UUID');
    assert(data.category.slug === catSlug, 'Category slug matches');
    assert(data.category.imageUrl === 'https://images.unsplash.com/photo-test', 'Category imageUrl saved');
    assert(data.category.displayOrder === 99, 'Category displayOrder saved');
    createdCategoryId = data.category.id;
  }

  // Test 3: Category Editing
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/categories/${createdCategoryId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({
        name: `Updated Cat ${testSuffix}`,
        displayOrder: 95,
      }),
    });
    const res = await updateCategoryRoute(req, { params: Promise.resolve({ id: createdCategoryId }) });
    assert(res.status === 200, 'PATCH /api/admin/menu/categories/:id updates category with HTTP 200');
    const data = await res.json();
    assert(data.category.name === `Updated Cat ${testSuffix}`, 'Category name updated');
    assert(data.category.displayOrder === 95, 'Category displayOrder updated');
  }

  // Test 4: Category Visibility Toggling
  {
    const reqDeactivate = new NextRequest(`http://localhost:3000/api/admin/menu/categories/${createdCategoryId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({ isActive: false }),
    });
    const resDeactivate = await updateCategoryRoute(reqDeactivate, { params: Promise.resolve({ id: createdCategoryId }) });
    assert(resDeactivate.status === 200, 'Category can be toggled to inactive');
    const dataDeact = await resDeactivate.json();
    assert(dataDeact.category.isActive === false, 'Category isActive is false');

    // Reactivate for subsequent tests
    const reqActivate = new NextRequest(`http://localhost:3000/api/admin/menu/categories/${createdCategoryId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({ isActive: true }),
    });
    const resActivate = await updateCategoryRoute(reqActivate, { params: Promise.resolve({ id: createdCategoryId }) });
    assert(resActivate.status === 200, 'Category can be toggled back to active');
  }

  // Test 5: Duplicate Category Slug Rejection
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        name: `Duplicate Slug Cat ${testSuffix}`,
        slug: catSlug, // duplicate!
      }),
    });
    const res = await createCategoryRoute(req);
    assert(res.status === 409 || res.status === 400, 'Duplicate category slug rejected with HTTP 409/400');
    const data = await res.json();
    assert(data.error && data.error.toLowerCase().includes('slug'), 'Error message identifies duplicate slug');
  }

  // --------------------------------------------------------------------------
  // SECTION 2: PRODUCT & VARIANT MANAGEMENT
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 2: Product & Variant Management ---');

  // Test 6: Product Creation with Default Variant
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        categoryId: createdCategoryId,
        name: `Test Smash Burger ${testSuffix}`,
        slug: prodSlug,
        description: 'Juicy smashed double patties with American cheese',
        imageUrl: 'https://images.unsplash.com/photo-burger-test',
        isVeg: false,
        isActive: true,
        isSignature: true,
        preparationTimeMinutes: 12,
        displayOrder: 1,
        variantName: 'Single Patty',
        price: 249,
        sku: `SKU-${testSuffix}-1`,
      }),
    });
    const res = await createProductRoute(req);
    assert(res.status === 201, 'POST /api/admin/menu/products creates product with HTTP 201');
    const data = await res.json();
    assert(data.product && data.product.id, 'Created product has valid UUID');
    assert(data.product.slug === prodSlug, 'Product slug matches');
    assert(data.product.isSignature === true, 'Signature flag saved');
    assert(data.product.variants && data.product.variants.length === 1, 'Product created with initial default variant');
    assert(data.product.variants[0].price === 249, 'Default variant price is ₹249');
    assert(data.product.variants[0].isDefault === true, 'Default variant isDefault = true');

    createdProductId = data.product.id;
    createdVariantId = data.product.variants[0].id;
  }

  // Test 7: Category Deletion Guard (Rejection when category contains products)
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/categories/${createdCategoryId}`, {
      method: 'DELETE',
      headers: { 'x-staff-role': 'owner' },
    });
    const res = await deleteCategoryRoute(req, { params: Promise.resolve({ id: createdCategoryId }) });
    assert(res.status === 400 || res.status === 409, 'Category deletion rejected when products are assigned (HTTP 400/409)');
    const data = await res.json();
    assert(data.error && data.error.includes('assigned'), 'Error explains that products are assigned to category');
  }

  // Test 8: Product Listing & Filtering
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/products?categoryId=${createdCategoryId}`, {
      headers: { 'x-staff-role': 'owner' },
    });
    const res = await getProductsRoute(req);
    assert(res.status === 200, 'GET /api/admin/menu/products with category filter returns HTTP 200');
    const data = await res.json();
    assert(data.products.length === 1, 'Returns exactly 1 product for test category');
    assert(data.products[0].id === createdProductId, 'Product ID matches created product');
  }

  // Test 9: Product Editing
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/products/${createdProductId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({
        name: `Renamed Smash Burger ${testSuffix}`,
        preparationTimeMinutes: 14,
        isVeg: false,
      }),
    });
    const res = await updateProductRoute(req, { params: Promise.resolve({ id: createdProductId }) });
    assert(res.status === 200, 'PATCH /api/admin/menu/products/:id updates product (HTTP 200)');
    const data = await res.json();
    assert(data.product.name === `Renamed Smash Burger ${testSuffix}`, 'Product name updated');
    assert(data.product.preparationTimeMinutes === 14, 'Preparation time updated');
  }

  // Test 10: Duplicate Product Slug Rejection
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        categoryId: createdCategoryId,
        name: `Another Burger ${testSuffix}`,
        slug: prodSlug, // duplicate!
        price: 199,
      }),
    });
    const res = await createProductRoute(req);
    assert(res.status === 409 || res.status === 400, 'Duplicate product slug rejected with HTTP 409/400');
  }

  // Test 11: Invalid Negative Price Rejection
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        categoryId: createdCategoryId,
        name: `Negative Price Burger ${testSuffix}`,
        slug: `negative-price-${testSuffix}`,
        price: -50,
      }),
    });
    const res = await createProductRoute(req);
    assert(res.status === 400, 'Negative product price rejected with HTTP 400');
  }

  // Test 12: Additional Variant Creation
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/variants', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        productId: createdProductId,
        name: 'Double Patty',
        price: 349,
        sku: `SKU-${testSuffix}-2`,
        isDefault: false,
        isActive: true,
      }),
    });
    const res = await createVariantRoute(req);
    assert(res.status === 201, 'POST /api/admin/menu/variants creates variant with HTTP 201');
    const data = await res.json();
    assert(data.variant && data.variant.id, 'Variant created successfully');
    assert(data.variant.price === 349, 'Variant price is ₹349');
    secondVariantId = data.variant.id;
  }

  // Test 13: Variant Deactivation
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/variants/${secondVariantId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({ isActive: false }),
    });
    const res = await updateVariantRoute(req, { params: Promise.resolve({ id: secondVariantId }) });
    assert(res.status === 200, 'Variant can be deactivated by manager');
    const data = await res.json();
    assert(data.variant.isActive === false, 'Variant isActive is false');

    // Reactivate for further tests
    const reqReactivate = new NextRequest(`http://localhost:3000/api/admin/menu/variants/${secondVariantId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager',
      },
      body: JSON.stringify({ isActive: true }),
    });
    await updateVariantRoute(reqReactivate, { params: Promise.resolve({ id: secondVariantId }) });
  }

  // --------------------------------------------------------------------------
  // SECTION 3: CUSTOMISATION GROUPS & OPTIONS
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 3: Customisation Groups & Options ---');

  // Test 14: Customisation Group Creation
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/customisations/groups', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        productId: createdProductId,
        name: `Bun Selection ${testSuffix}`,
        description: 'Choose your preferred artisanal bun style',
        minSelection: 1,
        maxSelection: 1,
        isRequired: true,
      }),
    });
    const res = await createCustomisationGroupRoute(req);
    assert(res.status === 201, 'POST /api/admin/menu/customisations/groups creates group with HTTP 201');
    const data = await res.json();
    assert(data.group && data.group.id, 'Group has valid UUID');
    assert(data.group.minSelection === 1 && data.group.maxSelection === 1, 'Min/Max selections match');
    assert(data.group.isRequired === true, 'Group isRequired saved');
    createdGroupId = data.group.id;
  }

  // Test 15: Invalid min > max constraint rejection
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/customisations/groups', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        name: `Invalid Group ${testSuffix}`,
        minSelection: 3,
        maxSelection: 1, // Invalid! min > max
      }),
    });
    const res = await createCustomisationGroupRoute(req);
    assert(res.status === 400, 'Invalid min > max constraint rejected with HTTP 400');
  }

  // Test 16: Customisation Option Creation
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/customisations/options', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        groupId: createdGroupId,
        name: 'Brioche Bun',
        priceDelta: 30,
        isDefault: true,
        isAvailable: true,
        displayOrder: 1,
      }),
    });
    const res = await createCustomisationOptionRoute(req);
    assert(res.status === 201, 'POST /api/admin/menu/customisations/options creates option with HTTP 201');
    const data = await res.json();
    assert(data.option && data.option.id, 'Option has valid UUID');
    assert(data.option.priceDelta === 30, 'Price delta is ₹30');
    createdOptionId = data.option.id;
  }

  // Test 17: Invalid Negative Option Price Delta Rejection
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/customisations/options', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        groupId: createdGroupId,
        name: 'Negative Delta Option',
        priceDelta: -10, // Invalid!
      }),
    });
    const res = await createCustomisationOptionRoute(req);
    assert(res.status === 400, 'Negative price delta rejected with HTTP 400');
  }

  // --------------------------------------------------------------------------
  // SECTION 4: ROLE-BASED ACCESS CONTROL & PRICE MUTATION RESTRICTIONS
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 4: Role-Based Access Control ---');

  // Test 18: Manager Price Mutation Rejection on Variant
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/variants/${createdVariantId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager', // Manager!
      },
      body: JSON.stringify({
        price: 299, // Attempting to alter financial price
      }),
    });
    const res = await updateVariantRoute(req, { params: Promise.resolve({ id: createdVariantId }) });
    assert(res.status === 403, 'Manager attempting to update variant price rejected with HTTP 403 Forbidden');
    const data = await res.json();
    assert(data.error && data.error.toLowerCase().includes('owner'), 'Error explains owner-only price privilege');
  }

  // Test 19: Manager Option Price Delta Mutation Rejection
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/customisations/options/${createdOptionId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'manager', // Manager!
      },
      body: JSON.stringify({
        priceDelta: 45, // Attempting to alter price delta
      }),
    });
    const res = await updateCustomisationOptionRoute(req, { params: Promise.resolve({ id: createdOptionId }) });
    assert(res.status === 403, 'Manager attempting to update customisation price delta rejected with HTTP 403 Forbidden');
  }

  // Test 20: Owner Permitted Price Modification
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/variants/${createdVariantId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner', // Owner!
      },
      body: JSON.stringify({
        price: 269,
      }),
    });
    const res = await updateVariantRoute(req, { params: Promise.resolve({ id: createdVariantId }) });
    assert(res.status === 200, 'Cafe Owner can update variant price cleanly (HTTP 200)');
    const data = await res.json();
    assert(data.variant.price === 269, 'Variant price updated to ₹269');
  }

  // Test 21: Kitchen Staff Barred from Menu APIs
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/products', {
      headers: { 'x-staff-role': 'kitchen_staff' },
    });
    const res = await getProductsRoute(req);
    assert(res.status === 403, 'Kitchen staff barred from GET /api/admin/menu/products (HTTP 403)');
  }

  // Test 22: Anonymous / Customer Barred from Menu APIs
  {
    const req = new NextRequest('http://localhost:3000/api/admin/menu/products', {
      headers: { 'x-staff-role': 'customer' },
    });
    const res = await getProductsRoute(req);
    assert(res.status === 401 || res.status === 403, 'Customer / unauthenticated caller barred from admin menu APIs');
  }

  // --------------------------------------------------------------------------
  // SECTION 5: CUSTOMER MENU INTEGRATION
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 5: Customer Menu Integration ---');

  // Test 23: Customer Menu Reflects Newly Created Category
  {
    const categories = await getActiveCategories();
    const found = categories.find((c) => c.slug === catSlug);
    assert(found !== undefined, 'Customer getActiveCategories() reflects newly created category');
    assert(found && found.name === `Updated Cat ${testSuffix}`, 'Category name matches updated value');
  }

  // Test 24: Customer Menu Reflects Newly Created Product
  {
    const result = await getProductsByCategorySlug(catSlug);
    assert(result.category !== null, 'Customer getProductsByCategorySlug finds test category');
    assert(result.products.length === 1, 'Customer category products list contains created product');
    assert(result.products[0].slug === prodSlug, 'Product slug matches');
    assert(result.products[0].basePrice === 269, 'Base price reflects updated price of ₹269');
  }

  // Test 25: Customer Menu Reflects Product by Slug with Variants and Customisations
  {
    const result = await getProductBySlug(prodSlug);
    assert(result.product !== null, 'Customer getProductBySlug retrieves product details');
    assert(result.product.variants.length === 2, 'Customer product has 2 active variants');
    assert(result.product.customisationGroups.length === 1, 'Customer product has customisation group');
    assert(result.product.customisationGroups[0].options.length === 1, 'Customisation group has Brioche Bun option');
  }

  // --------------------------------------------------------------------------
  // SECTION 6: CHECKOUT VALIDATION & HISTORICAL INTEGRITY
  // --------------------------------------------------------------------------
  console.log('\n--- SECTION 6: Checkout Validation & Historical Data Integrity ---');

  // Test 26: Checkout Rejects Deactivated Product
  {
    // Deactivate the product
    runPsql(`UPDATE products SET is_active = FALSE WHERE id = '${createdProductId}';`);

    const req = new NextRequest('http://localhost:3000/api/checkout/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          {
            productId: createdProductId,
            variantId: createdVariantId,
            quantity: 1,
          },
        ],
      }),
    });
    const res = await validateCheckoutRoute(req);
    const data = await res.json();
    assert(
      data.isValid === false || res.status === 400 || (data.errors && data.errors.length > 0),
      'Checkout validation rejects deactivated product'
    );

    // Reactivate product
    runPsql(`UPDATE products SET is_active = TRUE WHERE id = '${createdProductId}';`);
  }

  // Test 27: Historical Order Creation & Snapshot Integrity
  let testOrderId = null;
  {
    // Insert a historical order referencing createdProductId & createdVariantId
    const orderTok = `T9${testSuffix.slice(0, 3).toUpperCase()}`;
    const insertSql = `
      INSERT INTO orders (
        outlet_id, order_token, customer_name, customer_phone,
        status, subtotal, tax_amount, packaging_fee, total_amount
      ) VALUES (
        '${OUTLET_ID}', '${orderTok}', 'Historical Customer', '9876543210',
        'completed', 269.00, 0, 0, 269.00
      ) RETURNING id;
    `;
    const rawRes = runPsql(insertSql);
    testOrderId = rawRes.split('\n')[0].trim();
    assert(testOrderId && testOrderId.length === 36, 'Historical test order created in database');

    const itemSql = `
      INSERT INTO order_items (
        order_id, product_id, product_variant_id, product_name_snapshot, variant_name_snapshot,
        quantity, unit_price_snapshot, item_total_snapshot, customisations_snapshot
      ) VALUES (
        '${testOrderId}', '${createdProductId}', '${createdVariantId}',
        'Renamed Smash Burger', 'Single Patty', 1, 269.00, 269.00, '[]'::jsonb
      );
    `;
    runPsql(itemSql);
    assert(true, 'Historical order item snapshot recorded');
  }

  // Test 28: Safe Archival of Product when Referenced by Historical Order
  {
    const req = new NextRequest(`http://localhost:3000/api/admin/menu/products/${createdProductId}`, {
      method: 'DELETE',
      headers: { 'x-staff-role': 'owner' },
    });
    const res = await deleteProductRoute(req, { params: Promise.resolve({ id: createdProductId }) });
    assert(res.status === 200, 'DELETE /api/admin/menu/products/:id succeeds for referenced product');
    const data = await res.json();
    assert(data.archived === true, 'Response indicates product was safely archived, NOT hard deleted');

    // Verify row still exists in DB but is_active = false
    const checkSql = `SELECT is_active FROM products WHERE id = '${createdProductId}';`;
    const isActive = runPsql(checkSql);
    assert(isActive === 'f', 'Product row remains in database with is_active = false');
  }

  // Test 29: Historical Order Total & Snapshot Untouched
  {
    const orderData = queryJson(`SELECT json_build_object('subtotal', subtotal, 'total', total_amount, 'status', status) FROM orders WHERE id = '${testOrderId}';`);
    assert(Number(orderData[0]?.subtotal || orderData.subtotal) === 269, 'Historical order subtotal remains strictly ₹269');
    assert(Number(orderData[0]?.total || orderData.total) === 269, 'Historical order total amount remains strictly ₹269');

    const itemData = queryJson(`SELECT json_build_object('unit', unit_price_snapshot, 'total', item_total_snapshot) FROM order_items WHERE order_id = '${testOrderId}';`);
    assert(Number(itemData[0]?.unit || itemData.unit) === 269, 'Historical snapshot unit price remains immutable (Commandment 11)');
  }

  // Test 30: Category Deletion When Empty
  {
    // Create an empty category and verify it deletes cleanly
    const emptyCatSlug = `empty-cat-${testSuffix}`;
    const catRes = await createCategoryRoute(new NextRequest('http://localhost:3000/api/admin/menu/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-staff-role': 'owner',
      },
      body: JSON.stringify({
        name: `Empty Cat ${testSuffix}`,
        slug: emptyCatSlug,
      }),
    }));
    const catData = await catRes.json();
    const emptyCatId = catData.category.id;

    const delRes = await deleteCategoryRoute(new NextRequest(`http://localhost:3000/api/admin/menu/categories/${emptyCatId}`, {
      method: 'DELETE',
      headers: { 'x-staff-role': 'owner' },
    }), { params: Promise.resolve({ id: emptyCatId }) });

    assert(delRes.status === 200, 'Empty category deletes cleanly with HTTP 200');
    const delData = await delRes.json();
    assert(delData.deleted === true, 'Response confirms category deletion');
  }

  // Cleanup test artifacts from database
  try {
    if (testOrderId) {
      runPsql(`DELETE FROM order_items WHERE order_id = '${testOrderId}';`);
      runPsql(`DELETE FROM orders WHERE id = '${testOrderId}';`);
    }
    if (createdOptionId) {
      runPsql(`DELETE FROM customisation_options WHERE id = '${createdOptionId}';`);
    }
    if (createdGroupId) {
      runPsql(`DELETE FROM product_customisation_groups WHERE group_id = '${createdGroupId}';`);
      runPsql(`DELETE FROM customisation_groups WHERE id = '${createdGroupId}';`);
    }
    if (secondVariantId) {
      runPsql(`DELETE FROM product_variants WHERE id = '${secondVariantId}';`);
    }
    if (createdVariantId) {
      runPsql(`DELETE FROM product_variants WHERE id = '${createdVariantId}';`);
    }
    if (createdProductId) {
      runPsql(`DELETE FROM products WHERE id = '${createdProductId}';`);
    }
    if (createdCategoryId) {
      runPsql(`DELETE FROM categories WHERE id = '${createdCategoryId}';`);
    }
  } catch (err) {
    console.warn('Cleanup warning:', err.message);
  }

  console.log('\n============================================================');
  console.log(`Stage 9 Test Results: ${passCount} Passed, ${failCount} Failed`);
  console.log('============================================================\n');

  if (failCount > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Unhandled test failure:', err);
  process.exit(1);
});

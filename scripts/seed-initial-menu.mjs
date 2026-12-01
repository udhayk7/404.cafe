// ============================================================================
// 404.cafe — Idempotent Initial Menu Catalog Population Script
// Path: scripts/seed-initial-menu.mjs
//
// Usage:
//   Dry run (default, zero writes):
//     node scripts/seed-initial-menu.mjs --dry-run
//   Production write (requires explicit --execute flag):
//     node scripts/seed-initial-menu.mjs --execute
//   Populate missing image_url values on existing products without overwriting custom URLs:
//     node scripts/seed-initial-menu.mjs --execute --update-missing-images
// ============================================================================

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const EXPECTED_PROJECT_REF = "znukpiauduahxrffsgdf";
const PRIMARY_OUTLET_ID = "00000000-0000-0000-0000-000000000001";

const args = new Set(process.argv.slice(2));
const isExecute = args.has("--execute");
const isDryRun = !isExecute || args.has("--dry-run");
const updateMissingImages = args.has("--update-missing-images");

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found. Cannot connect to Supabase.");
  }
  const content = fs.readFileSync(envPath, "utf8");
  const get = (key) => {
    const match = content.match(new RegExp(`^${key}=([^\\r\\n]+)`, "m"));
    return match ? match[1].trim().replace(/^['"]|['"]$/g, "") : "";
  };
  return {
    supabaseUrl: get("NEXT_PUBLIC_SUPABASE_URL"),
    serviceRoleKey: get("SUPABASE_SERVICE_ROLE_KEY"),
  };
}

function slugify(name) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Approved 20-product initial catalog across the 5 existing categories
const INITIAL_CATALOG = [
  // Category 1 — Classic Chicken
  {
    categorySlug: "classic-chicken",
    name: "The Classic",
    price: 99,
    isVeg: false,
    isSignature: true,
    displayOrder: 1,
    imageUrl: "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=800&q=80",
    description: "Crispy golden-fried chicken fillet layered with fresh lettuce and house burger sauce in a toasted bun.",
  },
  {
    categorySlug: "classic-chicken",
    name: "Spicy Chicken",
    price: 119,
    isVeg: false,
    isSignature: false,
    displayOrder: 2,
    imageUrl: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80",
    description: "Crunchy spiced chicken fillet topped with crisp greens and fiery diner-style sauce on a toasted bun.",
  },
  {
    categorySlug: "classic-chicken",
    name: "Double Trouble",
    price: 169,
    isVeg: false,
    isSignature: false,
    displayOrder: 3,
    imageUrl: "https://images.unsplash.com/photo-1565299507177-b0ac66763828?auto=format&fit=crop&w=800&q=80",
    description: "Two crispy chicken fillets stacked high with melted cheese, crisp lettuce, and signature burger sauce.",
  },

  // Category 2 — Chicken Smash
  {
    categorySlug: "chicken-smash",
    name: "Classic Chicken Smash",
    price: 149,
    isVeg: false,
    isSignature: true,
    displayOrder: 1,
    imageUrl: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80",
    description: "Flat-top seared smashed chicken patty with crisp seared edges, melted cheese, and classic diner sauce.",
  },
  {
    categorySlug: "chicken-smash",
    name: "BBQ Chicken Smash",
    price: 169,
    isVeg: false,
    isSignature: false,
    displayOrder: 2,
    imageUrl: "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=800&q=80",
    description: "Smashed chicken patty glazed in smoky barbecue sauce with melted cheese and crisp diner toppings.",
  },
  {
    categorySlug: "chicken-smash",
    name: "Chimichurri Chicken Smash",
    price: 179,
    isVeg: false,
    isSignature: false,
    displayOrder: 3,
    imageUrl: "https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=800&q=80",
    description: "Seared smashed chicken patty finished with vibrant herb chimichurri and melted cheese on a toasted bun.",
  },

  // Category 3 — Beef Smash
  {
    categorySlug: "beef-smash",
    name: "OG Beef Smash",
    price: 179,
    isVeg: false,
    isSignature: true,
    displayOrder: 1,
    imageUrl: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
    description: "Flat-top seared smashed beef patty with lace-crisp edges, melted cheese, pickles, and house sauce.",
  },
  {
    categorySlug: "beef-smash",
    name: "404 Beef Smash",
    price: 199,
    isVeg: false,
    isSignature: true,
    displayOrder: 2,
    imageUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80",
    description: "Our signature house-special smashed beef burger layered with melted cheese and 404.cafe house sauce.",
  },
  {
    categorySlug: "beef-smash",
    name: "BBQ Beef Smash",
    price: 199,
    isVeg: false,
    isSignature: false,
    displayOrder: 3,
    imageUrl: "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=800&q=80",
    description: "Crisp-edged smashed beef patty paired with smoky barbecue glaze and melted cheese in a toasted bun.",
  },
  {
    categorySlug: "beef-smash",
    name: "Chimichurri Beef Smash",
    price: 209,
    isVeg: false,
    isSignature: false,
    displayOrder: 4,
    imageUrl: "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=800&q=80",
    description: "Seared smashed beef patty topped with fresh herb chimichurri and melted cheese on a warm bun.",
  },
  {
    categorySlug: "beef-smash",
    name: "Jalapeño Beef Smash",
    price: 199,
    isVeg: false,
    isSignature: false,
    displayOrder: 5,
    imageUrl: "https://images.unsplash.com/photo-1586816001966-79b736744398?auto=format&fit=crop&w=800&q=80",
    description: "Flat-top smashed beef patty with zesty sliced jalapeños, melted cheese, and house burger sauce.",
  },
  {
    categorySlug: "beef-smash",
    name: "Mushroom Beef Smash",
    price: 219,
    isVeg: false,
    isSignature: false,
    displayOrder: 6,
    imageUrl: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=800&q=80",
    description: "Savory smashed beef patty topped with sautéed mushrooms, melted cheese, and creamy diner sauce.",
  },

  // Category 4 — Loaded Burgers
  {
    categorySlug: "loaded-burgers",
    name: "Chicken Sausage Burger",
    price: 179,
    isVeg: false,
    isSignature: false,
    displayOrder: 1,
    imageUrl: "https://images.unsplash.com/photo-1586816001966-79b736744398?auto=format&fit=crop&w=800&q=80",
    description: "Hearty burger loaded with seasoned chicken sausage, melted cheese, and signature diner sauces.",
  },
  {
    categorySlug: "loaded-burgers",
    name: "Jawbreaker",
    price: 249,
    isVeg: false,
    isSignature: true,
    displayOrder: 2,
    imageUrl: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=800&q=80",
    description: "Tall, heavily stacked burger built with layered patties, melted cheese, and bold house sauces.",
  },
  {
    categorySlug: "loaded-burgers",
    name: "Triple Jawbreaker",
    price: 329,
    isVeg: false,
    isSignature: true,
    displayOrder: 3,
    imageUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80",
    description: "Our biggest triple-stacked loaded burger with extra melted cheese and signature diner toppings.",
  },

  // Category 5 — Drinks
  {
    categorySlug: "drinks",
    name: "Classic Mint Mojito",
    price: 79,
    isVeg: true,
    isSignature: false,
    displayOrder: 1,
    imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80",
    description: "Chilled sparkling refresher muddled with fresh garden mint and zesty lime.",
  },
  {
    categorySlug: "drinks",
    name: "Blue Lagoon Mojito",
    price: 89,
    isVeg: true,
    isSignature: false,
    displayOrder: 2,
    imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80",
    description: "Vibrant citrus-mint sparkling cooler with crisp blue curaçao flavor served ice cold.",
  },
  {
    categorySlug: "drinks",
    name: "Strawberry Mojito",
    price: 89,
    isVeg: true,
    isSignature: false,
    displayOrder: 3,
    imageUrl: "https://images.unsplash.com/photo-1536935338788-846bb9981813?auto=format&fit=crop&w=800&q=80",
    description: "Sweet strawberry-infused sparkling cooler balanced with fresh mint and lime.",
  },
  {
    categorySlug: "drinks",
    name: "Green Apple Mojito",
    price: 89,
    isVeg: true,
    isSignature: false,
    displayOrder: 4,
    imageUrl: "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80",
    description: "Crisp tangy green apple sparkling refresher finished with cool mint and lime.",
  },
  {
    categorySlug: "drinks",
    name: "Passion Fruit Mojito",
    price: 99,
    isVeg: true,
    isSignature: true,
    displayOrder: 5,
    imageUrl: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80",
    description: "Tropical passion fruit sparkling cooler blended with fresh mint and citrus.",
  },
];

async function main() {
  const { supabaseUrl, serviceRoleKey } = loadEnvLocal();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }

  if (!supabaseUrl.includes(EXPECTED_PROJECT_REF)) {
    throw new Error(
      `Supabase URL mismatch! Expected project ref "${EXPECTED_PROJECT_REF}", got "${supabaseUrl}". Aborting.`
    );
  }

  console.log(`\n=== 404.cafe Initial Menu Seed (${isDryRun ? "DRY-RUN" : "LIVE EXECUTE"}) ===`);
  console.log(`Target Project Ref: ${EXPECTED_PROJECT_REF}`);
  console.log(`Target Outlet ID  : ${PRIMARY_OUTLET_ID}\n`);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Verify existing outlet
  const { data: outlet, error: outletErr } = await supabase
    .from("outlets")
    .select("id, name")
    .eq("id", PRIMARY_OUTLET_ID)
    .maybeSingle();

  if (outletErr || !outlet) {
    throw new Error(`Primary outlet ${PRIMARY_OUTLET_ID} not found: ${outletErr?.message || "missing"}`);
  }
  console.log(`Verified outlet: ${outlet.name}`);

  // 2. Fetch existing categories
  const { data: categories, error: catErr } = await supabase
    .from("categories")
    .select("id, name, slug, is_active")
    .eq("outlet_id", PRIMARY_OUTLET_ID);

  if (catErr || !categories) {
    throw new Error(`Failed to fetch categories: ${catErr?.message}`);
  }

  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  for (const item of INITIAL_CATALOG) {
    if (!categoryBySlug.has(item.categorySlug)) {
      throw new Error(`Required category slug "${item.categorySlug}" missing in database.`);
    }
  }
  console.log(`Verified ${categories.length} existing categories (0 duplicates created).\n`);

  // 3. Fetch existing products and variants
  const { data: existingProducts, error: prodErr } = await supabase
    .from("products")
    .select("id, name, slug, category_id, image_url, product_variants(id, name, price)")
    .eq("outlet_id", PRIMARY_OUTLET_ID);

  if (prodErr) {
    throw new Error(`Failed to fetch existing products: ${prodErr.message}`);
  }

  const existingBySlug = new Map((existingProducts || []).map((p) => [p.slug, p]));
  const existingByName = new Map((existingProducts || []).map((p) => [p.name.toLowerCase(), p]));

  const summary = {
    insertedProducts: [],
    insertedVariants: [],
    updatedImages: [],
    skippedProducts: [],
    conflicts: [],
  };

  for (const item of INITIAL_CATALOG) {
    const category = categoryBySlug.get(item.categorySlug);
    const slug = slugify(item.name);
    const bySlug = existingBySlug.get(slug);
    const byName = existingByName.get(item.name.toLowerCase());

    if (bySlug || byName) {
      const existing = bySlug || byName;
      if (existing.category_id !== category.id) {
        summary.conflicts.push({
          name: item.name,
          slug,
          reason: `Exists in another category (${existing.category_id})`,
        });
      }

      if (updateMissingImages && !existing.image_url && item.imageUrl) {
        if (!isDryRun) {
          const { error: imgErr } = await supabase
            .from("products")
            .update({ image_url: item.imageUrl, updated_at: new Date().toISOString() })
            .eq("id", existing.id);
          if (imgErr) throw new Error(`Image update failed for ${item.name}: ${imgErr.message}`);
        }
        summary.updatedImages.push(`${item.name} -> ${item.imageUrl}`);
      }

      const existingVariants = existing.product_variants || [];
      const hasRegular = existingVariants.some((v) => v.name.toLowerCase() === "regular");

      if (!hasRegular) {
        if (!isDryRun) {
          const { error: varErr } = await supabase.from("product_variants").insert({
            product_id: existing.id,
            name: "Regular",
            price: item.price,
            is_default: true,
            is_active: true,
            display_order: 1,
          });
          if (varErr) throw new Error(`Variant insert failed for ${item.name}: ${varErr.message}`);
        }
        summary.insertedVariants.push(`${item.name} (Regular: ₹${item.price})`);
      } else {
        summary.skippedProducts.push(`${item.name} (preserved existing record)`);
      }
      continue;
    }

    if (!isDryRun) {
      const { data: insertedProd, error: insertProdErr } = await supabase
        .from("products")
        .insert({
          outlet_id: PRIMARY_OUTLET_ID,
          category_id: category.id,
          name: item.name,
          slug,
          description: item.description,
          image_url: item.imageUrl || null,
          is_veg: item.isVeg,
          is_active: true,
          is_signature: item.isSignature,
          preparation_time_minutes: item.categorySlug === "drinks" ? 5 : 15,
          display_order: item.displayOrder,
        })
        .select("id")
        .single();

      if (insertProdErr || !insertedProd) {
        throw new Error(`Product insert failed for ${item.name}: ${insertProdErr?.message}`);
      }

      const { error: insertVarErr } = await supabase.from("product_variants").insert({
        product_id: insertedProd.id,
        name: "Regular",
        price: item.price,
        is_default: true,
        is_active: true,
        display_order: 1,
      });

      if (insertVarErr) {
        throw new Error(`Variant insert failed for ${item.name}: ${insertVarErr.message}`);
      }
    }

    summary.insertedProducts.push(`${item.name} [${item.categorySlug}] — ₹${item.price}`);
  }

  console.log("--- Summary ---");
  console.log(`Products to insert / inserted : ${summary.insertedProducts.length}`);
  console.log(`Variants added to existing    : ${summary.insertedVariants.length}`);
  console.log(`Missing image_urls populated  : ${summary.updatedImages.length}`);
  console.log(`Existing products skipped     : ${summary.skippedProducts.length}`);
  console.log(`Conflicts                     : ${summary.conflicts.length}`);

  if (summary.updatedImages.length > 0) {
    console.log("\nUpdated Missing Images:");
    for (const line of summary.updatedImages) console.log(`  * ${line}`);
  }
  if (summary.conflicts.length > 0) {
    console.log("\nConflicts:");
    console.log(JSON.stringify(summary.conflicts, null, 2));
  }

  console.log(`\nCompleted in ${isDryRun ? "DRY-RUN (no database writes)" : "EXECUTE"} mode.\n`);
}

main().catch((err) => {
  console.error("Seed script failed:", err.message);
  process.exit(1);
});

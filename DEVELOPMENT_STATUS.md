# 404.cafe — Development Roadmap & Implementation Status

This document tracks the progress of the setup, architecture, and the 12 implementation stages for **404.cafe**. Every stage must satisfy all its acceptance criteria and verification gates before being marked complete.

**Current Overall Status:** Stage 1 Foundation & Design System Completed; Stage 2 Database & Authentication Completed; Stage 3 Customer Homepage & Menu Completed; Stage 4 Product Customisation & Cart Completed; Stage 5A Checkout Foundation Completed; Stage 5B Cashfree Payment Gateway Integration Completed; Stage 6 Order Tracking Completed; Stage 7 Kitchen Dashboard Completed; Stage 8 Inventory & Stock Management Completed; Stage 9 Admin Panel & Menu Management Completed; Stage 10 Expenses, Sales & Analytics Completed; Stage 11 Complete System Integration & UI Refinement Completed; Supabase Cloud Database Connected & Initialized; Stage 12 Pending.

---

## Setup & Architecture Phase (Prompt 0)
- [x] Master Project Specification created ([PROJECT_SPEC.md](file:///Users/udhaykrishna/Documents/404/PROJECT_SPEC.md)) (`COMPLETED`)
- [x] AI Agent Working Rules and Commandments established ([AGENTS.md](file:///Users/udhaykrishna/Documents/404/AGENTS.md)) (`COMPLETED`)
- [x] Database Architecture & Schema designed ([DATABASE_SCHEMA.md](file:///Users/udhaykrishna/Documents/404/DATABASE_SCHEMA.md)) (`COMPLETED`)
- [x] Environment & External Services Guide documented ([ENV_SETUP.md](file:///Users/udhaykrishna/Documents/404/ENV_SETUP.md)) (`COMPLETED`)
- [x] Environment Variables Template created ([.env.example](file:///Users/udhaykrishna/Documents/404/.env.example)) (`COMPLETED`)
- [x] Git Repository Initialized on `main` branch with Remote Origin configured (`COMPLETED`)
- [x] `.gitignore` verified to exclude `.env.local` and secret files (`COMPLETED`)
- [x] Tax Configuration decoupled from prices, made configurable via admin, and disabled by default (`COMPLETED`)
- [x] Packaging Fee made optional, configurable, and disabled by default (`COMPLETED`)
- [x] Customer Authentication clarified: frictionless guest checkout with zero mandatory registration, OTP, or email verification (`COMPLETED`)
- [x] All documentation synchronized and verified for cross-consistency (`COMPLETED`)

---

## Application Implementation Stages (Stages 1 – 12)
> [!IMPORTANT]
> **Stage 1 (Project Foundation & Design System) has been approved and completed.**
> **Stage 2 (Database & Authentication) has been audited and completed.**
> **Stage 3 (Customer Homepage & Menu) has been approved and completed.**
> **Stage 4 (Product Customisation & Cart) has been completed and audited.**
> **Stage 5A (Checkout Foundation & Server-Side Cart Validation) has been completed and audited.**
> **Stage 5B (Cashfree Payment Gateway & Webhook Verification) has been completed and audited.**
> **Stage 6 (Order Processing & Customer Tracking) has been completed and audited.**
> **Stage 7 (Kitchen Dashboard) has been completed and audited.**
> **Stage 8 (Inventory & Stock Management) has been completed and audited.**
> **Stage 9 (Admin Panel & Menu Management) has been audited and completed.**
> **Stage 10 (Expenses, Sales & Analytics) has been completed and audited.**
> **Stage 11 (Complete System Integration & UI Refinement) is completed and awaiting user review & approval.**
> Stage 12 remains strictly PENDING.

- [x] **Stage 1: Project Foundation & Design System** (`COMPLETED`)
- [x] **Stage 2: Database & Authentication** (`COMPLETED`)
- [x] **Stage 3: Customer Homepage & Menu** (`COMPLETED`)
- [x] **Stage 4: Product Customisation & Cart** (`COMPLETED`)
- [x] **Stage 5: Checkout & Cashfree Payments**
  - [x] **Stage 5A: Checkout Foundation & Server-Side Cart Validation** (`COMPLETED - AUDITED`)
  - [x] **Stage 5B: Cashfree Payment Gateway & Webhook Verification** (`COMPLETED - AUDITED`)
- [x] **Stage 6: Order Processing & Customer Tracking** (`COMPLETED - AUDITED`)
- [x] **Stage 7: Kitchen Dashboard** (`COMPLETED - AUDITED`)
- [x] **Stage 8: Inventory & Stock Management** (`COMPLETED - AUDITED`)
- [x] **Stage 9: Admin Panel & Menu Management** (`COMPLETED`)
- [x] **Stage 10: Expenses, Sales & Analytics** (`COMPLETED - AUDITED`)
- [x] **Stage 11: Complete System Integration & UI Refinement** (`COMPLETED - AWAITING USER REVIEW & APPROVAL`)
- [ ] **Stage 12: Security, Testing & Production Readiness** (`PENDING`)

---

## Detailed Stage Breakdowns

### Stage 1: Project Foundation & Design System
- **Status:** `COMPLETED`
- **Objective:** Initialize the Next.js TypeScript application, configure Tailwind CSS with the retro American diner aesthetic, set up `shadcn/ui` primitives, and establish the shared layout and font system conforming strictly to the approved visual reference images.
- **Tasks:**
  - [x] Initialize Next.js (App Router, TypeScript, ESLint, Tailwind CSS).
  - [x] Configure Tailwind theme variables (Warm cream `#FDF8F0`, Burgundy `#8B1E1E`, Espresso `#2A1A17`, Mustard `#D97706`).
  - [x] Integrate `Pacifico` vintage cursive script font (`--font-script`) alongside serif display and sans body fonts.
  - [x] Build 3D scalloped red & cream striped vintage diner awning (`DinerAwning.tsx`).
  - [x] Build dual-row red & cream checkerboard divider strips (`CheckerboardStrip.tsx`).
  - [x] Build vintage script logo (`404.cafe ✦`) with uppercase tagline (`BrandLogo.tsx`).
  - [x] Redesign customer homepage matching Image 1: slanted script headline ("Burgers Done Right."), hero burger on metal tray with checkerboard liner, 4-step vintage info strip, "Our Menu" stitched pill divider, and wide horizontal photographic category cards.
  - [x] Redesign category pages matching Image 2: category hero banner with line art icon, cursive title with swoosh underline, steaming burger visual, warm cream product cards with burgundy borders, clean red prices, and Single / Double toggle pills.
  - [x] Harmonize product details, shopping cart, guest checkout, and order tracking pages with retro diner parchment styling.
  - [x] Verify zero unapproved menu items (no milkshakes, clear `[Placeholder]` labels).
  - [x] Install and configure `shadcn/ui` components (Button with Radix Slot, Card, Badge, Input, Separator).
  - [x] Configure Lucide React icons.
  - [x] Establish global layout templates for Customer, Admin, and Kitchen views.
  - [x] Implement all 17 foundational routes across Customer, Admin, and Kitchen modules.
- **Verification Gate:** Next.js builds cleanly (`npm run build` - 17/17 pages static/dynamic), TypeScript passes (`tsc --noEmit`), ESLint reports 0 warnings/errors, and visual layout strictly aligns with approved diner references.

---

### Stage 2: Database & Authentication
- **Status:** `COMPLETED (Audited & Awaiting User Review & Approval)`
- **Objective:** Provision the Supabase PostgreSQL database foundation, apply complete schema migrations with 21 tables (including `order_token_sequences`) and 6 custom enums, enable hardened Row-Level Security (RLS) on all tables, install atomic deadlock-safe & idempotent row-locking stored procedures (RPCs), generate complete TypeScript database types, and establish Next.js App Router authentication infrastructure with RBAC middleware, server guards, and staff login.
- **Tasks:**
  - [x] Install Supabase packages (`@supabase/supabase-js`, `@supabase/ssr`).
  - [x] Author Migration 1 (`supabase/migrations/20260218000001_core_schema.sql`): 6 custom enums (`user_role`, `inventory_movement_type`, `order_status`, `order_fulfillment_type`, `payment_gateway_status`, `expense_category`) and core tables with primary/foreign keys, unique constraints, `tracking_token UUID` on orders, `order_token_sequences`, and B-tree indexes.
  - [x] Author Migration 2 (`supabase/migrations/20260218000002_functions_and_triggers.sql`): Automated `updated_at` triggers across mutable tables, secure auth user sync trigger `fn_handle_new_user` (preventing self-assignment of staff roles), `trg_prevent_role_escalation` trigger, daily order token generator `fn_generate_daily_order_token` (concurrency-safe atomic daily reset handling >99 orders), deadlock-safe & idempotent inventory RPCs (`fn_reserve_inventory_for_order`, `fn_commit_stock_consumption`, `fn_release_stock_reservation`), and secure customer tracking RPC `fn_get_order_by_tracking_token`.
  - [x] Author Migration 3 (`supabase/migrations/20260218000003_row_level_security.sql`): Enable hardened RLS across all tables with helper functions (`get_auth_role()`, `get_auth_outlet_id()`, `is_staff()`) with explicit `search_path`, eliminating guest order leaks, ensuring public menu read, guest order creation, and strict staff RBAC permissions.
  - [x] Author Migration 4 (`supabase/migrations/20260218000004_seed_initial_data.sql`): Seed deterministic primary outlet (`00000000-0000-0000-0000-000000000001`), default `store_settings` (tax disabled, packaging disabled), and 5 approved menu categories (`classic-chicken`, `chicken-smash`, `beef-smash`, `loaded-burgers`, `drinks`) with valid foreign keys.
  - [x] Generate comprehensive TypeScript database definitions ([types/database.ts](file:///Users/udhaykrishna/Documents/404/types/database.ts)).
  - [x] Implement Supabase client utilities: Browser client ([lib/supabase/client.ts](file:///Users/udhaykrishna/Documents/404/lib/supabase/client.ts)), Server client with Next.js 15 async cookies ([lib/supabase/server.ts](file:///Users/udhaykrishna/Documents/404/lib/supabase/server.ts)), Service Role admin client ([lib/supabase/admin.ts](file:///Users/udhaykrishna/Documents/404/lib/supabase/admin.ts)), and server authorization guard ([lib/supabase/auth-guard.ts](file:///Users/udhaykrishna/Documents/404/lib/supabase/auth-guard.ts)).
  - [x] Implement Next.js App Router Auth middleware session refresh & RBAC protection ([middleware.ts](file:///Users/udhaykrishna/Documents/404/middleware.ts), [lib/supabase/middleware.ts](file:///Users/udhaykrishna/Documents/404/lib/supabase/middleware.ts)).
  - [x] Implement Auth Server Actions ([actions/auth.ts](file:///Users/udhaykrishna/Documents/404/actions/auth.ts)): `signInWithPassword`, `signOutAction`, `getCurrentStaffUser`.
  - [x] Implement diner-themed staff login portal ([app/admin/login/page.tsx](file:///Users/udhaykrishna/Documents/404/app/admin/login/page.tsx)) and integrate sign-out buttons in Admin and Kitchen navigation headers.
  - [x] Complete comprehensive security & data-integrity audit across all 8 audit areas: guest checkout privacy, order tracking security, staff RBAC role elevation prevention, RLS policy audit, inventory concurrency & idempotency, foreign key integrity, migration validation against live PostgreSQL 17, and TypeScript verification.
- **Verification Gate:** SQL migrations executed and verified on clean PostgreSQL 17 test database with 0 errors; TypeScript compilation passes cleanly (`npx tsc --noEmit`); ESLint passes with 0 errors/warnings (`npm run lint`); Next.js production build compiles 18/18 routes including `/admin/login` and middleware (`npm run build`).

---

### Stage 3: Customer Homepage & Menu
- **Status:** `COMPLETED`
- **Objective:** Connect the customer-facing mobile-first homepage, full menu listing, dynamic category browsing, and product details to the Supabase database using a typed Server-Side Data Access Layer, while strictly preserving the approved retro American diner aesthetic, handling authentic database empty states, providing development preview modes, and adhering to strict product and pricing business rules (zero hallucinated products, no milkshakes, drinks limited strictly to approved mojitos/coolers).
- **Tasks:**
  - [x] Author typed server-side data access layer ([lib/data/menu.ts](file:///Users/udhaykrishna/Documents/404/lib/data/menu.ts)) using Supabase Server Client (`lib/supabase/server.ts`) with typed methods: `getActiveCategories()`, `getCategoryBySlug()`, `getProductsByCategorySlug()`, `getAllActiveProducts()`, `getProductBySlug()`, and `CATEGORY_ASSET_MAP`.
  - [x] Connect customer homepage ([app/(customer)/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/page.tsx)) as an async Server Component querying dynamic active categories from Supabase, featuring the slanted cursive hero ("Burgers Done Right."), metal burger tray visual, 4-step vintage info strip, "Our Menu" checkerboard divider, and wide category cards.
  - [x] Implement dynamic category pages ([app/(customer)/menu/[category]/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/menu/[category]/page.tsx)) with rich burgundy category hero banner ([components/customer/CategoryHeroBanner.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/CategoryHeroBanner.tsx)), minimalist line art silhouette, golden swoosh underline, dual-row checkerboard dividers, authentic empty state ("Selection Coming Soon"), and sample preview mode (`?preview=demo`).
  - [x] Implement full menu listing ([app/(customer)/menu/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/menu/page.tsx)) and client filter component ([components/customer/MenuListingClient.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/MenuListingClient.tsx)) with category filter pills ("All Items", "Classic Chicken", "Chicken Smash", "Beef Smash", "Loaded Burgers", "Drinks"), item counters, and empty state fallback.
  - [x] Implement database-driven product details page ([app/(customer)/product/[slug]/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/product/[slug]/page.tsx)) and interactive client component ([components/customer/ProductDetailsClient.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/ProductDetailsClient.tsx)) with portion/size variant selectors, free ingredient exclusions, paid add-on upgrades, prep time indicator, and live visual total.
  - [x] Implement retro diner loading skeleton ([app/(customer)/loading.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/loading.tsx)), grill flare-up error boundary ([app/(customer)/error.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/error.tsx)), and retro 404 page ([app/(customer)/not-found.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/not-found.tsx) & [app/not-found.tsx](file:///Users/udhaykrishna/Documents/404/app/not-found.tsx)).
  - [x] Enhance category card ([components/customer/CategoryCard.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/CategoryCard.tsx)) and product card ([components/customer/ProductCard.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/ProductCard.tsx)) to handle missing image fallbacks, inactive/sold-out states, and variant price differentials (`Single` vs `Double +₹X`).
  - [x] Enforce business guardrails: zero invented products, zero fake prices in the database, no unapproved milkshakes, and graceful separation between live database state and sample layout previews.
- **Verification Gate:** `npx tsc --noEmit` passes with 0 errors; `npm run lint` reports 0 warnings/errors; `npm run build` compiles 17/17 routes with 0 errors; Next.js dev server runs locally at `http://localhost:3000` with 200 responses across all customer endpoints.

---

### Stage 4: Product Customisation & Cart
- **Status:** `COMPLETED (Awaiting User Review & Approval)`
- **Objective:** Develop the product customization interface (single/double selection, ingredient exclusions, paid add-ons) and full shopping cart state management with localStorage persistence and hydration safety.
- **Tasks:**
  - [x] Implement interactive product customisation on product details page ([components/customer/ProductDetailsClient.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/ProductDetailsClient.tsx)) with single vs. double patty selector.
  - [x] Render ingredient exclusion toggles with strikethrough styling (e.g. "No Pickles", "No Raw Onions").
  - [x] Render paid add-on checkboxes with live price updates (e.g. "Extra Cheddar Slice +₹30", "Sautéed Mushrooms +₹25").
  - [x] Special cooking notes field with character limiter (120 chars).
  - [x] Quantity stepper (minimum 1, prevents invalid zero/negative inputs).
  - [x] Precise price calculation: `(Variant Price + Add-on Prices) × Quantity`.
  - [x] Client-side Cart state ([lib/cart/cart-context.tsx](file:///Users/udhaykrishna/Documents/404/lib/cart/cart-context.tsx)) backed by `localStorage` (`404_cafe_guest_cart`) supporting item additions, quantity adjustments, modifier grouping, line item deduplication, and removal.
  - [x] Hydration-safe mount handling (`isLoaded`) and cross-tab storage synchronisation.
  - [x] Customer navigation headers ([components/customer/CustomerHeader.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/CustomerHeader.tsx)) and mobile bottom nav ([components/customer/CustomerBottomNav.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/CustomerBottomNav.tsx)) wired to live cart item count badges.
  - [x] Cart summary page ([app/(customer)/cart/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/cart/page.tsx)) displaying line items, itemized modifiers, quantity adjustment, line removal, clear cart, disabled tax & packaging notice, subtotal, and checkout navigation.
  - [x] Enforce demo preview isolation: demo preview items strictly blocked from cart insertion with disabled sample indicator.
  - [x] Automated test suite ([scripts/test-stage4-cart.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-stage4-cart.mjs)) verifying all 16 customisation and cart scenarios.
- **Verification Gate:** `scripts/test-stage4-cart.mjs` passes 16/16 scenarios; `npx tsc --noEmit` passes with 0 errors; `npm run lint` passes with 0 warnings/errors; `npm run build` passes with 0 errors.

---

### Stage 5: Checkout & Cashfree Payments

#### Stage 5A: Checkout Foundation & Server-Side Cart Validation
- **Status:** `COMPLETED (Awaiting User Review & Approval)`
- **Objective:** Build a complete customer checkout experience with frictionless guest information intake, live order itemization from cart state, store settings integration, float-safe integer-paise calculations, and independent server-side cart & price validation, while strictly isolating payment gateway integration until Stage 5B.
- **Tasks:**
  - [x] Define typed checkout contracts ([types/checkout.ts](file:///Users/udhaykrishna/Documents/404/types/checkout.ts)): `CheckoutCustomerInfo`, `CheckoutItemInput`, `CheckoutValidationRequest`, `ValidatedCustomisation`, `ValidatedQuoteItem`, `CheckoutQuote`, and `CheckoutValidationResponse`.
  - [x] Implement robust validation routines ([lib/validations/checkout.ts](file:///Users/udhaykrishna/Documents/404/lib/validations/checkout.ts)): Indian mobile number verification (`validateIndianPhoneNumber`), customer contact rules (`validateCustomerInfo`), and structural envelope checks (`validateCheckoutPayloadStructure`).
  - [x] Build core server-side cart validation engine ([lib/checkout/validation.ts](file:///Users/udhaykrishna/Documents/404/lib/checkout/validation.ts)): `validateCheckoutOrder` independently queries Supabase for products, portion variants, customisation groups, options, and store settings; strictly ignores client-submitted prices; rejects demo preview items (`demo-*`); and enforces float-safe monetary rounding.
  - [x] Build dynamic API Route Handler `POST /api/checkout/validate` ([app/api/checkout/validate/route.ts](file:///Users/udhaykrishna/Documents/404/app/api/checkout/validate/route.ts)) returning canonical quotes or structured field errors.
  - [x] Build interactive checkout interface ([components/customer/CheckoutClient.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/CheckoutClient.tsx)) featuring fulfillment selection (Takeaway vs. Dine-in), guest contact form with real-time inline field validation, dynamic order summary itemizing modifiers and badges, empty cart state, and verified intermediate confirmation modal.
  - [x] Connect checkout page ([app/(customer)/checkout/page.tsx](file:///Users/udhaykrishna/Documents/404/app/(customer)/checkout/page.tsx)) with proper SEO metadata and client component encapsulation.
  - [x] Implement comprehensive automated test suite ([scripts/test-stage5a-checkout.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-stage5a-checkout.mjs)) covering all 20 specified checkout foundation and price calculation scenarios.
  - [x] Capture visual regression screenshots across mobile (390px) and desktop (1440px) viewports verifying empty cart, active items, validation errors, filled inputs, and verified modal states.
- **Verification Gate:** `scripts/test-stage5a-checkout.mjs` passes all 20/20 scenarios; `scripts/test-stage4-cart.mjs` passes all 17/17 scenarios; `npx tsc --noEmit` passes with 0 errors; `npm run lint` passes with 0 warnings/errors; `npm run build` compiles 17/17 static/dynamic routes cleanly; all UI elements conform strictly to the retro diner aesthetic.

#### Stage 5B: Cashfree Payment Gateway & Webhook Verification
- **Status:** `COMPLETED (Atomic Webhook Transaction & Crash Recovery Audit Complete — Awaiting Final Approval)`
- **Objective:** Implement server-side Cashfree PG order generation, client SDK checkout session launch, inventory reservation confirmation, payment verification endpoint, return flow, cryptographic webhook signature verification, complete identifier mapping separation, multi-attempt payment lifecycle resilience, and atomic PostgreSQL webhook transactions with crash-recovery resilience.
- **Tasks & Architectural Deliverables:**
  - [x] Database Migration 00005 ([supabase/migrations/20260218000005_stage5b_payment_lifecycle.sql](file:///Users/udhaykrishna/Documents/404/supabase/migrations/20260218000005_stage5b_payment_lifecycle.sql)): Adds `payment_received_review_required` to `order_status` enum, adds `merchant_order_id VARCHAR(100) NOT NULL UNIQUE` to `payments`, decouples `cf_order_id` as nullable gateway identifier, creates relational `payment_attempts` table with `is_processed BOOLEAN NOT NULL DEFAULT FALSE` and `processed_at TIMESTAMPTZ` for atomic attempt completion tracking, and defines atomic row-locking procedure `fn_process_payment_webhook_atomic`.
  - [x] Atomic Database Transaction & Row-Level Locking (`fn_process_payment_webhook_atomic`): Encapsulates attempt deduplication, payment status update, inventory release detection, order status transition, stock commitment, notifications, audit logging, and completion tracking into a single PostgreSQL transaction with row locks (`FOR UPDATE`). Eliminates multi-roundtrip node crash inconsistencies.
  - [x] Separation of Deduplication from Completion: Payment-attempt record deduplication is strictly separated from business processing completion via `payment_attempts.is_processed`. Interrupted or crashed operations resume and heal missing state upon webhook retry rather than silently ignoring incomplete transitions.
  - [x] Late-Payment Success Exception Handling: Detects whether original inventory reservation was released (`reservation_release`). When late payment arrives after release, marks payment `SUCCESS`, transitions order to `payment_received_review_required` (never auto-places or cooks without stock), records alert in `notifications` for cafe owner, logs in `audit_logs`, and preserves payment metadata for refund workflows. Duplicate late webhooks are safely deduplicated.
  - [x] Complete 5-Identifier Lifecycle Mapping: Strictly differentiates internal order ID (`orders.id` UUID), merchant-supplied order reference (`merchant_order_id`), Cashfree-generated order ID (`cf_order_id`), Cashfree payment transaction ID (`cf_payment_id`), and internal payment record ID (`payments.id` UUID) across order creation, database insertion, webhook ingestion, customer redirect, and verification inquiry.
  - [x] Payment-Attempt vs. Order-Level State Machine: Separates individual payment attempt outcomes from overall order lifecycle. A failed or dropped attempt records the transaction in `payment_attempts` while `orders.status` remains `pending_payment` and inventory reservations remain held, allowing customers to retry. Stock consumption (`fn_commit_stock_consumption`) occurs exactly once upon verified payment; stock release (`fn_release_stock_reservation`) occurs exactly once only upon definitive order expiry or explicit cancellation.
  - [x] Webhook Signature Verification with Delayed Delivery Support ([lib/cashfree/verify.ts](file:///Users/udhaykrishna/Documents/404/lib/cashfree/verify.ts)): HMAC-SHA256 Base64 signature verification using constant-time equality check (`crypto.timingSafeEqual`). Eliminates artificial 10-minute expiry to permit Cashfree's documented 24-48 hour exponential retry schedule, enforces future timestamp clock-drift checks, and establishes database idempotency as the authoritative replay defense.
  - [x] Cashfree API Client Wrapper ([lib/cashfree/client.ts](file:///Users/udhaykrishna/Documents/404/lib/cashfree/client.ts), [lib/cashfree/types.ts](file:///Users/udhaykrishna/Documents/404/lib/cashfree/types.ts)): API version `2023-08-01`, strict server-only secret enforcement, standardized order creation, and `getCashfreeOrder` / `getCashfreeOrderPayments` utilizing `merchant_order_id`. Zero external network calls are performed within database transactions.
  - [x] Order Creation Route ([app/api/checkout/create-order/route.ts](file:///Users/udhaykrishna/Documents/404/app/api/checkout/create-order/route.ts)): Generates unique `merchantOrderId`, re-validates cart against canonical database in integer paise, reserves inventory via RPC `fn_reserve_inventory_for_order`, calls Cashfree `POST /orders`, and stores initial `payments` record. Idempotent requests reuse existing sessions without double-billing or double-reserving inventory.
  - [x] Signed Webhook Listener ([app/api/webhooks/cashfree/route.ts](file:///Users/udhaykrishna/Documents/404/app/api/webhooks/cashfree/route.ts)): Verifies HMAC-SHA256 signature in Node.js, parses payload, and delegates entire state machine to `fn_process_payment_webhook_atomic`. Handles all responses (`already_confirmed`, `confirmed`, `payment_received_review_required`, `attempt_recorded`, `unhandled_event`) with clean status mapping.
  - [x] Server-Side Payment Verification Endpoint ([app/api/checkout/verify/route.ts](file:///Users/udhaykrishna/Documents/404/app/api/checkout/verify/route.ts)): Verifies order state via server-to-server query to Cashfree, returns `PAID`, `REVIEW_REQUIRED`, `PENDING`, `ATTEMPT_FAILED` (with `canRetry: true`), or `EXPIRED`.
  - [x] Post-Payment Customer Interface ([components/customer/OrderConfirmedClient.tsx](file:///Users/udhaykrishna/Documents/404/components/customer/OrderConfirmedClient.tsx)): Displays verified pickup token and receipt summary on `PAID`, reassuring staff review banner on `REVIEW_REQUIRED`, retry guidance and button on `ATTEMPT_FAILED` / `USER_DROPPED` while preserving cart, and terminal expiration notices on `EXPIRED`.
  - [x] Comprehensive Test Suite ([scripts/test-stage5b-cashfree.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-stage5b-cashfree.mjs)): 35 integration scenarios covering identifier mapping, all 8 payment-attempt lifecycle scenarios, atomic attempt deduplication, concurrent webhooks, Cashfree v2023-08-01 order statuses, the 5 inventory state transitions, delayed webhook retries, security boundaries, and all 6 crash-recovery failure boundaries.
  - [x] Real PostgreSQL 17 Transactional Test Suite ([scripts/test-stage5b-pg-integration.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-stage5b-pg-integration.mjs)): 10/10 test cases verified on live isolated PostgreSQL 17 database instance covering normal success, duplicate success, uncompleted attempts, failed-to-success retries, monotonic state guards, late payments, concurrent execution, and transactional rollback across injected failures in stock commitment, notifications, and audit logging.
- **Production-Readiness Dependency — Scheduled Expiry Reconciliation Worker:**
  - *Dependency:* Cashfree Payment Gateway v2023-08-01 does **not** emit webhooks for order session expirations (webhooks notify payment attempts, not passive session timeout).
  - *Required Scope:* An automated worker (cron job or edge worker) is mandatory prior to live production deployment.
  - *Target Orders:* `orders.status = 'pending_payment'` created > 15 minutes ago.
  - *Verification Protocol:* Query `GET /orders/{order_id}` and `GET /orders/{order_id}/payments` server-to-server.
  - *Safe Release Action:* If order is `EXPIRED` or `TERMINATED` with zero successful payments, set `orders.status = 'cancelled'`, `payments.payment_status = 'CANCELLED'`, and execute `fn_release_stock_reservation`.
  - *Late Payment Exception Guard:* If a payment arrives after release, `fn_process_payment_webhook_atomic` catches the released state and transitions the order to `payment_received_review_required` with zero false stock consumption.
- **Verification Gate:**
  - `node scripts/test-stage5b-pg-integration.mjs`: 10/10 real PostgreSQL 17 test cases PASS.
  - `node scripts/test-stage5b-cashfree.mjs`: 35/35 scenarios PASS.
  - `node scripts/test-stage5a-checkout.mjs`: 32/32 scenarios PASS.
  - `node scripts/test-stage4-cart.mjs`: 17/17 scenarios PASS.
  - `npx tsc --noEmit`: 0 errors.
  - `npm run lint`: 0 errors / 0 warnings.
  - `npm run build`: 18/18 static and dynamic routes compile successfully.

---

### Stage 6: Order Processing & Customer Tracking
- **Status:** `COMPLETED`
- **Objective:** Build post-payment confirmation screen and live real-time order tracking interface for customers.
- **Tasks:**
  - [x] Create order confirmation screen displaying unique order token (`#A-01`), vector QR code, and itemized receipt breakdown.
  - [x] Build live order tracker page (`/track/[token]`) with real-time status stepper (Placed -> Accepted -> Preparing -> Ready -> Completed).
  - [x] Authoritative guest order tracking powered by secure server-side polling (9s interval, auto-halting on terminal states) querying unguessable 128-bit tracking UUID.
  - [x] Estimated wait-time calculation dynamically derived strictly from database timestamps (`estimated_ready_at`) or BOM recipe estimates (`estimated_prep_time_minutes`), with zero fabricated numerical wait times.
  - [x] Order lookup modal on homepage and bottom nav allowing customers to track past orders via dual-factor verification (Token + Phone) and 1-click device recent order storage.
- **Implementation Deliverables:**
  - [x] **Database Migration 00006** (`supabase/migrations/20260218000006_stage6_order_tracking.sql`):
    - Added progression timestamps: `placed_at`, `accepted_at`, `prep_started_at`, `ready_at`.
    - Installed automated trigger `trg_order_status_timestamps` with function `fn_order_status_timestamps`.
    - Enhanced `fn_get_order_by_tracking_token(UUID)` RPC returning full receipt snapshot, line items, timestamps, tax/packaging metadata, notes, and payment status while strictly excluding customer phone and address to preserve customer privacy.
    - Added dual-factor lookup RPC `fn_lookup_order_tracking_token` with token and phone normalization, returning strictly the unguessable `tracking_token` UUID (zero customer data leakage).
    - Added `orders` to `supabase_realtime` publication (utilized by authenticated kitchen staff interfaces; anonymous guest tracking isolated to secure polling).
  - [x] **Database Migration 00007** (`supabase/migrations/20260218000007_stage6_security_hardening.sql`):
    - Created `order_lookup_attempts` table tracking SHA-256 hashed client IP and phone records.
    - Enforced persistent database-level IP rate limiting (15 failed attempts per 15 minutes) to protect against automated token enumeration while eliminating victim phone number Denial-of-Service lockouts.
    - Revoked execute permissions on `fn_lookup_order_tracking_token` from `PUBLIC`, `anon`, and `authenticated`; granted execute exclusively to `service_role`.
  - [x] **Zero-Dependency SVG QR Code Generator** (`lib/utils/qrcode.ts`):
    - Pure TypeScript implementation of ISO/IEC 18004 QR Code standard (Byte mode, Error correction M, Reed-Solomon Galois Field $GF(2^8)$ polynomials, dynamic 8-mask penalty scoring, format information BCH division, standard 4-module quiet zone).
    - Verified with 100% decoding accuracy via independent computer-vision ground truth (`cv2.QRCodeDetector()`).
    - Adheres strictly to Commandment 12 with 0 new dependencies; outputs clean scalable vector SVG in retro diner burgundy (`#8B1E1E`).
  - [x] **Enhanced Server-Side Verification Endpoint** (`app/api/checkout/verify/route.ts`):
    - Returns authoritative itemized receipt breakdown snapshot via `fn_get_order_by_tracking_token` upon payment confirmation.
  - [x] **Customer Order Confirmation Screen** (`app/(customer)/order-confirmed/page.tsx` & `OrderConfirmedClient.tsx`):
    - Displays prominent daily pickup token (`#A-01`), vector QR code encoding the unguessable tracking URL, and itemized receipt summary (items, variants, customizations, subtotal, tax %, packaging fee, total, order type).
    - Saves recent order to `localStorage` (`404_cafe_recent_orders`) for 1-click past order access.
    - Direct "Track Live Order" link to `/track/[token]`.
    - Resilient state handling for `PAID`, `REVIEW_REQUIRED`, `PENDING`, `ATTEMPT_FAILED`, `USER_DROPPED`, `EXPIRED`.
  - [x] **Live Order Tracker Screen** (`app/(customer)/track/[token]/page.tsx` & `OrderTrackerClient.tsx`):
    - 5-stage status stepper (`Placed` -> `Accepted` -> `Preparing` -> `Ready` -> `Completed`) with individual milestone timestamps.
    - Wait-time estimation derived strictly from verified database ready times or recipe metadata; zero fabricated countdowns.
    - Live server-side polling every 9 seconds, auto-stopping upon terminal states (`completed`, `cancelled`).
    - Itemized receipt accordion and exceptional state handling (`payment_received_review_required`, `cancelled`).
  - [x] **Past Order Lookup Interface** (`components/customer/PastOrderLookupModal.tsx`, `PastOrderLookupClient.tsx`, `HomepageTrackBanner.tsx`, `/track` route):
    - Integrated banner on Homepage and "Track" link in `CustomerBottomNav`.
    - Dual-factor lookup (Order Token + 10-digit Phone) querying `fn_lookup_order_tracking_token` via server-side service role.
    - Server-side in-memory sliding window IP rate limiting + database-level persistent IP attempt tracking.
    - 1-click tracking for recent orders stored on device in `localStorage`.
    - Direct UUID / tracking link input tab.
- **Verification Gate:**
  - Automated Stage 6 Test Suite (`scripts/test-stage6-tracking.mjs`): 83/83 tests passing.
  - Full Regressions: Stage 5B Cashfree (35/35), Stage 5B PG Integration (10/10), Stage 5A Checkout (32/32), Stage 4 Cart (17/17).
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Production build: `npm run build` passing with all 19 routes generated cleanly.
  - Zero git commits or pushes created.

---

### Stage 7: Kitchen Dashboard
- **Status:** `COMPLETED (Awaiting Final Human Sign-off)`
- **Objective:** Create the tactile, tablet-optimized operational dashboard for kitchen staff to view tickets, customisations, timers, and manage fulfillment.
- **Completed Deliverables:**
  - [x] **High-Contrast Tactile Kitchen Kanban Board** (`app/kitchen/page.tsx`, `components/kitchen/KitchenBoardClient.tsx`):
    - 4 operational prep columns: `1. Incoming / New` (awaiting acceptance), `2. Queued for Grill` (ready to prep), `3. On Flat-Top` (cooking & assembling), and `4. Counter Callout` (ready for pickup).
    - Dedicated `Completed Today` drawer/view with search bar, customer name, completion timestamps, and item snapshots for dispute resolution.
    - Responsive tactile layouts optimized for 10-inch prep tablets (iPad 10.2", Samsung Tab A 10.5"), desktop monitors (1440px), and mobile devices (390px).
  - [x] **Tactile Ticket Cards & Modifier Formatting** (`components/kitchen/KitchenOrderCard.tsx`, `lib/kitchen/modifiers.ts`):
    - Prominent daily pickup token (`#A-101`) in massive 28px diner font.
    - Fulfillment badge: `Takeaway` vs `Dine-in`.
    - Live elapsed timer with dynamic color-coding for Flat-Top orders: Green (normal on track), Amber (within 3m of target), and pulsing Red (`LATE`) when exceeding estimated preparation target.
    - High-visibility cooking instruction callout box (amber with warning icon).
    - Standardized modifier formatting: red strikethrough badges for exclusions (`<s>NO PICKLES</s>`, `<s>NO RAW ONIONS</s>`) and golden badges for paid add-ons (`[+ EXTRA CHEDDAR SLICE]`, `[+ CRISPY BACON]`).
  - [x] **Strict Server-Side State Machine & Authorization** (`app/api/kitchen/orders/[id]/status/route.ts`, `lib/kitchen/status-machine.ts`, `lib/kitchen/auth.ts`):
    - RBAC enforcement: caller must possess verified staff role (`owner`, `manager`, `kitchen_staff`); customers (403) and anonymous callers (401) strictly rejected.
    - Valid sequential status progression: `placed` -> `accepted` -> `preparing` -> `ready` -> `completed`.
    - Rejects invalid/out-of-sequence transitions (e.g. `placed` -> `ready`, `ready` -> `placed`, `completed` -> `preparing`).
    - Milestone timestamps automatically recorded by database trigger `trg_order_status_timestamps` (`placed_at`, `accepted_at`, `prep_started_at`, `ready_at`, `completed_at`, `cancelled_at`) and preserved immutably.
  - [x] **Payment & Order Eligibility Safeguards**:
    - Unpaid orders (`pending_payment`) and cancelled orders are strictly excluded from the active kitchen board.
    - Delayed payments held under `payment_received_review_required` are isolated from the normal kitchen queue for manager resolution.
    - Only server-confirmed eligible orders (`placed`, `accepted`, `preparing`, `ready`) are actionable.
  - [x] **Kitchen Rush Mode & Wait Time Controls** (`components/kitchen/KitchenRushModal.tsx`, `app/api/kitchen/settings/route.ts`):
    - Head cook controls to pause incoming online orders for 15, 30, 60 minutes, or indefinitely with broadcast reason.
    - One-tap prep buffer adjustments (+5m, +10m, +15m) that immediately update customer checkout estimates.
    - Safe non-financial store settings updates fully compatible with database trigger `trg_protect_store_settings`.
  - [x] **Zero-Dependency Web Audio API Synthesizer** (`lib/kitchen/audio.ts`):
    - Pure TypeScript audio synthesis: two-tone diner bell chime (D5 587.33 Hz -> A5 880.00 Hz) with exponential decay envelope.
    - Zero external MP3/WAV file dependencies, zero network requests, zero bundle overhead.
    - User interaction unlock gate complying with modern browser autoplay security policies, with mute/unmute toggle.
  - [x] **Supabase Realtime Synchronization with Resilient Fallback Polling**:
    - Realtime WebSocket subscription on `orders` table filtered by `outlet_id`.
    - Authoritative re-fetch pattern: WebSocket events trigger clean server re-fetch without trusting client-side raw payloads.
    - Deduplication: sound chime fires only on genuine newly arrived `placed` orders.
    - 8-second defensive polling fallback ensuring continuous synchronization even if WebSocket disconnects.
- **Verification Gate:**
  - Database Migration: `20260218000008_stage7_kitchen_dashboard.sql` verified against clean database with sequential 000001-000008 migrations.
  - Automated Stage 7 Test Suite (`scripts/test-stage7-kitchen.mjs`): 77/77 tests passing.
  - Full Project Regressions: Stage 6 Tracking (83/83), Stage 5B Cashfree (35/35), Stage 5B PG Integration (10/10), Stage 5A Checkout (32/32), Stage 4 Cart (17/17) — 254/254 total tests passing.
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Production build: `npm run build` passing with all 20 routes generated cleanly.
  - Visual verification: 6 high-resolution screenshots captured across Desktop (1440px), Tablet Landscape (1024px), Tablet Portrait (768px), Mobile (390px), Rush Modal, and Completed Orders.
  - Zero git commits or pushes created.

---

### Stage 8: Inventory & Stock Management
- **Status:** `COMPLETED (Awaiting User Review & Approval)`
- **Objective:** Implement the recipe-based inventory system, stock levels, restocking receipts, adjustments, wastage logging, and checkout reservations.
- **Completed Deliverables:**
  - [x] **Database Schema & Atomic Mutators** (`supabase/migrations/20260218000009_stage8_inventory_management.sql`):
    - Added database constraints on `ingredients` (`chk_ingredient_unit`, `chk_ingredient_cost`, `chk_ingredient_threshold`).
    - Added database constraints on `daily_inventory` (`chk_daily_opening_stock`, `chk_daily_received_stock`, `chk_daily_reserved_stock`, `chk_daily_consumed_stock`, `chk_daily_wasted_stock`, `chk_daily_on_hand_non_negative`).
    - Query performance indexes: `idx_inventory_movements_outlet_created`, `idx_inventory_movements_ingredient_type`, `idx_daily_inventory_outlet_date_desc`.
    - `fn_ensure_daily_inventory`: Ensures daily records exist and automatically carries forward previous day's net ending stock as today's `opening_stock`.
    - `fn_record_stock_receipt`: Atomic restocking procedure with row-level locks and `inventory_movements` receipt audit records.
    - `fn_record_stock_adjustment`: Atomic adjustment procedure enforcing non-negative on-hand and available balances.
    - `fn_record_stock_wastage`: Atomic wastage logging with reserved-stock protection strictly prohibiting deduction of stock reserved for active orders.
  - [x] **TypeScript Types & Services Layer** (`types/inventory.ts`, `lib/inventory/db-service.ts`, `lib/inventory/auth.ts`):
    - Type definitions for `Ingredient`, `IngredientWithStock`, `IngredientUnit`, `StockStatus`, `InventorySummaryMetrics`, `InventoryMovementRecord`.
    - Complete data access layer supporting both Supabase SSR and local PostgreSQL test cluster with row-level locking.
    - Staff role verification guards enforcing management privileges (`owner`, `manager`) for modifications and staff privileges for wastage.
  - [x] **Secure REST API Route Handlers**:
    - `GET /api/inventory`: List ingredients with live on-hand, reserved, and available stock, search, filters, and summary metrics.
    - `POST /api/inventory/ingredients`: Create new ingredient with unit, cost, threshold, and optional initial stock.
    - `PATCH /api/inventory/ingredients/[id]`: Edit ingredient details and active status.
    - `POST /api/inventory/receipt`: Log received stock shipment with supplier reference.
    - `POST /api/inventory/adjust`: Manual physical count or delta stock adjustment with negative balance protection.
    - `POST /api/inventory/wastage`: Log damaged, spoiled, or spilled stock with mandatory reason codes.
    - `GET /api/inventory/movements`: Paginated, filterable immutable audit trail.
  - [x] **Interactive Responsive Inventory Dashboard Client** (`components/admin/inventory/InventoryDashboardClient.tsx`, `app/admin/inventory/page.tsx`):
    - 5 Executive KPI cards: Active Ingredients, In Stock, Low Stock Warnings, Out of Stock Alerts, Estimated Total Inventory Value.
    - Search by ingredient name or SKU, filter by status pill tabs (`All`, `In Stock`, `Low Stock`, `Out of Stock`, `Inactive`), and filter by unit.
    - Multi-column sortable inventory table (Desktop & Tablet) and touch-friendly card grid (Mobile 390px).
    - Status pills with automated state determination: `In Stock` (> threshold), `Low Stock` (<= threshold and > 0), `Out of Stock` (<= 0), `Inactive`.
  - [x] **Tactile Operational Modal Suite**:
    - `AddIngredientModal.tsx`: New ingredient creation with validated unit selector and cost/threshold bounds.
    - `EditIngredientModal.tsx`: Ingredient modification and active/inactive toggle.
    - `ReceiveStockModal.tsx`: Stock shipment intake with quantity, unit cost, PO reference, and delivery notes.
    - `AdjustStockModal.tsx`: Physical count audit or relative delta modes with live delta preview.
    - `LogWastageModal.tsx`: Wastage recording with incident category and active order reservation protection warning.
    - `StockHistoryModal.tsx`: Chronological immutable audit trail with movement type badges, reference links, and staff attribution.
  - [x] **Checkout Reservation & Payment Consumption Integration**:
    - Validated end-to-end integration with `fn_reserve_inventory_for_order` (holding ingredients on checkout placement).
    - Validated consumption commitment via `fn_commit_stock_consumption` (deducting physical stock upon payment).
    - Validated cancellation release via `fn_release_stock_reservation` (releasing held ingredients back to available stock).
- **Verification Gate:**
  - Automated Stage 8 Test Suite (`scripts/test-stage8-inventory.mjs`): 81/81 assertions passing (including cross-date midnight reservations, measurement unit immutability, audit trail immutability triggers, receipt/wastage idempotency, and RBAC API route security).
  - Full Project Regression across all 7 test suites: 335/335 total assertions passing (Stage 8 Inventory 81/81, Stage 7 Kitchen 77/77, Stage 6 Tracking 83/83, Stage 5B Cashfree 35/35, Stage 5B PG Integration 10/10, Stage 5A Checkout 32/32, Stage 4 Cart 17/17).
  - Clean scratch migration verification: all 9 database migrations (000001–000009) apply 100% cleanly from scratch with ON_ERROR_STOP=1.
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Production build: `npm run build` passing with all routes generated cleanly.
  - Visual verification: 6 high-resolution screenshots captured across Desktop (1440px), Tablet Landscape (1024px), Tablet Portrait (768px), Mobile (390px), Receive Stock Modal, and Adjust Stock Modal.
  - Zero git commits or pushes created.

---

### Stage 9: Admin Panel & Menu Management
- **Status:** `COMPLETED (Audited & Awaiting User Review & Approval)`
- **Objective:** Build a complete, functional Admin Panel and Menu Management module allowing the café owner and managers to manage categories, products, variants, customisations, operational availability, and pricing governance without manually editing database tables.
- **Tasks:**
  - [x] **Database Schema Migration & Constraints** (`supabase/migrations/20260218000010_stage9_menu_management.sql`):
    - Added `image_url TEXT` column to `categories` table.
    - Added check constraint `chk_customisation_groups_min_max CHECK (min_selection >= 0 AND max_selection >= min_selection)`.
    - Added price protection trigger `trg_protect_customisation_option_price` on `customisation_options` enforcing owner-only modification of `price_delta`.
    - Created performance B-tree indexes: `idx_products_outlet_order`, `idx_customisation_options_group_order`, `idx_product_variants_active`.
  - [x] **Audit Security Hardening Migration** (`supabase/migrations/20260218000011_stage9_audit_hardening.sql`):
    - Hardened `fn_protect_customisation_option_price` with `SECURITY DEFINER` and `search_path = public, pg_temp`, resolving schema permission issues under authenticated SSR sessions.
    - Extended `trg_protect_customisation_option_price` trigger to fire on `BEFORE INSERT OR UPDATE`, preventing managers from inserting customisation options with non-zero price delta.
    - Hardened `fn_protect_variant_price` and extended `trg_protect_variant_price` trigger to fire on `BEFORE INSERT OR UPDATE`, preventing managers from inserting product variants with non-zero price.
  - [x] **Variant Display Order & Price Protection Hardening** (`supabase/migrations/20260218000012_stage9_variant_display_order_and_price_hardening.sql`):
    - Added `display_order INT NOT NULL DEFAULT 0` column to `product_variants` (with index `idx_product_variants_display_order`), enabling ordered variant presentation and permitting manager display order adjustments.
    - Reaffirmed and hardened `fn_protect_variant_price` and `fn_protect_customisation_option_price` triggers to explicitly check `(TG_OP = 'INSERT' AND NEW.price > 0) OR (TG_OP = 'UPDATE' AND OLD.price IS DISTINCT FROM NEW.price)`. Non-owner updates to metadata (`name`, `is_active`, `display_order`) on existing priced variants or options are permitted without rejection when the price itself does not change.
    - Clean scratch migration verified: All 12 database migrations (`000001` through `000012`) apply 100% cleanly from scratch with `ON_ERROR_STOP=1`.
  - [x] **TypeScript Type Definitions & Service Layer**:
    - Created comprehensive menu admin types (`types/menu.ts`) for categories, products, variants, customisation groups, options, and mutations.
    - Updated `types/database.ts` with `image_url` on categories.
    - Built complete database service layer (`lib/menu/db-service.ts`) with dual execution support for Supabase SSR and local PostgreSQL.
    - Built role-based menu authorization helper (`lib/menu/auth.ts`) enforcing Owner price governance, Manager operational privileges, barring Kitchen Staff and Customers, and strictly ignoring `x-staff-role` header overrides in production.
  - [x] **Secure REST API Route Handlers**:
    - `GET /api/admin/menu/categories` & `POST /api/admin/menu/categories`: List and create categories.
    - `PATCH /api/admin/menu/categories/[id]` & `DELETE /api/admin/menu/categories/[id]`: Update, toggle visibility, and delete categories with dependent product foreign key protection.
    - `GET /api/admin/menu/products` & `POST /api/admin/menu/products`: List with filters (category, search, status) and create products with initial default variants (owner-only pricing).
    - `PATCH /api/admin/menu/products/[id]` & `DELETE /api/admin/menu/products/[id]`: Update product metadata and safe archival (soft-deactivates `is_active = false` when referenced in historical orders).
    - `POST /api/admin/menu/variants`: Create variants (owner-only financial pricing).
    - `PATCH /api/admin/menu/variants/[id]` & `DELETE /api/admin/menu/variants/[id]`: Update variants with owner-only price protection, and safe archival when referenced by historical orders/recipes.
    - `GET /api/admin/menu/customisations`: List all customisation groups and options.
    - `POST /api/admin/menu/customisations/groups` & `PATCH/DELETE /api/admin/menu/customisations/groups/[id]`: Manage groups with min/max selection constraints.
    - `POST /api/admin/menu/customisations/options` & `PATCH/DELETE /api/admin/menu/customisations/options/[id]`: Manage options with owner-only price delta governance.
  - [x] **Interactive Responsive Admin Menu UI** (`components/admin/menu/`, `app/admin/menu/page.tsx`):
    - `MenuManagementDashboard.tsx`: Central dashboard with 4 KPI cards (Active Products, Active Categories, Customisation Groups, Hidden/Sold Out Items), tabs navigation, and toast notifications.
    - **Production Role Indicator Isolation**: In production mode (`isProduction={true}`), the interactive role switcher is completely excluded, replaced by a clean read-only verified session badge (`Cafe Owner (Full Control)` or `Manager (Prices Protected)`). In development, the switcher is clearly labelled as a dev-test preview tool.
    - `ProductManagementTab.tsx`: Multi-filter products table (Category, Diet, Status, Search), variant pricing expansion, availability toggles, and edit/archive actions.
    - `CategoryManagementTab.tsx`: Category cards/table with order, image preview, product counts, visibility toggles, and edit/delete actions.
    - `CustomisationManagementTab.tsx`: Group cards with min/max selection rules, required badges, options sub-tables, and stock toggles.
    - Complete modal suite: `CategoryModal.tsx`, `ProductModal.tsx`, `VariantModal.tsx`, `CustomisationGroupModal.tsx`, `CustomisationOptionModal.tsx`, `DeleteConfirmationModal.tsx` with locked pricing inputs and explanatory notices for managers.
  - [x] **Customer Menu & Storefront Reflection**:
    - Dual execution fallbacks in `lib/data/menu.ts` (`getActiveCategories`, `getProductsByCategorySlug`, `getProductBySlug`, `getAllActiveProducts`) ensuring immediate reflection of admin database changes.
    - Checkout cart validation rejects inactive or deleted products and variants.
    - Historical orders remain 100% immutable (Commandment 11).
- **Verification Gate:**
  - Automated Stage 9 Audit Suite (`scripts/audit-stage9.mjs`): 31/31 assertions passing covering authenticated RLS operations, role switcher isolation, pricing governance, and variant/option metadata update matrix under authenticated manager sessions.
  - Automated Stage 9 Main Test Suite (`scripts/test-stage9-menu-management.mjs`): 75/75 assertions passing across all 6 test sections.
  - Full Project Regression across all test suites: 379/379 total passing assertions across the test scripts (Audit: 31/31, Stage 9: 75/75, Stage 8: 36/36, Stage 7: 62/62, Stage 6: 83/83, Stage 5B: 35/35, Stage 5B PG: 22/22, Stage 5A: 18/18, Stage 4: 17/17).
  - Clean scratch migration verification: all 12 database migrations (`000001` through `000012`) apply 100% cleanly from scratch with `ON_ERROR_STOP=1`.
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Production build: `npm run build` passing with all 18 routes compiled and optimized cleanly.
  - Visual verification: 6 screenshots captured across Desktop (1440px), Mobile (390px), Categories Tab, Customisations Tab, Add Product Modal, and Manager Role Restriction.
  - Zero git commits or pushes created.

---

### Stage 10: Expenses, Sales & Analytics
- **Status:** `COMPLETED (Audited & Awaiting Final User Sign-off)`
- **Objective:** Build expense tracking, financial performance metrics, cost accounting (COGS), profit analytics, and CSV reporting.
- **Completed Deliverables:**
  - [x] **Database Schema Migration 000013** (`supabase/migrations/20260218000013_stage10_financial_analytics_and_audit.sql`):
    - Added database trigger `trg_protect_expense_deletion` with `fn_protect_expense_deletion` enforcing Owner-only deletion on `expenses` (raises `42501`).
    - Added automated mutation audit trigger `trg_audit_expenses` with `fn_audit_expense_mutation` recording all `create`, `update`, and `delete` actions with full JSONB payload snapshots in `audit_logs`.
    - Added high-performance B-tree indexes: `idx_refunds_payment_id`, `idx_refunds_status`, `idx_payments_paid_at`, `idx_order_items_product_id`, `idx_audit_logs_outlet_created`, and `idx_orders_status_placed_at`.
  - [x] **Audit Hardening Migration 000014** (`supabase/migrations/20260218000014_stage10_audit_hardening.sql`):
    - Dropped broad `audit_logs_admin_insert` policy to prevent audit log forgery; enforced append-only immutability via `trg_protect_audit_logs_immutability` trigger blocking UPDATE/DELETE.
    - Altered `order_items.estimated_ingredient_cost_snapshot` to allow NULL, distinguishing missing recipes from verified zero-cost items.
    - Added trigger `trg_protect_order_item_cost_snapshot` enforcing post-creation immutability on line item ingredient cost snapshots.
    - Added trigger `trg_validate_refund_amount` on `refunds` preventing cumulative refunds from exceeding payment amount (`SQLSTATE 23514`).
    - Added stored function `fn_calculate_variant_recipe_cost` calculating variant BOM costs at checkout.
  - [x] **Financial Integrity Hardening Migration 000015** (`supabase/migrations/20260218000015_stage10_financial_integrity_hardening.sql`):
    - Concurrency-safe refund validation: locks parent payment row `FOR UPDATE` in `fn_validate_refund_amount()`, serializing concurrent refund transactions to prevent race conditions.
    - Engine-level single capture guarantee: added partial unique index `idx_payments_order_success_unique` on `payments(order_id) WHERE payment_status = 'SUCCESS'`, strictly prohibiting duplicate captured revenue per order (`SQLSTATE 23505`).
    - Made `ingredients.cost_per_unit` nullable (dropping default 0.0000), allowing missing ingredient purchase costs to be recorded as NULL.
    - Hardened `fn_calculate_variant_recipe_cost(variant_id)` to return `NULL` if any BOM ingredient has an unrecorded (NULL) `cost_per_unit`.
  - [x] **TypeScript Types & Financial Contracts** (`types/expenses.ts`, `types/sales.ts`, `types/analytics.ts`):
    - Complete types for `ExpenseRecord`, `ExpenseCategory`, `PaymentMode`, `ExpenseSummary`, `SalesMetrics`, `SalesPeriod`, `SalesFilter`, `PaymentMethodStat`, `HourlySalesStat`, `DailySalesStat`, `CategorySalesStat`, `BestSellingProduct`, `IngredientWastageStat`, `OperationalAnalytics`, and `ProfitSummary`.
    - Separated `recordedGatewayFees` from `estimatedGatewayFees` and added configurable rate (`gatewayFeeRatePercent = 2.36`).
    - Added `netAverageOrderValue`, `aovMethodology`, `cogsAvailable`, `cogsStatus`, and `missingCostItemsCount`.
  - [x] **IST Timezone & Fiscal Utilities** (`lib/sales/date-utils.ts`):
    - Strict Indian Standard Time (`Asia/Kolkata`, UTC+05:30) date range calculations for `today`, `yesterday`, `this_week`, `this_month`, and custom calendar intervals.
    - Hourly bucket parsing (`HH:00`), ISO string generation, and display formatting.
  - [x] **Financial Security & Strict RBAC Guards** (`lib/expenses/auth.ts`, `lib/sales/auth.ts`):
    - Owner privileges: Full financial access, unrestricted date ranges, expense deletion, CSV export, and Operating Surplus / Contribution analytics.
    - Manager privileges: Daily operational metrics only (`period === 'today'`). Barred from expense deletion (403), historical sales data (403), financial CSV export (403), profit/margin metrics (masked as `null`), historical expenses (403), and historical orders (403).
    - Kitchen staff, customers, and anonymous callers: Strictly 0 financial access (401/403).
    - Hardened against client spoofing: `x-staff-role` overrides are strictly ignored in production.
  - [x] **Authoritative Sales & Financial Aggregations** (`lib/sales/db-service.ts`, `lib/analytics/db-service.ts`):
    - Realized gross sales strictly requires orders with confirmed successful payment (`payment_status = 'SUCCESS'`).
    - Excludes unpaid orders (`pending_payment`) and unpaid cancelled orders.
    - Authoritative refund deduction: refunds with `status = 'SUCCESS'` are deducted from gross sales to compute net sales without modifying immutable historical order items.
    - Eliminated double-discount subtraction bug: `payments.amount` already reflects net customer payable, so promotional discounts are tracked as an informational concession metric without being deducted a second time from net sales.
    - COGS calculated exclusively from frozen order item snapshot unit ingredient costs; withheld when recipe data is incomplete.
    - Operating Surplus / Contribution calculation clearly segregated and accompanied by explicit accounting disclaimers.
    - RFC 4180 compliant CSV export engine with CSV formula injection protection (`'`, `=`, `+`, `-`, `@`, `\t`, `\r` escaping).
  - [x] **Expense Management & Real Database Service** (`lib/expenses/db-service.ts`, `lib/validations/expenses.ts`):
    - Comprehensive CRUD operations with dual Supabase SSR and local PostgreSQL execution.
    - Clean pure TypeScript validation (zero external library dependencies, complying with Commandment 12).
    - Category aggregation, payment mode tracking, and automated audit logging.
  - [x] **REST API Route Handlers**:
    - `GET /api/admin/expenses` & `POST /api/admin/expenses`: List with filters and create expense records (managers forced to daily view).
    - `GET /api/admin/expenses/[id]`, `PATCH /api/admin/expenses/[id]`, `DELETE /api/admin/expenses/[id]`: Retrieve, update, and owner-only delete.
    - `GET /api/admin/sales/summary`: Authoritative sales aggregations, payment breakdowns, hourly/daily trends with role restrictions.
    - `GET /api/admin/sales/export`: RFC 4180 CSV export with formula sanitization (Owner-only).
    - `GET /api/admin/analytics`: Executive dashboard KPIs, category share, product Pareto ranking, operational wastage, and Owner-only operating surplus.
    - `GET /api/admin/orders` & `GET /api/admin/orders/[id]`: Authoritative order ledger with pagination, date/status filtering (managers forced to daily view).
  - [x] **Interactive Responsive UI Modules & Recharts Visualizations**:
    - `ExpenseLedgerClient.tsx`, `RecordExpenseModal.tsx`, `EditExpenseModal.tsx`, `DeleteExpenseModal.tsx` (`app/admin/expenses/page.tsx`).
    - `AnalyticsDashboardClient.tsx`, `SalesTrendChart.tsx`, `CategoryPerformanceChart.tsx`, `SalesOpexComparisonChart.tsx` (`app/admin/analytics/page.tsx`).
    - `OrdersLedgerClient.tsx`, `OrderDetailModal.tsx` (`app/admin/orders/page.tsx`).
    - `AdminExecutiveDashboard.tsx` (`app/admin/page.tsx`).
  - [x] **Refund Reporting Semantics & Daily Trend Hardening** (`lib/sales/db-service.ts`):
    - **Fix 1 (Refund Reporting Timestamp):** Period-based refund aggregation now strictly uses `COALESCE(r.processed_at, r.created_at)` in date range bounds, correctly attributing settled refunds to their actual processing date when `processed_at` is populated, with fallback to `created_at` when null.
    - **Fix 2 (Daily Sales Trend Refund Breakdown):** Rewrote `dailySalesTrend` calculation to independently aggregate gross sales and settled refunds by date, populating each daily trend point with `grossSales`, `refunds`, `netSales = grossSales - refunds`, and `orderCount`. Fully reconciles with aggregate summary metrics across the period ($\sum \text{grossSales} = \text{metrics.grossSales}$, $\sum \text{refunds} = \text{metrics.totalRefunds}$, $\sum \text{netSales} = \text{metrics.netSales}$, $\sum \text{orderCount} = \text{metrics.paidOrdersCount}$).
    - **Fix 3 (Negative Net Sales):** Removed `Math.max(0, ...)` clamp from net sales calculations (`netPaise`), allowing net realized sales to accurately express negative values on refund-only days ($\text{Gross} - \text{Refunds}$).
- **Verification Gate:**
  - Independent Stage 10 Audit Suite (`scripts/audit-stage10-financials.mjs`): 76/76 assertions passing across Gateway fees, 13 Sales/refund scenarios, AOV methodology, COGS immutability/completeness, audit log RLS, manager boundaries, and Section 7 refund reporting date semantics / negative net sales.
  - Automated Stage 10 Main Test Suite (`scripts/test-stage10-expenses-sales-analytics.mjs`): 42/42 assertions passing.
  - Full Project Regression across all 11 test suites: 497/497 total assertions passing across all test suites (Stage 10 Audit: 76/76, Stage 10 Tests: 42/42, Stage 9 Audit: 31/31, Stage 9 Tests: 75/75, Stage 8: 36/36, Stage 7: 62/62, Stage 6: 83/83, Stage 5B: 35/35, Stage 5B PG: 22/22, Stage 5A: 18/18, Stage 4: 17/17).
  - Scratch database migration verification: All 15 migrations (`000001` through `000015`) apply 100% cleanly with `ON_ERROR_STOP=1`.
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Next.js production build: `npm run build` compiled all 23 routes cleanly.
  - Visual verification: 4 high-resolution screenshots captured across Desktop (1440px) and Mobile (390px).
  - Zero git commits or pushes created.

---

### Stage 11: Complete System Integration & UI Refinement
- **Status:** `COMPLETED (Awaiting User Review & Approval)`
- **Objective:** Conduct end-to-end integration across all subsystems (Ordering $\rightarrow$ Checkout $\rightarrow$ Payment $\rightarrow$ Orders $\rightarrow$ Kitchen $\rightarrow$ Inventory $\rightarrow$ Sales $\rightarrow$ Analytics $\rightarrow$ Settings), enforce strict Manager vs. Owner role boundaries, implement database-backed store configuration API and UI, ensure realtime network resilience with auto-reconnection, eliminate dead links, protect carts against inactive/sold-out variants, and verify the entire system under comprehensive regression testing.
- **Tasks:**
  - [x] **Area A: Customer Ordering $\rightarrow$ Checkout $\rightarrow$ Payment $\rightarrow$ Orders $\rightarrow$ Kitchen:**
    - Dual PostgreSQL/Supabase database session fallback in checkout validation (`lib/checkout/validation.ts`).
    - Authoritative price and availability re-verification for products, variants, and customisation groups/options.
    - Idempotent and deadlock-safe Cashfree webhook processing via atomic RPC `fn_process_payment_webhook_atomic`.
    - Instant order placement, kitchen board ingestion, and guest tracking token generation without leaking customer phone or PII.
  - [x] **Area B: Kitchen $\rightarrow$ Inventory:**
    - Order state machine transitions strictly verified: `placed` $\rightarrow$ `accepted` $\rightarrow$ `preparing` $\rightarrow$ `ready` $\rightarrow$ `completed`.
    - Illegal status jumps and transitions out of terminal completed state rejected.
    - Order cancellation trigger `fn_handle_order_cancellation` alerts management for refund review.
    - Historical order snapshot immutability verified; ingredient cost and recipe snapshots preserved.
  - [x] **Area C: Menu $\rightarrow$ Customer Website:**
    - Sold-out and inactive variant guards in `components/customer/ProductDetailsClient.tsx` and `components/customer/ProductCard.tsx`.
    - Buttons visually disabled with "(Sold Out)" and "(Unavailable)" tags; "Add to Cart" CTA disabled when current portion is inactive.
  - [x] **Area D: Orders $\rightarrow$ Sales $\rightarrow$ Analytics:**
    - Direct reconciliation between orders ledger, payments table, sales summary metrics, and analytics dashboard.
    - Verified separation of actual recorded gateway fees vs. labeled configurable estimates (2.36%).
    - Period-based refund attribution using `COALESCE(processed_at, created_at)`.
  - [x] **Area E: Inventory $\rightarrow$ Menu Availability:**
    - Preserved intentional architectural decoupling: menu availability is a manual operational toggle (`is_active` / `is_available`), while inventory reservations operate atomically at ingredient level upon checkout.
  - [x] **Area F: Admin Integration & Role Governance:**
    - Built new database-backed Admin Settings API Route (`app/api/admin/settings/route.ts`) backed by `store_settings` and `outlets` table.
    - Role enforcement: Managers can view settings; only Owner can PATCH financial settings (taxes, packaging fees, minimum order). Manager PATCH returns `HTTP 403 Forbidden`.
    - Connected interactive Admin Settings UI (`app/admin/settings/page.tsx`) with read-only manager badge and live owner saving.
    - Bound `getAuthenticatedStaff()` across `app/admin/layout.tsx`, `components/admin/AdminHeader.tsx`, `components/admin/AdminSidebar.tsx`, and `components/admin/AdminBottomNav.tsx`.
    - Manager role isolation across Orders (`dateFilter: "today"`, hidden CSV export), Expenses (`dateFilter: "today"`, deletion blocked), and Sales/Analytics (30-day view blocked).
  - [x] **Area G: Realtime & Fallback Behavior:**
    - Reconnection resilience: Added `online` and `offline` browser event listeners in `KitchenBoardClient.tsx` and `OrderTrackerClient.tsx`.
    - Automatic state re-synchronization upon network recovery with fallback polling.
  - [x] **Area H: UX Consistency & Polish:**
    - Fixed legacy broken link in `CustomerFooter.tsx` (updated `/orders/A-101` to canonical `/track`).
    - Verified diner visual identity (warm cream `#FDF8F0`, burgundy `#8B1E1E`, typography, checkerboard accents).
- **Verification Gate:**
  - Automated integration test suite ([scripts/test-stage11-system-integration.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-stage11-system-integration.mjs)): 49/49 assertions passing.
  - Full project regression across Stages 4 through 11: 546/546 assertions passing (100% success rate across all 12 test suites).
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Next.js production build: `npm run build` compiled all 23 routes cleanly.
  - Zero git commits or remote pushes. Zero remote deployments.

---

### Local System Corrective Phase (Manual Testing Findings & Optimizations)
- **Status:** `COMPLETED`
- **Objective:** Address usability, performance, catalog authenticity, and data cleanliness issues identified during manual local exploration of the application.
- **Tasks:**
  - [x] **Part 1 — Test Data Cleanup:** Purged 125 test orders, 91 payments, 34 refunds, 17 items, 10 expenses, 81 inventory movements, and test artifacts without modifying settings, categories, or user profiles.
  - [x] **Part 2 — Menu Restoration:** Seeded authentic 404.cafe catalog into PostgreSQL: 9 burger & beverage items across 5 categories, 18 variants (Single/Double, Regular/Large), 2 customisation groups (Exclusions & Add-ons), 8 options, and linked them to all burger products.
  - [x] **Part 3 — Predefined Ingredients & Batch Stock Entry:** Verified 20 authentic ingredients in `ingredients` table. Implemented batch daily stock intake API (`POST /api/inventory/batch-receipt`) and UI modal (`DailyStockEntryModal.tsx`) with prominent trigger in `InventoryDashboardClient.tsx`. Blank inputs are safely ignored; staff role permissions enforced.
  - [x] **Part 4 — Quick Add to Cart & Compact Modal:** Implemented direct 1-click Quick Add on `ProductCard.tsx` for items without mandatory customizations with instant `Added ✓` visual feedback (1.5s) and immediate cart badge updates. Created `QuickCustomiseModal.tsx` for selecting portion, exclusions, and extra add-ons without navigating away from the menu grid.
  - [x] **Part 5 — Performance Optimization:** Eliminated 7.5s - 15s page latency on `/` and `/menu`. Identified root cause as PostgREST network calls hanging on unconfigured placeholder Supabase URLs. Introduced `isSupabaseConfigured()` guard across `menu.ts`, `validation.ts`, and `auth-guard.ts` to bypass remote network requests and query local PostgreSQL directly. Latency dropped to sub-200ms.
  - [x] **Part 6 — Clean Admin & Kitchen Views:** Verified `/admin/orders` (0 orders), `/kitchen` (0 active orders), `/admin/expenses` (0 expenses), and `/admin/analytics` (clean metrics matching genuine database state).
- **Verification Gate:**
  - Automated corrective phase test suite ([scripts/test-corrective-phase.mjs](file:///Users/udhaykrishna/Documents/404/scripts/test-corrective-phase.mjs)): 35/35 assertions passing.
  - Full regression suite across Stages 4 through 11 passing.
  - TypeScript compilation: `npx tsc --noEmit` passing with 0 errors.
  - Linter: `npm run lint` passing with 0 warnings/errors.
  - Next.js production build: `npm run build` passing with 0 errors across all 23 routes.

---

### Supabase Cloud Project Integration & Database Initialization
- **Status:** `COMPLETED (Verified & Initialized)`
- **Objective:** Connect the 404.cafe application to the newly created Supabase Cloud project (`znukpiauduahxrffsgdf`), apply all 15 version-controlled database migrations sequentially, verify schema and security configuration (RLS, policies, triggers, RPCs), test authentication and Realtime replication, and verify end-to-end application connectivity without test data pollution.
- **Tasks:**
  - [x] **Project Connection & Pooler Verification:**
    - Connected to Supabase Cloud project `znukpiauduahxrffsgdf` in AWS `ap-south-1` (Mumbai) region.
    - Verified IPv4 connectivity via regional connection pooler `aws-1-ap-south-1.pooler.supabase.com:5432` in **Session Mode** (`pool_mode: session`) for full DDL and migration compatibility.
    - Percent-encoded special characters in password (`%40` for `@`) in `.env.local` adhering to RFC 3986 without credential leakage.
  - [x] **Sequential Migration Execution:**
    - Initialized `schema_migrations` tracking table on Supabase.
    - Successfully applied all 15 version-controlled migrations in exact chronological sequence:
      1. `20260218000001_core_schema.sql` (3.90s)
      2. `20260218000002_functions_and_triggers.sql` (2.69s)
      3. `20260218000003_row_level_security.sql` (4.31s)
      4. `20260218000004_seed_initial_data.sql` (0.52s)
      5. `20260218000005_stage5b_payment_lifecycle.sql` (1.57s)
      6. `20260218000006_stage6_order_tracking.sql` (1.26s)
      7. `20260218000007_stage6_security_hardening.sql` (1.32s)
      8. `20260218000008_stage7_kitchen_dashboard.sql` (1.14s)
      9. `20260218000009_stage8_inventory_management.sql` (1.70s)
      10. `20260218000010_stage9_menu_management.sql` (0.79s)
      11. `20260218000011_stage9_audit_hardening.sql` (0.91s)
      12. `20260218000012_stage9_variant_display_order_and_price_hardening.sql` (0.76s)
      13. `20260218000013_stage10_financial_analytics_and_audit.sql` (1.27s)
      14. `20260218000014_stage10_audit_hardening.sql` (1.02s)
      15. `20260218000015_stage10_financial_integrity_hardening.sql` (0.95s)
  - [x] **Schema & Constraint Verification:**
    - Verified all 24 public tables created: `outlets`, `categories`, `products`, `product_variants`, `customisation_groups`, `customisation_options`, `product_customisation_groups`, `ingredients`, `recipes`, `daily_inventory`, `inventory_movements`, `orders`, `order_items`, `payments`, `payment_attempts`, `refunds`, `expenses`, `store_settings`, `notifications`, `order_token_sequences`, `order_lookup_attempts`, `audit_logs`, `user_profiles`, `schema_migrations`.
    - 6 custom PostgreSQL enums: `user_role`, `order_status`, `payment_gateway_status`, `order_fulfillment_type`, `inventory_movement_type`, `expense_category`.
    - 33 foreign key constraints and 87 performance indexes active.
    - 35 automated database triggers active across mutable and audit tables.
    - 31 database functions / stored procedures installed (including atomic payment webhook processing, inventory reservation, token sequence generation, refund validation, and audit immutability).
  - [x] **Row-Level Security (RLS) Hardening:**
    - RLS enabled on 100% of public tables (24/24 tables report `rowsecurity: true`).
    - 43 granular security policies active across all tables enforcing role-based access control and guest order privacy.
  - [x] **Supabase Auth & User Profiles Integration:**
    - `user_profiles` table extends `auth.users(id)` via foreign key with `ON DELETE CASCADE`.
    - Automated user sync trigger `on_auth_user_created` active on `auth.users` executing `fn_handle_new_user()`.
    - GoTrue Auth admin API verified with service role client (`listUsers()` operational).
  - [x] **Realtime Replication:**
    - Supabase Realtime publication `supabase_realtime` active with `orders` and `store_settings` tables.
    - Realtime channel subscription verified via client SDK (`SUBSCRIBED` status confirmed).
  - [x] **Application Connectivity & Zero Test Pollution:**
    - Tested Supabase SDK connectivity using Anon and Service Role clients via PostgREST.
    - Verified public data queries (`categories`, `store_settings`) succeed.
    - Verified RLS blocks unauthorized queries on `audit_logs`.
    - Next.js dev server running with `.env.local` pointing to Supabase Cloud; pages (`/`, `/menu`) render with sub-100ms latency.
    - Database is completely clean of test artifacts: 0 orders, 0 payments, 0 refunds, 0 expenses, 0 movements, 0 daily inventory rows.
- **Verification Gate:**
  - 15/15 migrations applied cleanly with exit code 0.
  - TypeScript compilation passes (`tsc --noEmit`).
  - ESLint passes (`npm run lint`).
  - Dev server and PostgREST connectivity verified.
  - Zero git commits or remote pushes. Zero remote deployments.

---

### Cloud-Native Serverless Refactor & Vercel Compatibility (Pre-Deployment Phase)
- **Status:** `COMPLETE`
- **Objective:** Eliminate local `psql` subprocess invocations (`child_process.execSync`) across all admin database services, replacing them with cloud-compatible, secure Supabase Admin Client (PostgREST & RPC) queries compatible with Vercel serverless environments.
- **Deliverables Completed:**
  - [x] **Refactored 6 Target Database Modules:**
    - `lib/menu/db-service.ts`: Full CRUD for categories, products, variants, and customisation groups/options migrated to `createAdminClient()` PostgREST queries.
    - `lib/inventory/db-service.ts`: Daily inventory, ingredient CRUD, stock receipts, adjustments, wastage, and movements migrated to `createAdminClient()` and verified Supabase RPC functions (`fn_ensure_daily_inventory`, `fn_record_stock_receipt`, `fn_record_stock_adjustment`, `fn_record_stock_wastage`).
    - `lib/orders/db-service.ts`: Order ledger queries, item aggregations, payment status joins, and full order detail lookups migrated to `createAdminClient()`.
    - `lib/expenses/db-service.ts`: Expense CRUD, ledger filters, and category summary aggregation migrated to `createAdminClient()`.
    - `lib/sales/db-service.ts`: Gross/net sales, refund calculations, AOV, payment method distributions, hourly velocity, daily trends, and RFC 4180 CSV generation migrated to `createAdminClient()` and integer paise math.
    - `lib/analytics/db-service.ts`: Best sellers, category revenue distribution, operational movements, wastage, OPEX breakdowns, and Owner-only COGS/Surplus estimates migrated to `createAdminClient()`.
  - [x] **Cleaned 4 Auxiliary Modules:**
    - `lib/kitchen/db-service.ts`: Eliminated `execSync` and `psql` fallbacks.
    - `app/api/admin/settings/route.ts`: Eliminated `execSync` and `psql` fallbacks.
    - `lib/checkout/validation.ts`: Eliminated `execSync` and `psql` fallbacks.
    - `lib/data/menu.ts`: Eliminated `execSync` and `psql` fallbacks.
  - [x] **Quality & Build Verification:**
    - `grep -rn "child_process" app/ lib/ components/` returns 0 occurrences across the entire runtime codebase.
    - TypeScript compilation passes (`tsc --noEmit`) with 0 errors.
    - ESLint passes (`npm run lint`) with 0 warnings/errors.
    - Next.js production build (`npm run build`) succeeded with code 0 (all 23 static pages and 27 API routes compiled).
    - All 84 unit and integration test scenarios (`test-stage4-cart.mjs`, `test-stage5a-checkout.mjs`, `test-stage5b-cashfree.mjs`) passed 100%.
    - All 7 refactored database services tested live against Supabase Cloud project `znukpiauduahxrffsgdf` with zero errors.

---


---

### Stage 12: Security, Testing & Production Readiness
- **Status:** `PENDING`
- **Objective:** Perform security audits, penetration and rate-limit checks, automated test suites, backup verification, and deployment readiness review.
- **Tasks:**
  - [ ] Verify Supabase Row-Level Security policies with automated test queries.
  - [ ] Audit server endpoints for Zod schema validation and rate limiting.
  - [ ] Deploy and verify scheduled Cashfree order expiry and inventory reconciliation worker (mandatory production dependency for passive order sessions abandoned beyond 15-minute TTL).
  - [ ] Verify Cashfree webhook secret rotation and replay attack defenses.
  - [ ] Run full TypeScript verification (`tsc --noEmit`) and ESLint checks.
  - [ ] Verify database backup schedule and point-in-time recovery on Supabase.
  - [ ] Final production hosting deployment evaluation and go-live checklist sign-off.
- **Verification Gate:** Zero high/medium security vulnerabilities, 100% type safety, build passes in production mode, and disaster recovery procedures documented.


# 404.cafe — Master Project Specification

**Version:** 1.0.0  
**Role:** Central Source of Truth for Architecture, Business Rules, and Technical Workflows  
**Author:** Lead Software Architect  
**Status:** Approved for Implementation Planning  

---

## 1. Executive Product Overview

**404.cafe** is a unified, high-performance online ordering and business-management platform engineered for a boutique burger cafe. The platform unifies the entire cafe lifecycle into a single cohesive system: customer mobile-first online ordering, real-time kitchen fulfillment management, recipe-level inventory control, and financial profit accounting.

### 1.1 The Three Connected Interfaces
All three operational interfaces run from a single unified Next.js codebase, sharing one backend, data layer, and business logic pipeline:

```mermaid
flowchart TD
    subgraph Shared_Backend["Unified Next.js Backend & Supabase Database"]
        DB[(Supabase PostgreSQL)]
        RT[Supabase Realtime Engine]
        AUTH[Supabase Auth & RBAC]
        API[Server Route Handlers & RPCs]
        PG[Cashfree Payment Gateway]
    end

    subgraph Client_Surfaces["The Three Connected Interfaces"]
        CW["A. Customer Website\n(Mobile-First Ordering, Cart, Tracking)"]
        KD["B. Kitchen Dashboard\n(Realtime Tickets, Timers, Rush Mode)"]
        AP["C. Admin Panel\n(Sales, Inventory, BOM, Expenses, Settings)"]
    end

    CW <-->|Order & Payment Sessions| API
    CW <-->|Live Order Tracking| RT
    KD <-->|Order Status Updates| API
    KD <-->|Realtime Tickets| RT
    AP <-->|CRUD & Analytics| API
    API <--> DB
    API <--> PG
```

1. **Customer Website:** A mobile-first ordering web application where customers browse the menu, select single/double patty variants, customize toppings and paid add-ons, checkout as a guest or logged-in user, pay online via Cashfree, and track their order live using a unique token.
2. **Kitchen Dashboard:** An operational, high-contrast, tactile interface optimized for kitchen tablets and mobile devices. It receives live tickets, displays itemized customizations with exclusions and add-ons highlighted, provides preparation timers, and allows kitchen staff to adjust wait times or pause incoming orders during peak rushes.
3. **Admin Panel:** An information-dense business management interface for the cafe owner and managers. It provides executive KPI dashboards, a full order ledger, recipe-based inventory management (daily opening stock, stock movements, wastage, reconciliation), operating expense logging, profit analytics (gross and operating), menu configuration, and store settings.

### 1.2 Single-Outlet Initial Scope with Multi-Outlet Readiness
The platform launches initially for a single cafe location. However, to eliminate future technical debt and costly rewrites, the underlying data architecture is built from day one with multi-outlet tenancy:
- Core tables include `outlet_id UUID REFERENCES outlets(id)`.
- Global settings, inventory, menus, and orders are scoped by outlet.
- Initial migrations seed a single default outlet (`00000000-0000-0000-0000-000000000001`), allowing the single store to operate frictionlessly while keeping the door open for branch expansion without schema refactoring.

---

## 2. Technology Stack & Deployment Architecture

### 2.1 Approved Technology Stack

| Layer | Approved Technology | Purpose & Justification |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router, TypeScript)** | Full-stack React framework providing React Server Components (RSC) for lightning-fast menu loads, SEO, and secure server-side API Route Handlers. |
| **Styling & Design** | **Tailwind CSS** | Utility-first CSS providing custom tokenized color themes (retro diner palette) and responsive utilities. |
| **UI Component Primitives** | **shadcn/ui** (Radix UI) | Accessible, unstyled UI primitives styled via Tailwind. Code lives in the repo for complete visual control without bloated third-party runtime wrappers. |
| **Backend & APIs** | **Next.js Route Handlers** | Server-side endpoints for checkout orchestration, Cashfree webhook verification, and administrative operations. |
| **Database** | **Supabase PostgreSQL** | Enterprise-grade relational database with foreign key constraints, JSONB support for immutable snapshots, and transactional stored procedures. |
| **Authentication** | **Supabase Auth** | Secure session management, JWT-based Role-Based Access Control (RBAC) for staff, and optional customer authentication. |
| **Realtime Engine** | **Supabase Realtime** | WebSocket-based Postgres Changes pub/sub for instant order delivery to kitchen tablets and live status updates to customers. |
| **Payments** | **Cashfree Payment Gateway** | Robust Indian payment gateway supporting UPI, credit/debit cards, and net banking with cryptographic webhook signature verification. |
| **Data Visualization** | **Recharts** | Composable React charting library for sales trends, category performance, and profit analytics. |
| **Icons** | **Lucide React** | Clean, lightweight icon suite conforming to modern accessible standards. |
| **Version Control** | **GitHub** | Source code management, peer review, and automated deployment pipelines. |

*Architectural Boundary Note:* No additional frontend or backend libraries (such as alternate ORMs, redundant state libraries, or alternative UI toolkits) may be added without documented justification and architectural sign-off.

---

### 2.2 Deployment Platform Evaluation & Recommendation

The platform requires hosting capable of running Next.js SSR, executing serverless Route Handlers, maintaining low-latency database queries to Supabase, and receiving payment webhooks reliably.

#### Option Comparison:

1. **Vercel:**
   - *Pros:* Native Next.js platform; zero-configuration deployment; automated preview branches; edge network caching; seamless GitHub integration.
   - *Cons / Commercial Terms:* Free Hobby tier strictly prohibits commercial usage. Pro tier costs \$20/seat/month. Serverless execution timeout is 15s (Hobby) or 60s (Pro). Edge functions handle webhooks well, but cold starts can occasionally delay webhook processing by 500ms–1.5s.
   - *Fit:* Excellent for rapid setup and scalable SSR, provided a paid Pro plan is provisioned for commercial operations.

2. **Railway / Render (Node.js Standalone Container):**
   - *Pros:* Commercial usage permitted across all tiers; persistent Node.js server container (`output: 'standalone'`); zero cold starts; predictable resource-based pricing (\$5–\$15/month based on RAM/CPU); supports background worker jobs and persistent WebSocket proxying.
   - *Cons:* Slightly more configuration required (Dockerfile or Nixpacks); global CDN edge caching requires an additional CDN layer (such as Cloudflare).
   - *Fit:* Outstanding price-to-performance ratio for a small business cafe, eliminating cold starts for webhook listeners.

3. **Self-Hosted VPS (DigitalOcean Droplet / Hetzner with Coolify / Docker):**
   - *Pros:* Complete control; flat pricing (\$4–\$6/month); zero vendor lock-in; unmetered bandwidth.
   - *Cons:* Requires active server maintenance, OS patching, SSL renewal monitoring, and manual scaling.

#### Recommended Hosting Strategy:
- **Development & Staging:** Deploy on **Vercel** or **Railway** for rapid CI/CD iteration and preview deployments.
- **Production Recommendation:** **Vercel Pro** (if developer ergonomics and edge asset optimization are prioritized) OR **Railway / Render** (if avoiding cold starts on webhook handlers and flat predictable costs under \$15/month are prioritized). Both platforms fully support Next.js App Router and standalone output.

---

## 3. User Roles & Permission Matrix (RBAC)

The application enforces four distinct user roles, authenticated via Supabase Auth and verified in middleware and database Row-Level Security:

```mermaid
flowchart TD
    User([User Request]) --> Gate{Role Check}
    Gate -->|Owner / Admin| P1[Full System Control\nFinancials, Settings, Inventory, Menu, Staff]
    Gate -->|Manager| P2[Daily Store Operations\nOrders, Opening/Closing Stock, Adjustments, View Sales]
    Gate -->|Kitchen Staff| P3[Kitchen Fulfillment Only\nTickets, Customisations, Status Changes, Pause Ordering]
    Gate -->|Customer| P4[Customer Actions\nBrowse, Customise, Cart, Pay, Track by Token]
```

### Detailed Permission Matrix

| Feature / Module | Owner / Admin | Manager | Kitchen Staff | Customer |
| :--- | :---: | :---: | :---: | :---: |
| **Browse Menu & Customise** | Yes | Yes | Yes | Yes |
| **Place Order & Pay** | Yes | Yes | Yes | Yes (Guest or Authed) |
| **Track Order by Token** | Yes | Yes | Yes | Yes (Token Holder) |
| **View Customer Order History** | All Orders | All Orders | No | Own Orders Only |
| **Access Kitchen Dashboard** | Yes | Yes | Yes | No |
| **Advance Order Fulfillment Status** | Yes | Yes | Yes | No |
| **Toggle Kitchen Rush / Pause Ordering** | Yes | Yes | Yes | No |
| **Override Estimated Wait Time** | Yes | Yes | Yes | No |
| **Enter Daily Opening / Closing Stock** | Yes | Yes | View Only | No |
| **Log Stock Wastage & Adjustments** | Yes | Yes | No | No |
| **Perform Stock Reconciliation** | Yes | Yes | No | No |
| **Manage Menu Products, Prices & Recipes** | Yes | Yes (Prices Read-Only) | No | No |
| **Log Operating Expenses** | Yes | Yes | No | No |
| **View Revenue & Financial Analytics** | Yes | Daily Only | No | No |
| **View Gross & Operating Profit** | Yes | No | No | No |
| **Export Financial & Inventory CSVs** | Yes | No | No | No |
| **Edit Store Settings & Tax / Fees** | Yes | No | No | No |
| **Manage Staff Roles & Accounts** | Yes | No | No | No |

---

## 4. Customer Website Specification

### 4.1 Visual Theme & Aesthetic
- **Style:** Authentic Retro American Diner aesthetic.
- **Palette:** Warm cream background (`#FDF8F0`), rich deep burgundy/red accents (`#8B1E1E` / `#B91C1C`), subtle mustard highlights (`#D97706`), deep espresso typography (`#2A1A17`), and 16px retro checkerboard border accents.
- **Typography:** Classic serif display headings (warm, bold, vintage) paired with clean, ultra-readable modern sans-serif body copy.
- **Imagery:** High-definition, realistic burger food photography with rounded card corners (`rounded-2xl`) and subtle warm drop shadows (`shadow-sm`).
- **Layout:** Mobile-first architecture with thumb-friendly touch targets (minimum 44x44px).

### 4.2 Customer Journey & Modules

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Web as Customer Website
    participant API as Next.js API
    participant PG as Cashfree PG
    participant DB as Supabase DB
    participant KD as Kitchen Dashboard

    Customer->>Web: Browse Menu & Select Burger
    Web->>Customer: Open Customisation Drawer (Single/Double, No Pickles, Extra Cheese)
    Customer->>Web: Add to Cart & Proceed to Checkout
    Customer->>Web: Enter Name, Phone & Select Dine-in/Takeaway
    Web->>API: POST /api/checkout/create-order
    API->>DB: fn_reserve_inventory_for_order (Hold Stock)
    API->>PG: Create Cashfree Order
    PG-->>API: Return payment_session_id
    API-->>Web: Return payment_session_id & Order Token
    Web->>Customer: Launch Cashfree Checkout Modal
    Customer->>PG: Pay via UPI / Card / NetBanking
    PG->>API: Webhook (x-webhook-signature, PAYMENT_SUCCESS)
    API->>API: Verify Signature & Idempotency
    API->>DB: fn_commit_stock_consumption (Order -> Placed)
    DB->>KD: Supabase Realtime (New Ticket Alert)
    Customer->>Web: Redirect to Order Confirmation
    Web->>DB: Subscribe to Live Order Status (Token: #A-101)
    KD->>DB: Kitchen marks order "Preparing" -> "Ready"
    DB-->>Web: Realtime status update shown on Customer Stepper
```

1. **Homepage:**
   - Brand banner with live status badge ("We're Open • Est. Wait ~15m" or "Kitchen Busy • Est. Wait ~35m" or "Currently Closed").
   - Quick jump category navigation pills (Sticky under header).
   - "Track Active Order" floating pill for returning guests.
2. **Menu Categories & Product Listing:**
   - **Approved Categories:** Chicken Smash, Beef Smash, Classic Chicken, Loaded Burgers, and Drinks. Official catalog items and pricing pending client menu input.
   - Clean product cards displaying: Name, high-res photo, dietary badge (🟢 Veg / 🔴 Non-Veg), short description, starting price, and an action button ("Customise" or "Add").
   - Sold-out state: If raw ingredients are depleted, the product card renders a "Sold Out" badge and disables the add button.
3. **Product Customisation Modal:**
   - **Variant Toggle:** Single Patty (Base price) vs. Double Patty (+ Price delta).
   - **Ingredient Exclusions (Free):** Clear toggle buttons for "No Pickles", "No Raw Onions", "No Mayo", etc.
   - **Paid Add-ons:** Checkbox list with explicit pricing (e.g. "Extra Cheddar Slice +₹30", "Crispy Bacon Strip +₹50", "Truffle Mayo +₹25").
   - **Cooking Instructions:** Text area with a 120-character limit (e.g., "Well done patty, sauce on the side").
4. **Shopping Cart:**
   - Persistent client-side cart drawer and mobile bottom bar showing item count and live subtotal.
   - Itemized view displaying the base burger, selected patty variant, active exclusions, and paid add-ons.
   - Quantity stepper (+ / - / delete).
   - Price calculation breakdown: Subtotal, Optional Packaging Fee (if enabled in settings), Applicable Tax (if enabled in settings), and Final Total. Both tax and packaging fees are completely decoupled from base product prices and disabled by default until explicitly enabled by the owner.
5. **Checkout & Order Placement:**
   - **Guest Checkout (Default & Frictionless):** Customers place orders by simply providing Name and Contact Phone (for order pickup and status notifications). **Zero mandatory registration, zero SMS OTP, and zero mandatory email verification for checkout.**
   - **Optional Customer Accounts:** Customers may optionally choose to create an account or sign in to save preferences and view their historical orders, but checkout is never blocked by an authentication gate.
   - **Unique Order Token:** Generated upon checkout creation (e.g., `#A-104`).
6. **Confirmation & Live Realtime Tracking:**
   - Post-payment confirmation page with order token, summary receipt, and estimated ready time.
   - Dedicated tracker page (`/track/[token]`):
     - Interactive visual status stepper: `Placed` $\rightarrow$ `Accepted` $\rightarrow$ `Preparing` $\rightarrow$ `Ready for Pickup` $\rightarrow$ `Completed`.
     - Connected via Supabase Realtime WebSocket channel to update without browser refreshes.

---

## 5. Kitchen Dashboard Specification

### 5.1 Ergonomics & Hardware Optimization
- Designed specifically for **kitchen tablets (iPad 10.2", Samsung Tab A 10.5") and smartphones** mounted on prep stations.
- High-contrast dark/warm theme with large typography legible from 4–6 feet away.
- Touch-friendly action buttons (minimum 60px height) designed for rapid tap interactions.

### 5.2 Order Fulfillment Pipeline (Kanban Workflow)

```mermaid
stateDiagram-v2
    [*] --> Incoming: Payment Verified
    Incoming --> Accepted: Staff Taps 'Accept'
    Accepted --> Preparing: Kitchen Starts Prep
    Preparing --> Ready: Food Cooked & Boxed
    Ready --> Completed: Handed to Customer
    Incoming --> Cancelled: Out of Stock / Voided
    Accepted --> Cancelled: Customer Void / Manager Cancel
```

1. **Incoming Orders (Placed):**
   - Instant visual highlight and configurable audio chime when a paid order arrives via Supabase Realtime.
   - Shows Order Token, elapsed minutes counter, item list, and fulfillment type (Dine-in / Takeaway).
   - Action: `[Accept Order]` (Moves to Accepted).
2. **Accepted Orders:**
   - Orders queued for prep.
   - Action: `[Start Preparing]` (Moves to Preparing).
3. **Preparing Orders:**
   - Shows live elapsed timer against estimated preparation target (e.g., "8 min / 15 min").
   - Clear visual differentiation:
     - Normal: Green timer.
     - Within 3 minutes of target: Yellow timer.
     - Overdue: Pulsing red timer.
   - Action: `[Mark Ready]` (Triggers customer notification / status change).
4. **Ready Orders:**
   - Shows token number prominently for counter callout.
   - Action: `[Complete / Hand Over]`.
5. **Completed Orders:**
   - Searchable history of orders completed today for review and dispute resolution.

### 5.3 Customization & Modifier Ticket Display
To prevent kitchen mistakes, modifiers are rendered with strict formatting:
- **Exclusions:** Rendered in strikethrough red text (e.g., `<s>NO PICKLES</s>`, `<s>NO ONION</s>`).
- **Paid Add-ons:** Rendered in bold golden badges (e.g., `[+ EXTRA CHEDDAR]`, `[+ DOUBLE PATTY]`).
- **Notes:** Distinct highlighted callout box for cooking notes.

### 5.4 Kitchen Operational Controls
- **Rush Mode / Pause Ordering Toggle:** A prominent button in the kitchen header allowing head cooks to pause incoming orders for 15, 30, or 60 minutes. Instantly updates `store_settings` via WebSocket to display a friendly "Kitchen is catching up! Ordering resumes shortly" message on the customer website.
- **Wait Time Adjustment:** One-tap increments (`+5 min`, `+10 min`, `+15 min`) that immediately recalculate estimated ready times for new customer checkouts.

---

## 6. Recipe-Based Inventory Architecture

### 6.1 Core Concept: Bill of Materials (BOM)
Every saleable product variant maps to a Bill of Materials detailing the exact quantity of raw ingredients consumed:
- *Example:* "Single Cheeseburger" consumes:
  - 1x Potato Bun
  - 1x Beef/Veg Patty (120g)
  - 1x Cheddar Cheese Slice
  - 20ml Secret Burger Sauce
  - 15g Dill Pickles
  - 1x Custom Burger Box
  - 1x Branded Wax Paper

### 6.2 Operating Inventory Lifecycle

```mermaid
flowchart LR
    A[Morning Opening Stock] --> B[Active Ordering Hours]
    B -->|Checkout Lock| C[Stock Reservation]
    C -->|Payment Success| D[Permanent Consumption]
    C -->|Payment Drop/Fail| E[Reservation Rolled Back]
    B -->|Spill / Burn / Drop| F[Logged Wastage]
    B -->|Restock Shipment| G[Received Stock]
    D & F & G --> H[End-of-Day Closing Count]
    H --> I[Daily Reconciliation & Variance Audit]
```

1. **Daily Opening Stock Entry:**
   - At the beginning of the operating day, the owner or manager records the physical opening count of core ingredients (Buns, Patties, Slices, Boxes, Sauces) via the Admin Inventory screen.
   - Seeds the `daily_inventory` record for `CURRENT_DATE`.
2. **Transaction-Safe Stock Reservations:**
   - When a customer clicks "Pay Now", the server calls `fn_reserve_inventory_for_order` inside a database transaction with `FOR UPDATE` row locks.
   - This increments `reserved_stock` with a 15-minute Time-To-Live (TTL).
   - If stock is insufficient, the transaction immediately rolls back and alerts the customer that the item just sold out, eliminating overselling.
3. **Reservation Resolution:**
   - **Payment Succeeded:** Webhook triggers `fn_commit_stock_consumption`, which decrements `reserved_stock` and increments `consumed_stock`, logging an immutable movement.
   - **Payment Failed / Expired / Cancelled:** Webhook or timeout worker triggers `fn_release_stock_reservation`, restoring `reserved_stock` to 0.
4. **Wastage & Manual Adjustments:**
   - Kitchen staff can log kitchen accidents (burnt patty, dropped bun, expired dairy) with required reason codes (`spoiled`, `dropped`, `kitchen_error`).
   - Wasted stock is tracked separately from customer sales for accurate shrinkage analysis.
5. **Low-Stock Alerts & Auto-Disabling:**
   - If available unreserved stock falls below `low_stock_threshold`, the system creates a notification.
   - If an essential ingredient reaches 0, all product variants dependent on that ingredient are automatically marked `is_available = FALSE` in the customer menu.
6. **Daily Closing Reconciliation:**
   - At end of day, the manager enters the physical closing stock.
   - The system calculates:
     $$\text{Theoretical Stock} = \text{Opening} + \text{Received} + \text{Adjustments} - \text{Consumed} - \text{Wastage}$$
     $$\text{Variance / Shrinkage} = \text{Physical Closing Count} - \text{Theoretical Stock}$$
   - Any significant discrepancy is flagged for manager review in the audit log.

---

## 7. Financial Management & Reporting

### 7.1 Historical Order Snapshot Guarantee
To ensure 100% accounting fidelity, order records **never link dynamically to current product prices or ingredient costs**.
- When an order and its items are created, they write immutable snapshots:
  - `product_name_snapshot`
  - `variant_name_snapshot`
  - `unit_price_snapshot` (base item price, strictly independent of taxes and fees)
  - `customisations_snapshot` (JSONB array of selected add-on options and price deltas)
  - `estimated_ingredient_cost_snapshot` (calculated from recipe unit costs at checkout time)
  - `is_tax_applied` (boolean flag recording whether tax was active at checkout)
  - `tax_rate_applied_snapshot` (percentage applied at time of purchase, e.g. 0.00% when disabled)
  - `tax_amount` (monetary tax collected)
  - `is_packaging_fee_applied` (boolean flag recording whether packaging fee was active)
  - `packaging_fee` (monetary packaging fee collected)
- If product prices increase, tax settings are adjusted, or packaging fees change in the future, historical sales records, receipts, and past revenue reports remain completely unchanged.

### 7.2 Financial Metrics & Formulas

```mermaid
flowchart TD
    REV[Gross Revenue\nSubtotal + Tax + Packaging] --> COGS[Cost of Goods Sold - COGS\nIngredients + Packaging Cost]
    REV --> GP[Gross Profit\nGross Revenue - COGS]
    GP --> OPEX[Operating Expenses\nStaff + Generator + Petrol + Misc]
    GP --> FEES[Payment Gateway Fees\nCashfree % + Tax]
    GP --> OP[Operating Net Profit\nGross Profit - OPEX - Fees]
```

1. **Gross Revenue:** Total order billings (Subtotal + Applicable Packaging Fees + Applicable Tax Collected).
2. **Cost of Goods Sold (COGS):** Total ingredient costs + packaging box/wrap costs computed from the snapshot recipe costs of completed orders.
3. **Gross Profit:**
   $$\text{Gross Profit} = \text{Net Revenue} - \text{COGS}$$
4. **Operating Expenses (OPEX):**
   - Staff wages and daily payroll.
   - Generator diesel and electricity fuel expenses.
   - Petrol and delivery logistics expenses.
   - Equipment maintenance and cleaning supplies.
   - Miscellaneous petty cash outlays.
5. **Payment Processing Fees:**
   - Explicitly tracks Cashfree transaction fees (MDR % + applicable PG tax) recorded per transaction in `payments.fee_amount`.
6. **Operating Net Profit:**
   $$\text{Operating Profit} = \text{Gross Profit} - \text{OPEX} - \text{Payment Fees}$$
7. **Executive KPIs & Analytics:**
   - Daily, weekly, and monthly revenue trends.
   - Average Order Value (AOV): $\frac{\text{Total Revenue}}{\text{Total Orders}}$.
   - Product-wise sales volume (Pareto chart of top-selling burgers).
   - Category revenue share (Burgers vs. Sides vs. Beverages).
8. **Data Exports:** One-click CSV export for Order Ledgers, Item Sales Summaries, Daily Inventory Reconciliation, and Expense Logs.

### 7.3 Tax & Packaging Fee Business Rules

1. **Tax Decoupling & Configuration:**
   - **Do not assume or hardcode any tax rate (such as 5% GST).**
   - Product prices in the menu and catalog are stored strictly separate from tax calculations.
   - Tax collection is **disabled by default** (`is_tax_enabled = FALSE`, default rate `0.00%`).
   - Tax calculation is **never enabled until the cafe owner explicitly configures and approves** the applicable tax percentage and tax structure in Store Settings.
   - Once enabled, the exact tax percentage applied and calculated amount are immutably captured in order snapshots (`is_tax_applied`, `tax_rate_applied_snapshot`, `tax_amount`).
2. **Packaging Fee Policy:**
   - **Do not assume a default packaging fee.**
   - The platform supports an optional, configurable packaging fee managed via Admin Settings.
   - Packaging fee collection is **disabled by default** (`is_packaging_fee_enabled = FALSE`, default `0.00`) until explicitly approved and activated by the cafe owner.

---

## 8. Cashfree Payment Gateway Architecture

### 8.1 Core Payment Principles
1. **Frontend Redirects Are Never Trusted:** A user returning to `/order-confirmed?status=success` is **not** considered paid. The application displays a "Verifying your payment..." state until the server confirms the transaction.
2. **Authoritative Webhook Processing:** The order status is transitioned to `paid` and `placed` **only** upon cryptographic verification of an incoming server-to-server webhook or an explicit server-to-server query to Cashfree.
3. **Server-Side Secret Isolation:** `CASHFREE_SECRET_KEY` and `CASHFREE_WEBHOOK_SECRET` reside strictly on the server and are never exposed in browser bundles.

### 8.2 End-to-End Payment Flow & Webhook Security

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer Browser
    participant API as Next.js API Server
    participant DB as Supabase Database
    participant CF as Cashfree PG Server

    C->>API: POST /api/checkout/create-order (Cart, Contact)
    API->>DB: Check stock & hold reservation (fn_reserve_inventory_for_order)
    API->>CF: POST /pg/orders (AppId, Secret, Customer Details, ReturnUrl)
    CF-->>API: Return payment_session_id & cf_order_id
    API->>DB: Insert into payments (PENDING) & orders (pending_payment)
    API-->>C: Return payment_session_id
    C->>CF: Cashfree.checkout({ paymentSessionId })
    Note over C,CF: Customer interacts with Cashfree Modal (UPI, Card)
    CF->>API: POST /api/webhooks/cashfree (Signature in Header)
    API->>API: 1. Verify HMAC-SHA256 signature using CASHFREE_WEBHOOK_SECRET
    API->>API: 2. Check idempotency (payments.cf_order_id)
    alt Payment Successful
        API->>DB: UPDATE payments SET status='SUCCESS', paid_at=NOW()
        API->>DB: fn_commit_stock_consumption (Convert reserve to consumed)
        API->>DB: UPDATE orders SET status='placed'
        API-->>CF: 200 OK
        CF-->>C: Redirect to /order-confirmed?order_id=...
        C->>API: GET /api/orders/[id]/status
        API-->>C: Status: 'placed' (Token: #A-101)
    else Payment Failed / Dropped
        API->>DB: UPDATE payments SET status='FAILED'
        API->>DB: fn_release_stock_reservation (Release held stock)
        API->>DB: UPDATE orders SET status='cancelled'
        API-->>CF: 200 OK
    end
```

### 8.3 Idempotency & Duplicate Protection
Payment webhooks can be retried by payment gateways. To prevent duplicate processing:
- The webhook handler inspects `payments.payment_status`.
- If the payment is already in `SUCCESS` or `FAILED`, the webhook immediately returns `200 OK` with `{ status: "already_processed" }` without re-triggering stock deductions or notifications.
- All webhook raw payloads and timestamps are logged in `payments.webhook_payload` for complete auditability.

### 8.4 Commercial Terms & Pricing Notice
Do not assume fixed Cashfree MDR percentages or promotional rates. Exact rates (typically 1.8%–2.0% for cards/netbanking, custom rates for UPI) and GST terms will be configured via environment variables during the payment integration stage according to the client's commercial contract.

---

## 9. Design System & UI Specifications

### 9.1 Visual Identity: Retro American Diner
The visual language evokes the comforting, nostalgic atmosphere of a vintage 1950s American burger joint, refined with clean modern mobile usability:
- **Backgrounds:** Warm butter-cream (`#FDF8F0`), off-white card surfaces (`#FFFFFF` with `#FAF5EE` borders).
- **Primary Brand Accents:** Deep cherry burgundy (`#8B1E1E`), vintage diner red (`#B91C1C`).
- **Secondary Accents:** Mustard gold (`#D97706`), pickle green badges (`#15803D`).
- **Typography:**
  - Display / Headings: Bold vintage serif style (e.g., `Playfair Display`, `Fraunces`, or high-contrast serif font stacks).
  - Body & Numbers: Clean modern geometric sans-serif (e.g., `Inter`, `Plus Jakarta Sans`) for maximum legibility of prices and ingredient lists.
- **Accents:** Dual-tone checkerboard accent strips (`16px` height) utilized as divider motifs in footers, ticket headers, and hero banners.

### 9.2 Admin Panel Structure & Navigation
The Admin Panel adheres strictly to the approved information architecture:
- **Primary Navigation Structure:**
  1. **Dashboard:** Executive KPI cards (Today's revenue, order count, AOV, active orders), quick action links, hourly sales sparkline.
  2. **Kitchen:** One-click shortcut switching directly to the live Kitchen Display System (KDS).
  3. **Orders:** Full searchable, filterable order table with status indicators, token search, and printable receipt modals.
  4. **Inventory:** Daily opening stock input, real-time raw ingredient levels, stock movement ledger, wastage logger, and end-of-day reconciliation.
  5. **More:** Secondary management drawer containing:
     - **Menu Management:** Products, single/double variant pricing, categories, customisation groups, and image management.
     - **Analytics:** In-depth sales charts, product popularity rankings, category breakdown, and profit trendlines.
     - **Expenses:** Operating expense logger (Staff, Petrol, Generator, Utilities, Misc) and expense ledger.
     - **Settings:** Outlet details, operating hours, kitchen rush pause toggle, estimated wait time overrides, configurable tax settings (disabled by default until owner approval), and optional packaging fee configuration (disabled by default).

*Menu Integrity Rule:* Agents and developers must never invent fictitious menu items, prices, or arbitrary recipe quantities. All initial menu data will be seeded directly from the cafe's approved physical menu card during Stage 2 & Stage 9.

---

## 10. Security, Concurrency & Operational Reliability

### 10.1 Authentication & Row-Level Security (RLS)
- Handled via **Supabase Auth** with session tokens stored in secure `HttpOnly` cookies via `@supabase/ssr`.
- Every table has RLS enabled. Client browser connections using the `anon` key can never read administrative tables (`expenses`, `audit_logs`, `ingredients`) or modify order statuses directly.
- The Next.js API uses the high-privilege `SUPABASE_SERVICE_ROLE_KEY` exclusively inside server-side Route Handlers for automated tasks (e.g., webhook verification, cron reconciliation).

### 10.2 Input Validation & API Protection
- Every request payload received by Route Handlers is validated against strict **Zod** schemas.
- Invalid payloads immediately return `400 Bad Request` with structured error details, rejecting unexpected fields or malicious inputs.
- Public checkout endpoints are protected against rapid automated spam using IP-based rate limiting.

### 10.3 Inventory Concurrency & Race Condition Defenses
- To prevent overselling when 20 customers order the last 5 double burgers simultaneously during a lunch rush, inventory reservation is executed entirely inside the PostgreSQL database engine using `fn_reserve_inventory_for_order`.
- The procedure utilizes `FOR UPDATE` row-level locks on the `daily_inventory` records. Competing transactions are serialized and evaluated against live unreserved balances. If stock is exhausted, the procedure raises an exception and cleanly aborts the transaction.

### 10.4 Auditability & Database Backups
- All modifications to store settings, menu pricing, inventory adjustments, and expense entries generate records in `audit_logs` storing `actor_id`, `before_state`, and `after_state` as JSONB.
- Automated daily database backups and Point-In-Time Recovery (PITR) are enabled through Supabase.

---

## 11. Complete System Architecture Summary

The complete 404.cafe platform is structured into clean modular layers:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CUSTOMER WEBSITE (Mobile-First)                 │
│  Home • Menu Categories • Customisation Drawer • Cart • Track (#A-101) │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ HTTPS / REST / WebSockets
┌──────────────────────────────────┴─────────────────────────────────────┐
│                 NEXT.JS APP ROUTER UNIFIED BACKEND                     │
│  ├── App Routes: /(customer), /admin, /kitchen                         │
│  ├── API Route Handlers: /api/checkout, /api/webhooks/cashfree         │
│  ├── Security: Zod Validation • Middleware RBAC • Server-Only Secrets  │
└───────────────────────┬──────────────────────────┬─────────────────────┘
                        │                          │
                        ▼                          ▼
       ┌────────────────────────────────┐   ┌────────────────────────────┐
       │     CASHFREE PAYMENT GATEWAY   │   │     SUPABASE POSTGRESQL    │
       │  • Order Creation              │   │  • Multi-Outlet Relational │
       │  • Client Checkout Modal       │   │  • Recipe BOM Engine       │
       │  • HMAC Signed Webhooks        │   │  • RLS Access Control      │
       │  • Refund Management           │   │  • Transactional RPC Locks │
       └────────────────────────────────┘   │  • Realtime WebSocket Push │
                                            └────────────────────────────┘
```

---

## 12. Architectural Sign-Off & Verification

This Master Project Specification represents the complete architectural blueprint for **404.cafe**. No application feature code or prototype boilerplate has been generated during this architectural definition stage. Implementation will proceed systematically according to the 12 stages detailed in `DEVELOPMENT_STATUS.md` upon explicit user authorization.


# 404.cafe — AI Agent Working Rules & Guidelines

This document contains permanent operational rules and architectural guardrails for all AI coding agents (and human developers) contributing to **404.cafe**. Every agent MUST read, internalize, and strictly obey these guidelines on every task invocation.

---

## 1. The 12 Non-Negotiable Commandments

1. **Read `PROJECT_SPEC.md` Before Every Major Task**  
   Understand the system-wide architecture, business rules, visual styling principles, and data models before proposing or writing code.

2. **Read `DEVELOPMENT_STATUS.md` Before Implementation**  
   Check the current phase, prior completed deliverables, and pending acceptance criteria. Never skip ahead or implement features out of sequence.

3. **Inspect Existing Code Before Modifying It**  
   Always inspect the workspace, directory layout, utility functions, components, and schemas first. Never make assumptions about what files exist or how they are structured.

4. **Never Duplicate Existing Functionality**  
   Reuse existing components, helper functions, hooks, UI primitives, and database queries. Check `@/components/ui`, `@/lib`, and `@/hooks` before writing new utilities.

5. **Never Change Architecture Without Approval**  
   Do not introduce new frameworks, state management libraries, alternative databases, or altered API contracts without explicit human user sign-off.

6. **Never Invent Products, Prices, or Business Rules**  
   Never fabricate menu items, prices, preparation times, tax percentages, or cafe policies. All product and pricing data must originate from the approved menu specifications or official configuration tables. Never assume or hardcode tax rates (e.g. 5% GST) or packaging fees; these must remain decoupled from product prices, configurable via admin settings, and disabled by default until approved by the owner.

7. **Never Hardcode Credentials**  
   Never hardcode API keys, secrets, tokens, webhook secrets, or database URLs in source code. All configuration must be loaded via typed environment variables.

8. **Never Expose Server Secrets to the Frontend**  
   `SUPABASE_SERVICE_ROLE_KEY`, `CASHFREE_SECRET_KEY`, and `CASHFREE_WEBHOOK_SECRET` must strictly reside in server-side contexts (Route Handlers, Server Actions, or server utilities). Never prefix server secrets with `NEXT_PUBLIC_` or import server modules into client components.

9. **Update Documentation After Implementation**  
   Whenever a feature is implemented, a database migration is created, or a stage is completed, update `DEVELOPMENT_STATUS.md` and any relevant specifications immediately.

10. **Run Relevant Tests and Type-Checks Before Declaring a Task Complete**  
    Always verify that TypeScript compiles (`tsc --noEmit`), linters pass (`npm run lint`), and relevant unit/integration tests succeed before completing any task.

11. **Preserve Historical Order Information**  
    Historical orders and their items must remain immutable. Never write logic that dynamically re-calculates historical order totals based on current product prices, updated tax rates, or modified recipes. Always read from snapshot fields (including base unit price, customizations JSONB, ingredient cost, applied tax rate, tax amount, and packaging fee).

12. **Do Not Introduce Unnecessary Dependencies**  
    Stick strictly to the approved stack (Next.js, TypeScript, Tailwind CSS, shadcn/ui, Supabase, Cashfree SDK, Recharts, Lucide). Do not add alternative UI toolkits, heavy utility libraries (e.g. lodash, moment), or alternative ORMs unless explicitly requested and approved.

---

## 2. Technical Stack & Conventions

### Frontend & UI
- **Framework:** Next.js (App Router with TypeScript).
- **Styling:** Tailwind CSS with custom theme variables conforming to the retro diner aesthetic (warm cream `#FDF8F0`, burgundy `#8B1E1E`, deep espresso `#2A1A17`).
- **Component Library:** `shadcn/ui` (Radix UI primitives styled with Tailwind).
- **Icons:** `lucide-react`.
- **Charts:** `recharts`.
- **Client vs. Server Components:**
  - Default to **React Server Components (RSC)** for data fetching and static presentation.
  - Use `'use client'` only where user interactivity, local state, browser APIs, or Realtime subscriptions are necessary.

### Backend & API
- **Route Handlers / Server Actions:** Placed in `app/api/...` or Server Actions in `actions/...`.
- **Input Validation:** Every mutation and API endpoint must parse and validate input using **Zod** schemas.
- **Error Handling:** Return structured JSON error responses with consistent HTTP status codes:
  ```ts
  { error: string, code?: string, details?: unknown }
  ```

### Database & Security
- **Database:** Supabase PostgreSQL.
- **Client Access:** Use `@supabase/ssr` or `@supabase/supabase-js`.
  - Client side: Anonymous key with strict Row-Level Security (RLS).
  - Admin/Server operations: Service role client only where RLS bypass is mandatory (e.g., webhook processing, cron reconciliation).
- **Concurrency & Transactions:** Inventory reservations and order placement must execute via PostgreSQL functions/RPCs with row-level locks (`FOR UPDATE`) to prevent overselling.

### Payments
- **Provider:** Cashfree Payment Gateway.
- **Golden Rule:** **Frontend redirects are untrusted.** An order is only confirmed when a cryptographically verified webhook arrives from Cashfree, or an explicit server-to-server order status inquiry confirms `PAID`.

### Customer Ordering & Authentication
- **Frictionless Guest Checkout:** Guest checkout must work seamlessly without requiring user registration. Customers provide only Name and Phone number for order pickup identification.
- **Optional Accounts Only:** Customer accounts remain strictly optional. Never introduce mandatory SMS OTP, email verification, or password barriers to complete a checkout.
- **Taxes & Packaging Fees:** Keep completely decoupled from product catalog prices. Both remain disabled by default in settings until explicitly activated by the cafe owner.

---

## 3. Directory Layout Standard

```
404/
├── app/                      # Next.js App Router
│   ├── (customer)/           # Customer-facing route group
│   │   ├── page.tsx          # Homepage & quick categories
│   │   ├── menu/             # Menu browsing & product details
│   │   ├── cart/             # Shopping cart
│   │   ├── checkout/         # Checkout with Cashfree
│   │   ├── order-confirmed/  # Post-payment confirmation
│   │   └── track/            # Live order tracker
│   ├── admin/                # Management interfaces
│   │   ├── dashboard/        # Executive overview & KPIs
│   │   ├── kitchen/          # Kitchen operational display
│   │   ├── orders/           # Order management table & detail
│   │   ├── inventory/        # Stock, BOM, reconciliation
│   │   └── more/             # Menu, Analytics, Expenses, Settings
│   └── api/                  # Server-side API endpoints & webhooks
│       ├── checkout/         # Order creation & session token
│       ├── webhooks/         # Cashfree webhook handler
│       └── inventory/        # Stock reservation & movements
├── components/               # React components
│   ├── ui/                   # Reusable shadcn/ui primitives
│   ├── customer/             # Customer-facing UI components
│   ├── admin/                # Admin-facing tables, forms, charts
│   └── kitchen/              # Kitchen ticket cards and timers
├── lib/                      # Core business logic & SDK clients
│   ├── supabase/             # Supabase client configurations (client, server, admin)
│   ├── cashfree/             # Cashfree API wrapper & signature verification
│   ├── utils.ts              # General utilities (formatting, cn helper)
│   └── validations/          # Shared Zod validation schemas
├── types/                    # TypeScript type definitions & DB models
│   ├── database.ts           # Supabase auto-generated database types
│   ├── orders.ts             # Order and cart interfaces
│   └── inventory.ts          # Recipe and inventory types
├── hooks/                    # Custom React hooks (e.g. useRealtimeOrders)
└── public/                   # Static assets (diner patterns, placeholder burgers)
```

---

## 4. Standard Agent Workflow Protocol

When assigned a task:
1. **Analyze Phase:** Review instructions, read `PROJECT_SPEC.md`, inspect current branch and `DEVELOPMENT_STATUS.md`.
2. **Design / Plan:** Verify architectural fit. Ensure no new dependencies are required. Formulate the minimal, cleanest change set.
3. **Inspect Existing Files:** Read existing code to match conventions and naming patterns.
4. **Implement:** Write clean, modular, self-documenting TypeScript code. Include validation and error handling.
5. **Verify:**
   - Run type checks (`npx tsc --noEmit`).
   - Run linter / tests if configured.
   - Verify that no secrets or mock values violate security rules.
6. **Document:** Check off completed items in `DEVELOPMENT_STATUS.md` and report back clearly to the user.


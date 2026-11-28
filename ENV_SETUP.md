# 404.cafe — Environment & External Services Setup Guide

This document is the authoritative configuration guide for all external services, accounts, credentials, and environment variables required to run, test, and deploy **404.cafe**.

---

## 1. Security & Operational Rules

1. **NEVER paste live API keys, secrets, or database passwords into chat prompts or git commits.**
2. Place all actual credentials in `.env.local` on your local development machine or in the environment variables manager of your hosting provider.
3. `.env.local` is strictly ignored by version control (see `.gitignore`).
4. Any variable prefixed with `NEXT_PUBLIC_` is bundled into client-side JavaScript sent to the browser. **Never prefix secrets with `NEXT_PUBLIC_`**.

---

## 2. External Services Overview

| Service | Primary Responsibility | Free Tier Available? | Stage Needed |
| :--- | :--- | :--- | :--- |
| **Supabase** | PostgreSQL Database, Row-Level Security, Auth, Realtime WebSocket Channels | Yes (Free tier covers initial dev; Pro plan recommended for production PITR backups & egress) | **Stage 2** |
| **Cashfree Payments** | Payment Gateway order generation, client SDK checkout session, webhook payment notifications | Yes (Free sandbox testing environment with test cards/UPI) | **Stage 5** |
| **Hosting Platform** | Next.js Server & Static Asset Hosting (e.g. Vercel, Railway, or VPS) | Yes (Hobby/Free tiers for testing; commercial plans needed for production) | **Stage 1 & Stage 12** |
| **GitHub** | Source control, issue tracking, CI/CD pipelines (`https://github.com/udhayk7/404.cafe.git`) | Yes | **Stage 1** |

---

## 3. Detailed Environment Variables Specification

> [!NOTE]
> **Taxes & Packaging Fees:** Tax percentages and packaging fees are NOT environment variables. They are dynamic database configurations managed in `store_settings`, kept strictly decoupled from base product catalog prices, and remain **disabled by default** until configured and approved by the cafe owner.

| Variable Name | Access Scope | Service Provider | Stage Needed | Purpose & Description |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **SECRET** (Server-Side ONLY) | Supabase / PostgreSQL | Stage 2 | PostgreSQL connection URI for database migrations and direct SQL execution. For Supabase Cloud, use the Session Mode pooler (`aws-1-ap-south-1.pooler.supabase.com:5432`) with percent-encoded special characters (e.g. `%40` for `@`). |
| `NEXT_PUBLIC_APP_URL` | **Public** (Client & Server) | Application Host | Stage 1 | Fully qualified base URL (e.g. `http://localhost:3000` or `https://404.cafe`). Used for payment redirects and absolute links. |
| `NEXT_PUBLIC_CURRENCY` | **Public** (Client & Server) | Internal Config | Stage 1 | Base ISO currency code (default: `INR`). |
| `NEXT_PUBLIC_CURRENCY_SYMBOL` | **Public** (Client & Server) | Internal Config | Stage 1 | Visual currency symbol displayed across the UI (default: `₹`). |
| `NEXT_PUBLIC_DEFAULT_OUTLET_ID` | **Public** (Client & Server) | Supabase DB | Stage 2 | UUID of the primary/default cafe outlet to bind single-outlet operations while preserving multi-outlet readiness. |
| `NEXT_PUBLIC_SUPABASE_URL` | **Public** (Client & Server) | Supabase | Stage 2 | The REST and WebSocket endpoint URL for your Supabase project instance. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Public** (Client & Server) | Supabase | Stage 2 | Safe-to-expose anonymous client key for accessing Supabase via Row Level Security (RLS). |
| `SUPABASE_SERVICE_ROLE_KEY` | **SECRET** (Server-Side ONLY) | Supabase | Stage 2 | Admin secret key that bypasses RLS. Used exclusively in Next.js Server Actions and Route Handlers (e.g. webhook listeners, inventory batch jobs). |
| `LOOKUP_HMAC_SECRET` | **SECRET** (Server-Side ONLY) | Internal Config | Stage 6 | 256-bit secret key used to compute HMAC-SHA256 digests for IP and phone identifiers in `order_lookup_attempts`. Defaults to `SUPABASE_SERVICE_ROLE_KEY` if omitted. Rotating this key cleanly resets the 15-minute rolling rate limit window without data corruption. |
| `CASHFREE_ENVIRONMENT` | **Private** (Server-Side) | Cashfree | Stage 5 | Payment environment switcher: `SANDBOX` for testing, `PRODUCTION` for live transactions. |
| `CASHFREE_API_VERSION` | **Private** (Server-Side) | Cashfree | Stage 5 | API specification version used for Cashfree API requests (e.g. `2023-08-01`). |
| `CASHFREE_APP_ID` | **SECRET** (Server-Side ONLY) | Cashfree | Stage 5 | Cashfree Merchant Application / Client ID. Identifies the merchant account. |
| `CASHFREE_SECRET_KEY` | **SECRET** (Server-Side ONLY) | Cashfree | Stage 5 | Cashfree Merchant Secret Key used to authenticate server-to-server order creation requests. |
| `CASHFREE_WEBHOOK_SECRET` | **SECRET** (Server-Side ONLY) | Cashfree | Stage 5 | Secret used to cryptographically verify HMAC signatures on incoming Cashfree webhook notifications. |

---

## 4. Step-by-Step Account & Credential Acquisition

### A. Supabase Setup (Database, Auth, Realtime)
1. **Create Account:** Visit [https://supabase.com](https://supabase.com) and create or log in to an account.
2. **Create Project:**
   - Click **New Project**.
   - Select your organization.
   - Project Name: `404-cafe` (or preferred name).
   - Database Password: Generate a strong password and save it in a password manager.
   - Region: Select the closest region to your customers (e.g., `South Asia (Mumbai)` for India).
   - Pricing Tier: Free tier is sufficient for development; Pro tier recommended for production.
3. **Obtain Project URL and Keys:**
   - In your project dashboard, navigate to **Project Settings** (gear icon) > **API**.
   - Copy **Project URL** $\rightarrow$ assign to `NEXT_PUBLIC_SUPABASE_URL`.
   - Copy `anon` `public` key $\rightarrow$ assign to `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Copy `service_role` `secret` key $\rightarrow$ assign to `SUPABASE_SERVICE_ROLE_KEY`.
4. **Enable Realtime on Required Tables:**
   - Navigate to **Database** > **Replication**.
   - Enable replication for tables: `orders`, `order_items`, `store_settings`, `daily_inventory`.

---

### B. Cashfree Payments Setup (Payment Gateway - Stage 5B)
1. **Create Merchant Account:**
   - Visit [https://www.cashfree.com](https://www.cashfree.com).
   - Sign up for a merchant account. For development, start with the **Merchant Test / Sandbox Dashboard** at [https://merchant.cashfree.com/merchants/login](https://merchant.cashfree.com/merchants/login).
2. **Generate Sandbox API Keys:**
   - In the Cashfree Dashboard, switch to **Test / Sandbox Mode**.
   - Navigate to **Payment Gateway** > **Developers** > **API Keys**.
   - Click **Generate API Keys**.
   - Copy **App ID / Client ID** $\rightarrow$ assign to `CASHFREE_APP_ID`.
   - Copy **Secret Key** $\rightarrow$ assign to `CASHFREE_SECRET_KEY`.
3. **Configure Webhook Endpoint (API Version 2023-08-01):**
   - In the Cashfree Dashboard, navigate to **Payment Gateway** > **Developers** > **Webhooks**.
   - Click **Add Webhook Endpoint**.
   - **Webhook URL:** `https://<YOUR_DEPLOYED_DOMAIN>/api/webhooks/cashfree` (For local development, use a tunneling tool such as ngrok or Cloudflare Tunnel: `https://<tunnel-subdomain>.ngrok-free.app/api/webhooks/cashfree`).
   - **Webhook Events:** Select `PAYMENT_SUCCESS_WEBHOOK`, `PAYMENT_FAILED_WEBHOOK`, `PAYMENT_USER_DROPPED_WEBHOOK`.
   - **Signature Verification:** Cashfree signs webhooks with HMAC-SHA256 computed on `x-webhook-timestamp + rawBody` using `CASHFREE_SECRET_KEY` (or the configured `CASHFREE_WEBHOOK_SECRET`).
   - Copy the generated Webhook Secret Key $\rightarrow$ assign to `CASHFREE_WEBHOOK_SECRET`.
4. **Local Development Integration Flow:**
   - Customer submits checkout form $\rightarrow$ `POST /api/checkout/create-order`.
   - Server validates cart against canonical DB, reserves inventory via RPC `fn_reserve_inventory_for_order`, creates pending order & payment records, calls Cashfree Orders API (`POST https://sandbox.cashfree.com/pg/orders`), and returns `payment_session_id`.
   - Frontend invokes Cashfree Web SDK `cashfree.checkout({ paymentSessionId, redirectTarget: '_self' })`.
   - Customer completes payment $\rightarrow$ redirected to `return_url`: `/order-confirmed?order_id={order_id}`.
   - Return page authoritatively verifies settlement with Cashfree server-to-server (`GET /api/checkout/verify`).
   - Cashfree sends signed webhook $\rightarrow$ `POST /api/webhooks/cashfree`, committing held inventory via `fn_commit_stock_consumption`.
5. **Production Go-Live:**
   - Complete Cashfree business KYC and bank account verification.
   - Repeat the API Key and Webhook generation in **Production Mode**.
   - Update `CASHFREE_ENVIRONMENT=PRODUCTION` and paste production credentials in production hosting settings.

---

### C. Hosting & Deployment Configuration
1. **GitHub Repository:**
   - Remote origin configured: `https://github.com/udhayk7/404.cafe.git`.
   - Branch: `main`.
2. **Vercel or Alternative Platform:**
   - Link the GitHub repository (`https://github.com/udhayk7/404.cafe.git`).
   - Configure framework preset as **Next.js**.
   - Enter all required environment variables in the host dashboard under **Project Settings** > **Environment Variables**.
   - Ensure `SUPABASE_SERVICE_ROLE_KEY`, `LOOKUP_HMAC_SECRET`, `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, and `CASHFREE_WEBHOOK_SECRET` are strictly marked as production/preview server secrets.
   - **Serverless Architecture Note:** All application and admin database operations run purely over HTTPS via Supabase PostgREST and RPCs using `@supabase/supabase-js`. The system does not require or execute local `psql` binaries or subprocesses, ensuring complete compatibility with Vercel serverless functions.

---

### D. Reverse Proxy & Trusted Client IP Configuration (Stage 6)
To ensure reliable IP-level rate limiting and prevent IP spoofing attacks via client-manipulated `X-Forwarded-For` headers:
1. **Cloudflare / CDN Edge:** Cloudflare automatically sets `CF-Connecting-IP` based on the TCP connection and strips client-injected headers.
2. **Nginx / Caddy Reverse Proxy:** The upstream proxy must overwrite `X-Real-IP` with the direct socket address:
   ```nginx
   proxy_set_header X-Real-IP $remote_addr;
   proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   ```
3. **Vercel / AWS ALB:** Vercel automatically sets `x-vercel-forwarded-for` and `x-real-ip` from the terminating edge proxy.
4. **Untrusted Networks:** If the application is deployed behind an untrusted or unconfigured proxy, client-supplied `X-Forwarded-For` headers cannot be guaranteed against spoofing. In such environments, edge WAF or Cloudflare Turnstile integration is mandatory.

---

## 5. Local Setup Verification Checklist

When setting up a new developer machine:
- [ ] Ensure Node.js 18.x or 20.x LTS is installed.
- [ ] Verify Git is initialized on `main` branch with remote origin `https://github.com/udhayk7/404.cafe.git`.
- [ ] Run `cp .env.example .env.local`.
- [ ] Populate `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] Populate `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Populate `CASHFREE_APP_ID` and `CASHFREE_SECRET_KEY` (using test/sandbox keys).
- [ ] Verify that `.env.local` is ignored by running `git status` (it must not appear in untracked files).


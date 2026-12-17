# IMPLEMENTATION ROADMAP — MAISON BENHUR

Status legend: ✅ done & verified · 🟡 in progress · ⬜ not started · ⛔ blocked on owner

## Prioritised steps

| # | Step | Status |
| :-- | :--- | :--- |
| 1 | Laravel 13 + Inertia + React/Vite foundation; React Router replaced by Laravel routes + Inertia navigation; persistent layouts | ✅ |
| 2 | PostgreSQL schema (catalogue, customers, orders, CMS, settings) + repeatable seed from the Phase 1 dataset | ✅ |
| 3 | Server-authoritative catalogue: storefront pages receive products/collections/homepage/settings as Inertia props | ✅ |
| 4 | Session authentication (customer register/login/logout), admin role, `auth`/`admin` middleware, policies; remove simulated auth | ✅ (password reset email flow pending step 11) |
| 5 | Admin product & collection CRUD persisted server-side with Form Requests; image uploads to `storage` disk | ✅ |
| 6 | Server cart & wishlist (guest token + user), merge on login | ✅ (incl. one-time Phase 1 localStorage import, daily guest-row prune) |
| 7 | Checkout: server-priced order creation, transactional stock reservation with row locks, price snapshots | ✅ (signed-in clients; orders Pending/unpaid until step 8) |
| 8 | Payment abstraction + webhook endpoint (signature-verified), sandbox only | ⛔ provider choice |
| 9 | Customer account: profile, addresses, orders from DB | ✅ |
| 10 | Admin orders, customers, inventory ledger, homepage studio, storefront settings | ⬜ |
| 11 | Newsletter persistence, transactional emails (queued notifications) | ⬜ |
| 12 | Analytics via server-side SQL aggregation; audit log | ⬜ |
| 13 | Legacy localStorage import command (Data URLs → files) | ✅ `benhur:import-legacy`; bags/wishlists imported from the browser on first visit (step 6) |
| 14 | Shipping integration | ⛔ provider choice |
| 15 | GST/tax engine & invoices | ⛔ business/tax confirmation |
| 16 | Browser E2E suite in CI, deployment runbook | 🟡 Playwright scripts in `tests/browser/` (manual run); CI + runbook pending |

**Next priority:** step 10 — admin orders first (orders placed at checkout are in PostgreSQL but the admin dashboard still reads the Phase 1 mock `orderService`), then customers, inventory ledger, homepage studio, settings.

## Open business decisions (owner input needed)

1. **Payment gateway** — candidates: Razorpay, Cashfree, PayU, Stripe India. Need: choice, sandbox keys. Nothing live will be activated without authorisation.
2. **Shipping provider** — candidates: Shiprocket (aggregator), Delhivery, Blue Dart. Need: choice, pickup address, package dimensions per volume.
3. **GST treatment** — whether listed prices are GST-inclusive, applicable rate/HSN for perfumes, GSTIN, invoice format. Until confirmed the checkout shows **no separate tax line** and treats prices as final (the former hard-coded 8 % estimate is removed rather than guessed).
4. **Customer tiers** (Private Client / Connoisseur / Collector) — rules for promotion (spend thresholds?) or manual assignment.
5. **Order statuses** — confirm the lifecycle (Pending → Processing → Dispatched → Delivered / Cancelled) and whether refunds/returns need states.
6. **Guest checkout** — checkout currently requires an account (guests are sent to sign-in and their bag follows them). Confirm whether guest checkout is wanted.
7. **Unpaid orders and stock** — until a payment provider is live, placing an order creates a *Pending / unpaid* order and **holds stock**. Confirm the intended process for these orders (e.g. concierge payment link, or no ordering until payment is live) and whether unpaid orders should auto-expire and release stock after N hours.

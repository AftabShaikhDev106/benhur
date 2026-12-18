# IMPLEMENTATION ROADMAP — MAISON BENHUR

Status legend: ✅ done & verified · 🟡 in progress · ⬜ not started · ⛔ blocked on owner

## Prioritised steps

| # | Step | Status |
| :-- | :--- | :--- |
| 1 | Laravel 13 + Inertia + React/Vite foundation; React Router replaced by Laravel routes + Inertia navigation; persistent layouts | ✅ |
| 2 | PostgreSQL schema (catalogue, customers, orders, CMS, settings) + repeatable seed from the Phase 1 dataset | ✅ |
| 3 | Server-authoritative catalogue: storefront pages receive products/collections/homepage/settings as Inertia props | ✅ |
| 4 | Session authentication (customer register/login/logout), admin role, `auth`/`admin` middleware, policies; remove simulated auth | ✅ (password reset added in step 11) |
| 5 | Admin product & collection CRUD persisted server-side with Form Requests; image uploads to `storage` disk | ✅ |
| 6 | Server cart & wishlist (guest token + user), merge on login | ✅ (incl. one-time Phase 1 localStorage import, daily guest-row prune) |
| 7 | Checkout: server-priced order creation, transactional stock reservation with row locks, price snapshots | ✅ (signed-in clients; orders Pending/unpaid until step 8) |
| 8 | Payment abstraction + webhook endpoint (signature-verified), sandbox only | ⛔ provider choice |
| 9 | Customer account: profile, addresses, orders from DB | ✅ |
| 10 | Admin orders, customers, inventory ledger, homepage studio, storefront settings | ✅ orders, clients (read-only directory + dossier), dashboard on DB records, inventory ledger, storefront settings, Homepage Editorial Studio |
| 11 | Newsletter persistence, transactional emails (queued notifications) | ✅ password reset, order-confirmation email (queued, after-commit, idempotent), newsletter persistence with signed unsubscribe + admin list/CSV (TD-037). Branded reset email ✅. Marketing dispatch ⛔ provider |
| 12 | Analytics via server-side SQL aggregation; audit log | ✅ dashboard aggregated in PostgreSQL on the Asia/Kolkata calendar (TD-038); audit trail for settings/homepage/products/collections (TD-039) |
| 13 | Legacy localStorage import command (Data URLs → files) | ✅ `benhur:import-legacy`; bags/wishlists imported from the browser on first visit (step 6) |
| 14 | Shipping integration | ⛔ provider choice |
| 15 | GST/tax engine & invoices | ⛔ business/tax confirmation |
| 16 | Browser E2E suite in CI, deployment runbook | ✅ prepared: `scripts/browser-tests.sh` (8 flows, re-seeded), `.github/workflows/ci.yml` (PRs into main + manual only; not yet run on GitHub), `DEPLOYMENT_RUNBOOK.md`, `benhur:create-admin`. No deployment performed (hosting = owner decision) |

**Next priority:** remaining independent work — manual screen-reader pass of checkout/account (automated WCAG AA scan is clean, TD-045); product structured data (JSON-LD) once GST/price-inclusivity is confirmed (decision 3) so the declared price is correct. SEO metadata + sitemap done (TD-043); bundle measured, no change needed (TD-044). Then the owner-dependent steps 8/14/15. Done in session 5: newsletter (TD-037), dashboard SQL (TD-038), audit trail (TD-039), consistency check (TD-040), index review (TD-041), security review + headers (TD-042), zod 4 (TD-036), branded reset email, CI/runbook (step 16). Owner review needed on decisions 5, 7 and 8 below.

## Open business decisions (owner input needed)

1. **Payment gateway** — candidates: Razorpay, Cashfree, PayU, Stripe India. Need: choice, sandbox keys. Nothing live will be activated without authorisation.
2. **Shipping provider** — candidates: Shiprocket (aggregator), Delhivery, Blue Dart. Need: choice, pickup address, package dimensions per volume.
3. **GST treatment** — whether listed prices are GST-inclusive, applicable rate/HSN for perfumes, GSTIN, invoice format. Until confirmed the checkout shows **no separate tax line** and treats prices as final (the former hard-coded 8 % estimate is removed rather than guessed).
4. **Customer tiers** (Private Client / Connoisseur / Collector) — rules for promotion (spend thresholds?) or manual assignment.
5. **Order statuses** — confirm the lifecycle. Implemented **provisionally** (TD-026): Pending → Processing | Cancelled; Processing → Dispatched | Cancelled; Dispatched → Delivered; Delivered/Cancelled terminal. Open: cancel after dispatch? returns/refund states? should Delivered require payment?
6. **Guest checkout** — checkout currently requires an account (guests are sent to sign-in and their bag follows them). Confirm whether guest checkout is wanted.
7. **Unpaid orders and stock** — placing an order creates a *Pending / unpaid* order that **holds stock**. A configurable expiry is implemented but **off** (proposal TD-027): setting `UNPAID_RESERVATION_HOURS` makes an hourly job cancel Pending/unpaid checkout orders older than N hours and return their stock. Needed from the owner: enable or not, the value of N (e.g. 24/48/72), and the process for collecting payment meanwhile (e.g. concierge payment link, or no ordering until payment is live). Once a gateway exists, the window would apply to *awaiting-payment* orders only.
8. **Newsletter** — the Private Salon list is single opt-in and nothing is mailed; an unsubscribed address cannot rejoin from the public form (consent protection) until double opt-in exists. Needed: a mailing provider (e.g. Mailchimp, Brevo, Zoho Campaigns — or export CSV manually), whether double opt-in (confirmation email) is required, and the consent wording shown under the forms.

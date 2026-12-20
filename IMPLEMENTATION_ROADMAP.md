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
| 11 | Newsletter persistence, transactional emails (queued notifications) | ✅ password reset, order-confirmation email (queued, after-commit, idempotent), newsletter with **double opt-in** (TD-049), signed unsubscribe, admin list/CSV (TD-037). Branded reset email ✅. Marketing dispatch ⛔ provider |
| 12 | Analytics via server-side SQL aggregation; audit log | ✅ dashboard aggregated in PostgreSQL on the Asia/Kolkata calendar (TD-038); audit trail for settings/homepage/products/collections (TD-039) |
| 13 | Legacy localStorage import command (Data URLs → files) | ✅ `benhur:import-legacy`; bags/wishlists imported from the browser on first visit (step 6) |
| 14 | Shipping integration | ⛔ provider choice |
| 15 | GST/tax engine & invoices | ⛔ business/tax confirmation |
| 16 | Browser E2E suite in CI, deployment runbook | ✅ prepared: `scripts/browser-tests.sh` (8 flows, re-seeded), `.github/workflows/ci.yml` (PRs into main + manual only; not yet run on GitHub), `DEPLOYMENT_RUNBOOK.md`, `benhur:create-admin`. No deployment performed (hosting = owner decision) |

**Next priority (after session 7, 2026-12-20):** (1) finish the Homepage Studio revision-history checkpoint — extend `tests/browser/homepage-studio.cjs` (load an earlier version, publish it, refused publish keeps edits) and check it visually; (2) owner decisions: launch with `CHECKOUT_ENABLED=false`?, policy page wording, payment (8), shipping (14), GST (15), mail/monitoring/hosting; (3) independent: manual screen-reader pass; run CI once on a PR. Session 7 closed every pre-launch-audit item that needs no decision (see `PRE_LAUNCH_AUDIT.md` §0). Session 6 (2026-12-19) applied owner decisions 5, 7, 8 (+ gold button review): double opt-in (TD-049), expiry stays off (TD-050), lifecycle locked by tests (TD-051), gold states + nested-control fix (TD-052).

## Integration requirements (decisions 1–3 still open — nothing chosen or configured)

| Integration | What the owner must provide | Where it plugs in today |
| :--- | :--- | :--- |
| **Payment gateway** | provider choice; sandbox keys (server env only, never git); settlement currency (INR); whether to take payment at checkout or by link; refund policy (separate workflow) | `orders.payment_status` (`unpaid` / `paid` / `legacy`), `payment_provider`, `payment_reference`, `paid_at` already exist; step 8 adds a `PaymentGateway` contract with a sandbox driver, a signature-verified webhook route (CSRF-exempt, idempotent by provider event id) that marks orders paid inside a transaction, and an *awaiting payment* state. The TD-042 Content-Security-Policy is defined then, using the provider's script/frame origins. |
| **Shipping provider** | provider; pickup address; package dimensions/weights per flacon volume; serviceable pin codes; who books pickups (manual vs API) | Shipping fee/threshold come only from `App\Services\Pricing` (settings document); `Dispatched` status is the hook for booking a shipment and storing an AWB/tracking number (new columns at that step). |
| **GST / tax** | whether listed prices include GST; rate and HSN for perfume; GSTIN; place-of-supply rule (CGST+SGST vs IGST); invoice format and numbering | `App\Services\Pricing::totalsMinor()` returns a `tax` component (currently 0, prices treated as final); `orders.tax` exists; invoices would be generated from order line snapshots. |

## Open business decisions (owner input needed)

1. **Payment gateway** — candidates: Razorpay, Cashfree, PayU, Stripe India. Need: choice, sandbox keys. Nothing live will be activated without authorisation.
2. **Shipping provider** — candidates: Shiprocket (aggregator), Delhivery, Blue Dart. Need: choice, pickup address, package dimensions per volume.
3. **GST treatment** — whether listed prices are GST-inclusive, applicable rate/HSN for perfumes, GSTIN, invoice format. Until confirmed the checkout shows **no separate tax line** and treats prices as final (the former hard-coded 8 % estimate is removed rather than guessed).
4. **Customer tiers** (Private Client / Connoisseur / Collector) — rules for promotion (spend thresholds?) or manual assignment.
5. ✅ **Order statuses — DECIDED 2026-12-19 (approved provisional policy):** Pending → Processing | Cancelled; Processing → Dispatched | Cancelled; Dispatched → Delivered; no ordinary cancellation after dispatch; Delivered and Cancelled final. Returns and refunds are **separate future workflows** needing their own approved policy (eligibility, periods, methods) — none implemented, no automatic refunds. Matches the existing implementation; locked by `OrderLifecyclePolicyTest` (TD-026, TD-051). Still open (not asked): whether Delivered should require payment once payments exist.
6. **Guest checkout** — checkout currently requires an account (guests are sent to sign-in and their bag follows them). Confirm whether guest checkout is wanted.
7. ✅ **Unpaid orders and stock — DECIDED 2026-12-19:** automatic expiry stays **disabled**; `UNPAID_RESERVATION_HOURS` is not configured; unpaid orders are not cancelled and stock is not released automatically; admins cancel through the existing audited workflow (which restores stock once). To be revisited after the payment workflow is finalised (TD-027, TD-050).
8. ✅ **Newsletter — DECIDED 2026-12-19:** double opt-in with signed, single-use, time-limited confirmation links; unsubscribed addresses never silently re-subscribed (re-subscription needs a fresh confirmation by the owner); signed unsubscribe kept; **no campaigns**; provider stays configurable until selected (TD-049). Still open: which mailing provider (and the production transactional mail provider), and consent wording under the forms if legal review wants more than today's copy.
9. **Newsletter data retention** — how long to keep addresses that never confirmed (pending) and unsubscribed rows (kept today so opt-outs are respected). A prune command can follow the decision.

# TECHNICAL DECISIONS — MAISON BENHUR

## TD-001 Integrated Laravel + Inertia app at repository root
Laravel lives at the repo root; the React app moved from `src/` to `resources/js/` with `git mv` (history preserved). The CSS entry moved to `resources/css/app.css`. No separate SPA, no REST layer for page data.

## TD-002 Version pins: Inertia 2.3 / laravel-vite-plugin 1.3
`@inertiajs/react@3` requires React 19; `laravel-vite-plugin@2/3` require Vite 7/8. The approved stack is React 18 + Vite 6, so we pin `@inertiajs/react@^2.3` (React 16–19 peer range), `inertiajs/inertia-laravel@^2.0`, and `laravel-vite-plugin@^1.3` (Vite 5/6). Upgrading React/Vite is a separate, deliberate step.

## TD-003 React Router replaced by an Inertia navigation module
`resources/js/lib/navigation.tsx` provides `Link`, `NavLink`, `Navigate`, `useNavigate`, `useParams`, `useLocation`, `useSearchParams` implemented with Inertia (`router.visit`, `usePage`). Components kept their markup; only the import path changed. `react-router-dom` is uninstalled.
- `useParams()` reads the `routeParams` shared prop (URI parameters of the matched Laravel route, from `HandleInertiaRequests`).
- History `state` (used for "saved" banners / login return paths) is carried by a one-shot in-memory hand-off, because Inertia visits do not carry history state. Server flash messages will replace these uses as forms move server-side.

## TD-004 Persistent layouts by page namespace
`app.tsx` assigns layouts by page name prefix: `admin/*` → `AdminLayout`; `customer/*` → `StorefrontLayout > AccountLayout`; everything else → `StorefrontLayout`. Layouts are persistent so the header, cart drawer and sidebar survive visits.

## TD-005 Literal URLs kept; Laravel routes are named
All original URLs are preserved and every Laravel route is named (`route('fragrances.show')`, …). The React components keep literal paths rather than adopting Ziggy, avoiding 300+ link rewrites and an extra dependency; revisit if URL structure starts changing.

## TD-006 Tests run on PostgreSQL
`phpunit.xml` targets the `benhur_test` PostgreSQL database instead of in-memory SQLite, so row locking, JSONB and constraint behaviour are exercised as in production.

## TD-007 Zustand keeps UI state only (target)
Zustand remains for UI state (drawer open, filters, optimistic cart UI). Products, inventory, orders and accounts become server props; stores holding them are hydrated from Inertia props and are never the source of truth.

## TD-008 Variants are the sellable unit
Price and stock live only on `product_variants` (unique SKU, unique volume per product, `CHECK stock >= 0`, `CHECK price >= 0`). The frontend's product-level `regularPrice` (= lowest variant price) and `stockQuantity` (= sum of variant stock) are derived when serialising. `products.sale_price` is kept as the Phase 1 product-level promotional figure for display only; it is **not** applied to charged prices until discount rules are confirmed. Phase 1 products without variants are imported with a synthesised "Standard" variant.

## TD-009 Money columns are `decimal(12,2)`
All amounts are `numeric(12,2)` in PostgreSQL (INR, whole rupees in current data). Arithmetic for totals is done server-side; floats are only used at the JSON boundary for the existing frontend types.

## TD-010 Legacy IDs and idempotent import
Every imported table has a nullable unique `legacy_id` holding the Phase 1 string ID (`prod-ambre-imperial`, `cust-01`, …). `App\Actions\Legacy\ImportLegacyStorefrontData` upserts on it, so the seeder and `php artisan benhur:import-legacy` are repeatable. Records failing validation are reported (`skipped`), never silently dropped. Data-URL images are content-addressed into `storage/app/public/legacy/...`. Imported historical orders keep their recorded totals/tax and get `payment_status = legacy`. Store settings and homepage CMS are not overwritten on re-seed unless `--overwrite-settings`.

## TD-011 Settings and homepage CMS as JSON documents
`settings` is a key/value table with `jsonb` values (`store`, `homepage`) matching the existing `StoreSettings` and `HomepageConfig` TypeScript shapes, keeping the homepage section registry intact. Validation is applied by Form Requests when the admin editors move server-side.

## TD-012 Users: single table with a non-fillable `role`
Customers and admins share `users`; `role` (`customer`/`admin`) and `tier` are excluded from mass assignment. Imported Phase 1 customers have no password (nullable) and must set one via password reset. Development credentials are seeded only in `local`/`testing`.

## TD-013 Session authentication without a starter kit
Hand-written controllers (`Auth\AuthenticatedSessionController`, `Auth\RegisteredUserController`) over Laravel's `web` session guard — no Breeze/Fortify/Sanctum, keeping the existing React login/register pages. Login accepts **email or phone** (phone compared on digits via `regexp_replace`; an ambiguous phone never authenticates), is rate-limited (5 attempts/min per identifier+IP), regenerates the session, and lets Laravel choose the destination: admins return only to intended `/admin` URLs, customers only to non-admin URLs. The `admin` middleware (`EnsureUserIsAdmin`) redirects guests to `/login?mode=admin` and returns 403 for customers. Sanctum is not installed; it will only be added if a mobile/external API needs token auth.

## TD-014 Server state reaches existing components via store hydration
`auth.user` (a `UserSession`-shaped array, no secrets) and `flash` are shared props. `<ServerStateSync />` (rendered inside every persistent layout) copies shared props into the Zustand stores the existing components already read, and `hydrateFromInitialPage` does the same synchronously before first render. Stores expose actions that call Laravel (`logout` → `POST /logout`). Server validation errors are mapped onto React Hook Form fields with `applyServerErrors`, so Zod remains the instant client check and Laravel the authority.

## TD-015 Local-only demo accounts
The Phase 1 "Demo Customer / Demo Admin" buttons are kept only when `APP_ENV=local`; they submit the seeded development credentials through the real login endpoint. In any other environment `demoAccounts` is `null` (tested).

## TD-016 Catalogue shared as Inertia props, cached server-side
The published catalogue (products, collections), settings and homepage are shared props built by `App\Services\Catalogue`. The storefront payload is cached (`catalogue:public`) and flushed by `saved`/`deleted` hooks on Product, ProductVariant and Collection; query-builder bulk updates must call `Catalogue::flush()`. Drafts are shared only to admins on `/admin*` paths. The catalogue is small (boutique range); revisit with per-page props + pagination if it grows past a few hundred products.

## TD-017 Admin stock edits are deltas
The editor sends `originalStock` with each variant; the server applies `stock - originalStock` to the row under `lockForUpdate`, so units sold while the form was open are not overwritten. A result below zero is rejected.

## TD-018 Image pipeline
Uploads go to `POST /admin/uploads/images` (admin, throttled), are validated (JPEG/PNG/WebP, ≤ 8 MB, 200–8000 px), re-encoded with GD to WebP (≤ 2400 px, metadata stripped) and stored on the `public` disk. The endpoint returns a root-relative `/storage/…` path so references survive domain changes. Product/collection image fields accept only `/images/…`, `/storage/…` or `https://` references — never Data URLs. Orphaned uploads are not yet garbage-collected (known gap).

## TD-019 Server feedback via flash + validation errors
Admin writes redirect back with `flash.success` / `flash.error`; validation errors are mapped onto React Hook Form fields by `lib/forms.ts::applyServerErrors`.

## TD-020 Bag & wishlist storage: database rows owned by a user or a guest token
`cart_items` / `wishlist_items` rows belong to exactly one owner (`CHECK ((user_id IS NULL) <> (guest_token IS NULL))`). Guests get a random token in their session on first page view (`App\Services\Shopper`); only the token lives in the session. Storing guest lines in the session payload itself was tried first and rejected: concurrent requests from one browser each rewrite the whole session, so a bag line could be lost (reproduced in Playwright). On `Illuminate\Auth\Events\Login` (login and registration) guest rows are merged into the account (quantities added, clamped to stock) and deleted. `benhur:prune-guest-carts` (scheduled daily) removes guest rows untouched for 30 days. Rows hold references and quantities only — never prices.

## TD-021 Money in integer minor units
`App\Support\Money` converts DECIMAL strings to paise and back; all order arithmetic (`App\Services\Pricing`, `PlaceOrder`) is done on integers, so totals are exact. No bcmath dependency.

## TD-022 Pricing rules (until owner confirms GST)
`Pricing::totalsMinor()` is the single place computing shipping, tax and total: shipping = `standardShippingFee` below `complimentaryShippingThreshold` (store settings), else 0; **tax = 0 and no tax line is shown** (prices treated as final); discounts = 0. The Phase 1 client-side 8 % estimate is gone. When GST is confirmed, implement it here (and invoices in step 15).

## TD-023 Checkout transaction
`App\Actions\Checkout\PlaceOrder`: locks the client's `cart_items` rows (a second submit waits, then sees an empty bag) and the variant rows in id order (consistent lock order avoids deadlocks), re-validates publication and stock, prices from the locked rows, and refuses if the computed total differs from the `expectedTotal` the client was shown (`CheckoutException` → redirect to the bag with a message). It then writes the order and immutable `order_items` snapshots, decrements stock (DB `CHECK (stock >= 0)` as last defence), flushes the catalogue cache and deletes the bag lines — one transaction. Order numbers are `MB-YYYY-XXXXXX` from an unambiguous 32-char alphabet (not sequential → not enumerable). Checkout requires sign-in (see roadmap decision 6). Orders are created `Pending` / `unpaid` and hold stock until a payment provider exists (decision 7).

## TD-024 Account data ownership
Account pages load orders/addresses by `user_id` only — never by email match — so a changed or reused email can't expose another client's orders. Order detail accepts the order number or (for old links) the numeric id, scoped to the account; anything else renders "Order Not Found" without disclosing existence. The address book keeps exactly one default per client inside a transaction on every write (max 20 addresses). Address validation is shared by checkout and the address book (`App\Support\AddressRules`; Indian PIN = 6 digits when country is India).

## TD-025 Tests don't depend on built assets
`Tests\TestCase::setUp()` calls `withoutVite()`, so `php artisan test` works on a fresh clone without `npm run build`. `tests/Unit` now contains tests, so the Unit suite directory is tracked (previously empty and dropped by git, which made `php artisan test` fail on a fresh clone).

## TD-026 Order status changes: one action, provisional transition map, audit trail
All status changes go through `App\Actions\Orders\ChangeOrderStatus`, which locks the order row, validates against `Order::TRANSITIONS`, writes an `order_status_events` row (from, to, actor or null = system, note) and saves — in one transaction. The map is **provisional and forward-only** (Pending → Processing|Cancelled → …; Dispatched → Delivered; Delivered and Cancelled terminal) until the owner confirms the lifecycle (roadmap decision 5). No payment, refund or shipping rules are implied by any status.

## TD-027 Stock reservation and (proposed) expiry
Checkout orders set `orders.stock_reserved = true` (stock was decremented at placement). Cancellation returns each line's quantity to its variant (locked in id order like checkout) and stamps `stock_released_at`, so stock is returned at most once; imported Phase 1 orders (`stock_reserved = false`) and lines whose variant was deleted return nothing. **Expiry proposal (implemented, disabled by default):** `storefront.unpaid_reservation_hours` (env `UNPAID_RESERVATION_HOURS`, empty = off). When set, `benhur:release-expired-reservations` (scheduled hourly, `withoutOverlapping`) cancels orders that are `Pending` + `unpaid` + reserved + not released and older than N hours, via `ChangeOrderStatus` (system actor, note "Reservation expired: unpaid after N h"). Orders an admin has moved past Pending are never expired. Requires the scheduler (`php artisan schedule:work` / cron) in production. When a payment gateway is added, expiry should key off an *awaiting payment* state and gateway session expiry instead.

## TD-028 Admin analytics on database records (interim)
The dashboard keeps the approved pure analytics functions in `resources/js/services/adminAnalyticsService.ts`, now fed PostgreSQL orders (with items) and the `CustomerDirectory` read model as admin-only props from `Admin\DashboardController` (lazy closures; `router.reload({ only: [...] })` for refresh). Client lifetime value / order counts are aggregated in SQL by account (`user_id`), counting `Order::REVENUE_STATUSES` only. This ships every order to the admin browser — fine at boutique volume; step 12 moves the aggregations into SQL once volume warrants it. The Phase 1 `orderService` / `customerService` localStorage services are deleted (mock data files remain as the seed source for `scripts/export-phase1-data.ts`).

## TD-029 Phase 1 browser data hand-over uses plain requests
`lib/legacyStorageImport.ts` posts bag and wishlist with `fetch` (CSRF via the `XSRF-TOKEN` cookie, which stays current after login, unlike the page meta tag) instead of Inertia visits: a visit can be cancelled by an early click after the server already applied it, and re-sending a bag import would add quantities twice. Each localStorage key is removed right after its own import succeeds; the props are then refreshed with an `async` reload that cannot cancel the visitor's navigation.

## TD-030 Inventory ledger
`stock_movements` is an append-only ledger (variant, signed `delta`, `stock_after`, `reason` ∈ sale | cancellation | adjustment | initial, optional order and actor, DB CHECKs on reason and non-zero delta). `App\Services\InventoryLedger::record()` is called explicitly inside the same transaction and row lock as each stock change: `PlaceOrder` (sale), `ChangeOrderStatus` (cancellation restock; actor null = system expiry), `SaveProduct` (atelier adjustment = applied delta; initial stock for new variants). Explicit calls were chosen over a database trigger so each row carries its reason, order and actor. Stock changes made outside these paths (e.g. seeding/import, tinker) are not recorded; the ledger starts with this release, so it is not a full reconciliation of historical stock. `/admin/inventory` (read-only) shows live stock by level (sold out / ≤ low-stock threshold / healthy) and the latest 100 movements, filterable by flacon; stock is adjusted in the product editor.

## TD-031 Storefront settings editor
`/admin/settings` edits the `settings.store` JSON document (identity, concierge contact, complimentary-shipping threshold, standard shipping fee, sample count, low-stock threshold, gift wrapping) with server validation (money ≤ 2 decimals, non-negative, bounded integers). Currency is fixed to INR and ignored if sent — pricing and order records assume rupees. These are the boutique's own configuration values, not new business rules: changes apply to bag pricing immediately and to in-progress checkouts through the changed-total check (TD-023). Not yet audited (who changed what) — add with the audit log in step 12.

## TD-032 Homepage Editorial Studio
`/admin/homepage` edits the single `settings.homepage` JSON document that the storefront already renders through its typed section registry (`resources/js/components/storefront/home/sectionRegistry.tsx`) — not a generic page builder. The studio supports: reordering, showing/hiding and renaming the ten registered sections; editing announcement bar, hero, house introduction, editorial campaign and philosophy copy; calls to action; image replacement through the existing upload pipeline (re-encoded WebP under `/storage/homepage/…`, TD-018); adding/removing/reordering philosophy pillars (1–6); and curating the three fragrance shelves (0–12 published fragrances each; empty = fall back to the product flag). Changes are local until **Publish Homepage** (one `PUT`, one validated document). `HomepageRequest` validates the whole document: exactly the ten known section keys, each once, distinct positions (normalised to 1..10); length limits; links must be internal paths (`/…`, not `//…`) or `https://` — `javascript:`/`data:`/protocol-relative refused; images only `/images/…`, `/storage/…` or `https://`; curated ids must be published, non-deleted products. Only known keys are persisted. *Scope note:* "create/delete section" is implemented as show/hide of the registered section types plus creating/removing items inside sections (pillars, shelf entries); adding a new **type** of section (or several instances of one type) needs a registry/schema change and is not exposed in the studio.

## TD-033 Password reset
Laravel password broker (`Password::sendResetLink` / `Password::reset`) behind hand-written controllers and Inertia pages (`/forgot-password`, `/reset-password/{token}`), guest-only. Tokens: 64 random chars, stored **hashed** in `password_reset_tokens`, expire after 60 min (`auth.passwords.users.expire`), deleted on successful use (single-use); a new link per account at most every 60 s (broker throttle) and both endpoints `throttle:5,1` per IP. The request endpoint returns the same message for known, unknown and throttled emails (no account enumeration). On reset: new password hash, rotated `remember_token`, all of the user's database sessions deleted, `PasswordReset` event. Imported Phase 1 clients without a password use this flow to set their first password. Mail uses the default Laravel `ResetPassword` notification (app name "Maison Benhur"); branded styling is pending with the order email templates. Development: `MAIL_MAILER=log` writes mails to `storage/logs/laravel.log` (the Playwright flow reads the link there) — no external delivery.

## TD-034 Order-confirmation email
`PlaceOrder` dispatches `App\Jobs\SendOrderConfirmation` with `afterCommit()` inside the checkout transaction: a refused or rolled-back checkout queues nothing. The job is `ShouldBeUnique` per order id; on each attempt it locks the order row, skips if `orders.confirmation_sent_at` is set, sends `App\Mail\OrderConfirmation`, then stamps `confirmation_sent_at` in the same transaction — retries after a successful send are no-ops (the only duplicate window is a crash between the mail hand-off and the commit, inherent to email). 5 tries with 1/5/15-minute backoff. The branded Blade template (`resources/views/mail/order-confirmation.blade.php`, inline styles, INR via `NumberFormatter('en_IN')`) shows order number, lines (name, volume, SKU, unit price × quantity, line total), subtotal, shipping, discount/tax only if non-zero (as recorded), total, delivery address, gift note and a link to the account order page; unpaid orders say plainly that **no payment has been taken** — the email never claims payment. All customer text is Blade-escaped (tested). Development mail testing: `QUEUE_CONNECTION=database` + `php artisan queue:work`, `MAIL_MAILER=log` (messages in `storage/logs/laravel.log`); to view HTML in a mail catcher, run Mailpit locally and set `MAIL_MAILER=smtp MAIL_HOST=127.0.0.1 MAIL_PORT=1025`. Production needs a queue worker and a real mail provider (owner decision).

## TD-035 Admin authorization runs before route-model binding
`EnsureUserIsAdmin` is placed before `SubstituteBindings` in the middleware priority list (`bootstrap/app.php`). Previously a guest requesting `/admin/orders/{number}` got 404 for a non-existent number but a login redirect for a real one — an order-number existence oracle. `AdminAuthorizationSweepTest` enumerates every registered `/admin…` route and asserts (a) the `admin` middleware is attached and (b) guests are redirected to login and customers get 403 for every method — so a future admin route that forgets its middleware fails CI.

## TD-036 Dependency advisories (2026-12-18)
`composer audit`: no advisories. `npm audit --omit=dev`: 1 high — `zod < 4.6.6` (GHSA-mrhx-c7xc-m3w5, memory exhaustion validating oversized constrained collections). Zod runs only in the browser for form hints; all business validation is server-side (Laravel), so the practical impact is limited to a user's own tab. Fix requires the breaking v3 → v4 upgrade (schemas + `@hookform/resolvers`); scheduled as its own task with full form regression rather than `npm audit fix --force`.


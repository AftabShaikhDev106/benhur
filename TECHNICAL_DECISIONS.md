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

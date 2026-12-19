# CLAUDE.md — MAISON BENHUR

Premium niche fragrance e-commerce. **Laravel 13 + Inertia 2 + React 18 + TypeScript + PostgreSQL 16.**
Read `PROJECT_STATUS.md`, `IMPLEMENTATION_ROADMAP.md` and `TECHNICAL_DECISIONS.md` before working.

## Non-negotiables
- One integrated Laravel app. No standalone SPA + REST for page data; no Blade/Livewire rewrite of the UI.
- Laravel is authoritative for prices, stock, discounts, shipping, taxes, totals, payment status, permissions.
- Authorise on the server (middleware/policies). Hiding UI is not authorisation.
- Preserve the design system (`resources/css/app.css` `@theme`, Cormorant Garamond + Inter, 0px radii, hairlines, no shadows). Tailwind v4 CSS-first — never regress to v3.
- Zustand = UI state only. Never authoritative for products, inventory, orders or accounts.
- No live payments, deployments, spending, secrets in git, force-pushes.

## Layout
- `routes/web.php` — named routes; URLs match the original storefront.
- `app/Http/Middleware/HandleInertiaRequests.php` — shared props (`routeParams`, auth, settings…).
- `resources/js/app.tsx` — Inertia entry; layouts assigned by page namespace (`admin/`, `customer/`, others).
- `resources/js/pages/<namespace>/<Name>.tsx` — pages (named export = file name).
- `resources/js/lib/navigation.tsx` — Inertia-backed `Link`/`useNavigate`/`useParams`… (React Router replacement). Import navigation from here.
- `resources/js/{components,layouts,stores,services,utils,types,data}` — preserved Phase 1 code.

## Commands
```bash
service postgresql start            # Postgres is stopped by default in the sandbox
# fresh sandbox only: create role + DBs (password goes in .env, never in git)
#   sudo -u postgres psql -c "CREATE ROLE benhur LOGIN CREATEDB PASSWORD '<pw>'" \
#     -c "CREATE DATABASE benhur OWNER benhur" -c "CREATE DATABASE benhur_test OWNER benhur"
#   cp .env.example .env && set DB_PASSWORD && php artisan key:generate
composer install && npm ci
php artisan migrate --seed
php artisan storage:link            # fresh sandbox: serves uploaded images under /storage
npm run build                       # tsc -b && vite build
php artisan serve                   # + `npm run dev` for HMR
php artisan test                    # PHPUnit on PostgreSQL db `benhur_test`
npx tsc -b                          # typecheck
vendor/bin/pint                     # PHP code style (CI runs `pint --test`)
scripts/browser-tests.sh            # all Playwright flows, fresh seed each (needs `php artisan serve`)
node tests/browser/checkout.cjs     # Playwright flows (also admin-orders, account, admin, admin-editors,
                                    # homepage-studio, password-reset, newsletter-dashboard) against
                                    # a running `php artisan serve` on a freshly seeded DB
```
Composer: GitHub dist downloads fail auth via the sandbox proxy and fall back to git clones — slow on a cold cache. Don't wrap Composer in short timeouts.

## Conventions
- New pages: add route in `routes/web.php` (named), page in `resources/js/pages/...`, feature test asserting the Inertia component.
- Business rules live in `app/Actions` / `app/Services` with Form Requests for validation and DB transactions for writes.
- Money: integer minor units via `App\Support\Money`; shipping/tax/total only in `App\Services\Pricing`.
- Bag/wishlist: `App\Services\Cart` / `Wishlist` (owner = user or guest token, `Shopper`). Never store or accept client prices.
- Pages that need data right after an Inertia visit (e.g. after login) should read `usePage().props`, not stores — stores re-sync in a layout effect after the first render.
- Production: see `DEPLOYMENT_RUNBOOK.md` (first admin via `php artisan benhur:create-admin`). Never deploy without owner authorisation.
- Update `PROJECT_STATUS.md`, `IMPLEMENTATION_ROADMAP.md`, `TEST_RESULTS.md` when finishing a step.

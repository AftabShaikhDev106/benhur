# PROJECT STATUS — MAISON BENHUR

_Last updated: 2026-12-17 (session 1)_

## Current state (summary)

| Area | Status |
| :--- | :--- |
| Architecture | **Laravel 13 + Inertia 2 + React 18 + TypeScript + PostgreSQL 16** integrated app (migration in progress) |
| Routing | Laravel named routes (`routes/web.php`) + Inertia visits. React Router removed. |
| Frontend | Original React UI preserved, moved to `resources/js` (git history kept via `git mv`) |
| Business data | See per-step status in `IMPLEMENTATION_ROADMAP.md` |
| Tests | PHPUnit feature tests on PostgreSQL + Playwright smoke script (see `TEST_RESULTS.md`) |

## Initial audit (2026-12-17)

### Environment
- Cloud environment `benhur`; repository `AftabShaikhDev106/benhur`; branch `claude/youthful-lamport-md30nz`.
- PHP 8.3.6 (pdo_pgsql, intl, gd, redis), Composer 2.8.12, Node 22.23 / npm 10.9, PostgreSQL 16.15 (installed but **stopped by default** — start with `service postgresql start`).
- **Laravel scratch install failure (exit 255) — root cause:** Composer's GitHub *dist* (zip) downloads fail authentication through the sandbox proxy (`Could not authenticate against github.com`), so Composer falls back to git-cloning every package. The cold `create-project` was therefore slow, and the `timeout 400` wrapper SIGTERM'd it mid-install (`Terminated`). No `vendor/autoload.php` existed, so the chained `php artisan --version` fatal-errored → exit 255. Not a PHP/Laravel incompatibility: with packages cached, `composer install` completes in ~8 s and Laravel 13.48 runs on PHP 8.3. Mitigation: never wrap Composer in a short timeout; run long installs in the background.

### Pre-migration architecture (Phase 1 frontend)
- Standalone Vite 6 SPA: React 18.3, TS 5.6 strict, Tailwind v4.3 (CSS-first `@theme`), React Router 6, Zustand 5, Framer Motion 11, RHF 7 + Zod 3, Recharts 2, Lucide.
- ~15.8k LOC in `src/`: 29 pages, 10 home sections (typed section registry), admin dashboard + product/collection CRUD, customer account (profile, orders, addresses), cart/wishlist, search overlay + page, gallery/lightbox, quick-view.
- Data layer: `src/services/*` synchronous services over `localStorage` (`maison_benhur_v2_*` keys), seeded from `src/data/mock*.ts`. Zustand stores wrap services. Admin analytics are pure functions.
- `npm run build` passed (single 1.14 MB JS chunk). **No automated tests existed.**

### Findings / technical debt
1. **All business data is client-side** (products, prices, stock, orders, customers, settings, homepage CMS) — trivially editable in the browser.
2. **Authentication is simulated**: any identifier logs in; demo admin button grants admin; passwords never verified. Route guards were client-only.
3. **Cart totals computed client-side**, including a hard-coded **8 % "tax"** (`cartStore.getEstimatedTax`) — not a valid GST treatment.
4. **No checkout**: "Proceed to Checkout" only toggles a notice. Order creation (`orderService.create`) exists but is unused by the storefront.
5. Product model duplicates price/stock at product level (`regularPrice`, `salePrice`, `stockQuantity`) **and** per variant. Variants are the real SKU/price/stock units.
6. Product→collection is a **single `collectionId`** (verified in `productStore.syncCollectionProductAssignments`), with a denormalised `collectionName`; unassigned products show "Atelier Archive".
7. Order line items store `productId`, `sku`, `variantVolume`, `unitPrice` snapshot but **no `variantId`**.
8. Admin images are compressed to JPEG **Data URLs stored in localStorage** (≤2 MB, ≤960 px).
9. Order numbers generated with `Math.random()` (collision-prone); IDs are `Date.now()` strings.
10. Newsletter subscriptions stored only in localStorage.
11. `zod@3` has an open high-severity npm advisory (fix requires v4 upgrade).

### Migration risks
- Synchronous service API → async server round-trips: admin forms that `navigate()` immediately after `createProduct()` must be reworked around Inertia form submissions/redirects.
- Customers' existing localStorage carts/wishlists hold legacy IDs; must map to DB IDs (legacy IDs are preserved as `legacy_id`).
- Tailwind v4 source scanning moved from `src/` to `resources/js/` (verified: CSS output identical in look; screenshots taken).
- Inertia v3 requires React 19 and laravel-vite-plugin v3 requires Vite 8 — **pinned Inertia 2.3 / plugin 1.3** to avoid forced upgrades (see `TECHNICAL_DECISIONS.md`).

## Owner decisions required
See "Open business decisions" in `IMPLEMENTATION_ROADMAP.md`.

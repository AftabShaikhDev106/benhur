# PROJECT STATUS — BENHUR

_Last updated: 2026-12-20 (session 7 — pre-launch audit remediation, no-decision items — `claude/amazing-thompson-hf72yx`)_

## Current state (summary)

| Area | Status |
| :--- | :--- |
| Architecture | **Laravel 13 + Inertia 2 + React 18 + TypeScript + PostgreSQL 16** integrated app (migration in progress) |
| Routing | Laravel named routes (`routes/web.php`) + Inertia visits. React Router removed. |
| Frontend | Original React UI preserved, moved to `resources/js` (git history kept via `git mv`) |
| Business data | See per-step status in `IMPLEMENTATION_ROADMAP.md` |
| Tests | PHPUnit feature tests on PostgreSQL + Playwright smoke script (see `TEST_RESULTS.md`) |

## Branches

- `claude/amazing-thompson-hf72yx` — **active development branch** since session 7 (2026-12-20). Created at `ooufzn@306f320` (it was at the initial commit; no history rewritten), then continued.
- `claude/amazing-thompson-ooufzn` — sessions 5–6 + the audit and first audit fixes; left untouched at `306f320` as a checkpoint.
- (history) `claude/amazing-thompson-ooufzn` was created in session 5 (2026-12-19) as a fast-forward of `claude/amazing-thompson-ztirde@91076c7` (it was at the initial commit; no history rewritten), then continued.
- `claude/amazing-thompson-ztirde` — sessions 2–4; left untouched at `91076c7` as a checkpoint.
- (history) `claude/amazing-thompson-ztirde` was the active branch for sessions 2–4. Fast-forwarded (no rewrite) onto `claude/youthful-lamport-md30nz@f44e3e2` on 2026-12-18 with owner authorisation, then continued.
- `claude/youthful-lamport-md30nz` — session 1 work (steps 1–5); left untouched as a checkpoint. Treat as frozen.
- `main` — fast-forwarded to `claude/amazing-thompson-hf72yx` on 2026-12-20 at the owner's request (no deployment; CI only runs on PRs/manual).

## Session 2 (2026-12-18) — what changed

1. **Baseline verified on the inherited branch:** 61/61 feature tests, production build, Playwright smoke (home, catalogue → PDP, admin guard) with 0 console errors. Two fresh-clone defects found and fixed: `tests/Unit` was an empty directory not tracked by git (`php artisan test` aborted), and feature tests required a prior `npm run build` (Vite manifest) — now `withoutVite()`.
2. **Step 6 — server bag & wishlist:** PostgreSQL rows owned by a user or a guest token; merged on login/registration; live prices/stock/availability in the shared `cart` prop; one-time import of Phase 1 localStorage bags/wishlists; daily prune of abandoned guest rows. A session-storage design was tried first and dropped after Playwright reproduced lost bag lines under concurrent requests (TD-020).
3. **Step 7 — checkout:** `/checkout` (sign-in required) → `PlaceOrder` transaction with row locks, live re-pricing, changed-total refusal, stock decrement, line snapshots; `/checkout/confirmation/{orderNumber}`. Orders are **Pending / unpaid**; no payment is taken (provider not chosen). The fake 8 % tax line is removed everywhere.
4. **Step 9 — customer account on DB data:** overview, order history, order detail (by order number, scoped to the account), and a server address book (add/edit/remove/default, one-default invariant).
5. **Browser tests committed** in `tests/browser/` (`checkout.cjs`, `account.cjs`, `admin.cjs`).

## Session 3 (2026-12-18, 11:50–12:45 IST) — what changed

1. **Admin order management on PostgreSQL** (`/admin/orders`, `/admin/orders/{orderNumber}`): server-side search (number/name/email, LIKE-escaped), status/payment/date filters, sort, pagination (20/page, filters in the URL); dossier with items, totals, address, gift note, status history; audited status actions; cancellation with confirmation that returns reserved stock exactly once (TD-026, TD-027).
2. **Unpaid reservation expiry** implemented behind `UNPAID_RESERVATION_HOURS` — **disabled by default, awaiting owner review** (TD-027).
3. **Client directory** (`/admin/customers`, read-only) and **dashboard analytics** now use database records; Phase 1 mock order/customer services deleted (TD-028).
4. Fixed: cancellable legacy browser-data hand-over (TD-029); flaky login rate-limit test (60 s vs 59 s boundary).
5. **Inventory ledger** (`/admin/inventory`): stock movements recorded for sales, cancellation restocks and atelier edits (TD-030).
6. **Storefront settings editor** (`/admin/settings`) on the `settings.store` document; shipping values drive server pricing (TD-031).

## Session 4 (2026-12-18, 12:13–12:45 IST)

1. Verified repository state: branch at `677e682` = origin, clean tree; documentation read.
2. **Homepage Editorial Studio** (`/admin/homepage`) — completes step 10 (TD-032). The Phase 1 `AdminMilestoneView` placeholder is removed (no admin route uses it any more).
3. **Password reset** (step 11A): forgot/reset pages, hashed expiring single-use tokens, throttling, no account enumeration, sessions revoked on reset (TD-033).
4. **Order-confirmation email** (step 11B): queued after commit, at most once per order, branded template, honest unpaid wording (TD-034).
5. **Phase 3 (started):** authorization sweep over all admin routes found and fixed an order-number existence oracle (TD-035); dependency audit recorded (TD-036). Remaining Phase 3 items listed in the roadmap's next priority.

## Session 8 (2026-12-21/22) — brand rename, local Windows setup

1. **Brand rename (owner request):** the old French prefix is removed from the brand everywhere — the brand is now just "BENHUR"/"Benhur"; copy that used the prefix alone now says "Benhur"; theme colour tokens are now `benhur-*` (same values); localStorage keys are now `benhur_v2_*` (browsers lose the old Phase 1 keys, which only fed the one-time import); seeded/demo emails are now `@benhur.example` (local admin is now `atelier-admin@benhur.example`).
2. **Local Windows dev machine:** portable PostgreSQL 16.16 (EDB binaries; the winget installer download was refused with 403 and Docker Desktop would not start), `pdo_pgsql`, `pgsql` and `intl` enabled in `php.ini` (`intl` is required — order-confirmation mail uses `NumberFormatter`).
3. **Deployment:** not done. Hostinger shared hosting offers MySQL only; a VPS is needed for PostgreSQL. Awaiting owner/partner access and authorisation.

## Session 7 (2026-12-20, from 04:01 IST) — audit remediation (no owner decision needed)

1. **Git verified first:** latest work was on `ooufzn@306f320` (last commit 2026-12-19 06:49 UTC, ~16 h earlier; no newer branch, no open PRs). This session's branch `hf72yx` was at the initial commit, so it was pointed at `306f320` (no rewrite). Baseline: 207 PHPUnit tests passing, tsc clean.
2. **Found undocumented:** after the session 6 status, the previous run added `PRE_LAUNCH_AUDIT.md` and fixed S1 (per-IP login/register throttles), S2 (password to change email), F1/F2/E3 (prototype leftovers, unapproved promises), E2 (sale price labelled as not applied, TD-053). They were committed but not recorded here; their tests pass in the 207 baseline.
3. **Fixed this session** (audit IDs; details in `TEST_RESULTS.md`):
   - **E5** order-confirmation email sent outside the order row lock; `WithoutOverlapping` per order; conditional stamp.
   - **Pint** formatting across 32 files; CI runs `pint --test`.
   - **H1** `TRUSTED_PROXIES` / `APP_FORCE_HTTPS` (default off); with forced https, URLs are built from `APP_URL` (no forwarded-host reset-link injection).
   - **H6** `php artisan benhur:check-production-config` (read-only, names only, exit 1 on errors).
   - **S6** unknown sign-in accounts cost one password hash (timing).
   - **F4** throttled/expired/refused Inertia form posts → 303 back with a readable message + layout-level notice (no error modal).
   - **D1** storefront catalogue is a versioned Inertia once-prop (later visits 13.2 KB → 4.0 KB at 6 products); drafts in a separate `adminCatalog` (TD-054).
   - **D2** responsive images: bundled JPEG variants + srcset (phone home first view 4,316 KB → 1,509 KB); uploads get WebP siblings.
   - **Hygiene:** dead Phase 1 services and screenshot removed; README / FRONTEND_ARCHITECTURE / BACKEND_INTEGRATION_GUIDE rewritten for the actual architecture.
   - **D4** phone sign-in uses an expression index (35 ms → 0.02 ms at 50k users) · **D3** order history and dossier paginated (dossier totals in SQL) · **S9** fonts self-hosted (no third-party requests) · **F3** 24 px tap targets with a probe in the a11y flow · **E6** parallel last-unit checkout verified on a multi-process server (never oversold).
   - **Owner-neutral groundwork for blockers:** `CHECKOUT_ENABLED` switch (C1 interim, default on, TD-055) · atelier-editable **policy pages**, empty and unpublished until the owner writes them (C2, TD-056) · `benhur:health` + scheduler heartbeat + systemd/cron templates (D7/H2) · **CSP** nonce-based, report-only by default, proven clean under enforcement (S5, TD-057).
   - **Checkpoint (unfinished):** Homepage Studio revision history (`homepage_revisions`, last 50, "Load into editor" → Publish to restore) and a fix so a refused publish no longer wipes the studio's unsaved edits. PHPUnit- and browser-tested (completed after the checkpoint, at the owner's request).
4. **Three independent reviews** (subagents, fresh eyes): found a real 302-after-PUT/DELETE bug in F4, forwarded-host reset-link risk, cache races, blurry phone images (wrong `sizes`), uploads capped at 1600 px, editor text loss after a refused save, and weak tests — all fixed (`a79e565`, `7ab65e1`, `4cf0a83`).

## Session 6 (2026-12-19, from 09:21 IST) — owner decisions applied

1. **Git verified first:** `claude/amazing-thompson-ooufzn` contains all of `claude/amazing-thompson-ztirde` (`ztirde@91076c7` is an ancestor; 0 commits missing); tree clean and equal to origin at `0535e1b`; no other activity. No reset/force-push/merge.
2. **Decision 1 — newsletter double opt-in** implemented (TD-049): pending until confirmed; signed, single-use, 48 h confirmation links (token hashed); confirm step on GET, confirmation on POST; expired / replaced / forged handled; unsubscribed never silently re-subscribed; per-address resend cooldown; branded HTML + text email; provider configurable (`NEWSLETTER_PROVIDER=none`); no campaigns.
3. **Decision 2 — unpaid reservation expiry stays disabled** (TD-050) — no code change needed; regression test added.
4. **Decision 3 — order lifecycle** (TD-051) — already matched; all 25 transitions now pinned by tests. Returns/refunds remain a future, separately approved workflow.
5. **Decision 4 — gold button** (TD-052): darker gold kept (5.76:1); hover now a deeper gold (7.33:1) instead of black; visible focus ring on every button variant; also fixed 39 `<a><button>` nestings (`ButtonLink`) and the product-card nesting; card actions now appear on keyboard focus.
6. **Decision 5 — payment / shipping / GST** untouched; integration requirements documented in `IMPLEMENTATION_ROADMAP.md`.
7. **Independent review + hardening:** per-address confirmation caps (unsubscribed: 1/24 h after opt-out; all: 3/rolling day), CSV export defaults to confirmed subscribers, decline link in the confirmation email, encrypted queue payload, server-side expiry, 403 for unknown ids, gold focus ring ink by default. Runbook/env example updated (transactional mail provider required before launch).

**Session 6 result:** 195 PHPUnit tests / 2,348 assertions; 10 Playwright flows; tsc, build, `npm audit`, `composer audit` clean. Commits `185c21b`, `8b18e1c`, `1fa44db`, `e8efe40`, `88742fd`, `d1d577e` (+ this status update), pushed to `claude/amazing-thompson-ooufzn`. Nothing deployed or merged.

**Remaining minor (not done):** a 429/403 on the confirm POST shows Inertia's generic error instead of a styled page (throttle is 20/min, so unlikely); pending newsletter rows that never confirm are kept indefinitely — a retention period is an owner decision.

## Session 5 (2026-12-19, from 04:01 IST)

1. Verified state: no other session active (latest work on `ztirde`, 15 h old); fresh sandbox set up (Postgres role/DBs, `.env`, Composer from source ≈ 10 min, `storage:link`). Baseline: tests green.
2. **Newsletter persistence** (step 11): `POST /newsletter`, signed unsubscribe with confirmation step, `/admin/newsletter` list + CSV export (TD-037). Fixed: the footer form claimed "invitation confirmed" without storing anything.
3. **Dashboard aggregated in PostgreSQL** (step 12): `DashboardAnalytics`, `?range=`, Asia/Kolkata reporting calendar; the browser no longer receives every order and client (TD-038).
4. **Audit trail** (step 12): settings, homepage, products, collections → `audit_logs`, `/admin/audit` (TD-039).
5. **Consistency check** `benhur:check-consistency` (read-only, 8 checks; TD-040).
6. **Index review** with EXPLAIN on 60k synthetic orders; FK indexes added (TD-041).
7. **Branded password-reset email** (TD-033 updated).
8. **zod 4.6.7 + @hookform/resolvers 5.9.2** — high npm advisory closed (TD-036).
9. **Security review + baseline security headers** (global middleware; no-store on private areas). CSP deferred to the payment step (TD-042).
10. **CI workflow + browser-suite runner + deployment runbook + `benhur:create-admin`** (step 16 prepared; nothing deployed; workflow not yet run on GitHub).
11. **SEO metadata** rendered by Laravel (title, description, canonical, OG, robots) + `SeoHead` on client visits, `/sitemap.xml`, dynamic `/robots.txt` (TD-043). Bundle measured (TD-044).
12. **Accessibility**: axe WCAG 2.1 AA scan of 24 pages + overlays now clean; gold button contrast, header button names, secondary-text contrast fixed; skip link added (TD-045). The gold button is slightly darker (gold-600) — owner review.
13. **Change password** from the account profile (other devices signed out) (TD-046).
14. **Client dossier** `/admin/customers/{id}` (read-only: contact, addresses, order history, lifetime value, wishlist/bag size), linked from the directory.
15. **Orphaned upload report/prune command** (dry-run by default) (TD-047).
16. **Independent code review** of the session: CSV export row loss (>500), shared rate-limit counter, opt-out override, remember-me on password change, audit numeric-string diff, plain-text reset email — all fixed with tests (TD-048).

**Session 5 result:** 177 PHPUnit tests / 1,991 assertions green; 10 Playwright flows green (`scripts/browser-tests.sh`); `npm audit --omit=dev` and `composer audit` clean. 20 commits on `claude/amazing-thompson-ooufzn` (since `91076c7`), all pushed. Nothing deployed.

**Next steps (independent):** manual screen-reader pass of checkout/account; run the CI workflow once on a PR when the owner wants it. Everything else on the roadmap now waits for the owner decisions below.

## Known gaps / risks (current)

- **Unpaid orders hold stock until an admin cancels them** — by owner decision (TD-050) until the payment workflow exists.
- Order lifecycle = approved provisional policy (TD-051); returns/refunds not implemented (need a separately approved policy).
- Homepage studio has no draft/preview or revision history: publishing replaces the live document (previous version not kept). Adding new section *types* requires code.
- Newsletter: double opt-in; confirmation emails need a production transactional mail provider + queue worker (not chosen); no campaigns; mailing provider not chosen.
- Audit trail starts with this release; earlier admin changes are not recorded.
- Inventory ledger starts with this release (no historical movements); seed/import stock changes are not recorded.
- Production email needs a mail provider and a running queue worker + scheduler (owner/infra decision); development uses the log mailer.
- The concurrency test for the last unit runs the two checkouts sequentially against the locked path; true parallel load has not been exercised.
- `npm audit --omit=dev` and `composer audit`: clean (zod 4 upgrade done 2026-12-19).
- Orphaned uploads: report/prune command exists (`--force` to delete), not scheduled (TD-047).

## Initial audit (2026-12-17)

### Environment
- Cloud environment `benhur`; repository `AftabShaikhDev106/benhur`; branch `claude/youthful-lamport-md30nz`.
- PHP 8.3.6 (pdo_pgsql, intl, gd, redis), Composer 2.8.12, Node 22.23 / npm 10.9, PostgreSQL 16.15 (installed but **stopped by default** — start with `service postgresql start`).
- **Laravel scratch install failure (exit 255) — root cause:** Composer's GitHub *dist* (zip) downloads fail authentication through the sandbox proxy (`Could not authenticate against github.com`), so Composer falls back to git-cloning every package. The cold `create-project` was therefore slow, and the `timeout 400` wrapper SIGTERM'd it mid-install (`Terminated`). No `vendor/autoload.php` existed, so the chained `php artisan --version` fatal-errored → exit 255. Not a PHP/Laravel incompatibility: with packages cached, `composer install` completes in ~8 s and Laravel 13.48 runs on PHP 8.3. Mitigation: never wrap Composer in a short timeout; run long installs in the background.

### Pre-migration architecture (Phase 1 frontend)
- Standalone Vite 6 SPA: React 18.3, TS 5.6 strict, Tailwind v4.3 (CSS-first `@theme`), React Router 6, Zustand 5, Framer Motion 11, RHF 7 + Zod 3, Recharts 2, Lucide.
- ~15.8k LOC in `src/`: 29 pages, 10 home sections (typed section registry), admin dashboard + product/collection CRUD, customer account (profile, orders, addresses), cart/wishlist, search overlay + page, gallery/lightbox, quick-view.
- Data layer: `src/services/*` synchronous services over `localStorage` (`benhur_v2_*` keys), seeded from `src/data/mock*.ts`. Zustand stores wrap services. Admin analytics are pure functions.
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

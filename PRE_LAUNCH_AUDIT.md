# MAISON BENHUR — PRE-LAUNCH PRODUCTION READINESS AUDIT

_Audit date: 2026-12-19 · Branch `claude/amazing-thompson-ooufzn` @ `771a615` · Audit-only: no code, schema, dependency or business-logic changes were made. This file is the only addition._

---

## 0. Remediation status (updated 2026-12-20, session 7)

Fixed (tests in `TEST_RESULTS.md`): **S1, S2, F1, F2, E3, E2** (2026-12-19, labelled only — promotions still need a decision) · **E5, H1** (configurable; host still to be chosen), **H6, S6, F4, D1, D2** (bundled images + uploads; CDN/cache headers documented), **D3, D4, S9, F3, E6** (local multi-process; staging load test still advisable), Pint, stale docs, dead code (2026-12-20).
Groundwork done, decision still needed: **C1** (`CHECKOUT_ENABLED` switch — whether to launch paused), **C2** (policy pages ready to be written/published), **S5** (CSP report-only; enforce after staging), **D7/H2** (`benhur:health`, heartbeat, service templates — monitoring service still to choose).
Open, no decision needed: D5 (pg_trgm, only needed near 100k orders), F5 (manual screen-reader pass — needs a person with VoiceOver/NVDA). Open, owner decision: C1–C4, S3, S4, S7 (external breach-check service), S8, E4, D6, D7, H2–H5.

## 1. Executive summary

The application is a well-structured, server-authoritative Laravel + Inertia + React storefront with a mature admin atelier. **Engineering quality is high**: 195 PHPUnit tests and 10 Playwright flows pass, dependency audits are clean, no SQL-injection, XSS, CSRF or customer-data-isolation defects were found, and checkout/inventory logic is transactional with row locks and immutable order snapshots.

**It is not ready for a public launch**, for reasons that are mostly business and infrastructure rather than code:

| # | Launch blocker | Type |
| :-- | :--- | :--- |
| C1 | Checkout creates real orders that **cannot be paid** (no gateway), and those orders **hold stock indefinitely**. Combined with unthrottled, unverified registration, anyone could reserve the whole inventory | Owner decision + small code changes |
| C2 | **No terms of sale, privacy policy, shipping, returns/refund or contact/grievance pages**, although registration forces customers to "accept the terms of sale and privacy policy" | Owner / legal content |
| C3 | **No transactional mail provider**: password reset, order confirmation and newsletter double opt-in cannot reach customers in production | Owner decision |
| C4 | **GST treatment undecided**: prices are treated as final with no tax line and no invoices | Owner / tax advice |

After those, the most important technical items are: HTTPS/proxy configuration (H1), login/registration rate limits (H2), monitoring and backups (H3, H4), and customer-facing copy that promises things the system does not control (M1). The rest are medium/low improvements.

**Verdict:** suitable for a private preview or staging deployment once H1 is fixed; **not** suitable for taking public orders until C1–C4 are resolved.

---

## 2. Current architecture (verified)

| Layer | Implementation | Evidence |
| :--- | :--- | :--- |
| Application | One Laravel 13.48 app (PHP 8.3) serving Inertia 2 pages; no separate SPA/REST for page data | `routes/web.php`, `app/Http/Middleware/HandleInertiaRequests.php` |
| Frontend | React 18 + TypeScript (strict) + Vite 6, Tailwind v4 CSS-first theme, Framer Motion, RHF + zod 4, Recharts (admin only) | `resources/js`, `resources/css/app.css`, `package.json` |
| Database | PostgreSQL 16; 19 migrations; CHECK constraints on stock/price ≥ 0, movement reasons, newsletter status; FK indexes | `database/migrations/*` |
| Money | Decimal(12,2) columns; arithmetic in integer minor units (`App\Support\Money`); totals only in `App\Services\Pricing` | `app/Support/Money.php`, `app/Services/Pricing.php` |
| Auth | Laravel session auth; `role` (customer/admin) not mass-assignable; `admin` middleware runs before route-model binding | `app/Models/User.php:12-17`, `bootstrap/app.php` |
| Queue / mail | `database` queue; queued order confirmation (unique per order) and newsletter confirmation (encrypted); password reset sent synchronously; log mailer in development | `app/Jobs/SendOrderConfirmation.php`, `app/Mail/*` |
| Scheduler | Daily guest-bag prune; hourly unpaid-reservation expiry (disabled → no-op) | `routes/console.php:21,53` |
| Files | Admin uploads re-encoded to WebP on the local `public` disk; static brand images in `public/images` | `app/Services/ImageStorage.php:45` |
| Ops tooling | `benhur:check-consistency`, `benhur:create-admin`, `benhur:prune-orphaned-images`, `benhur:import-legacy`, CI workflow, runbook | `routes/console.php`, `.github/workflows/ci.yml`, `DEPLOYMENT_RUNBOOK.md` |

---

## 3. Verification performed (actual results)

| Check | Command | Result |
| :--- | :--- | :--- |
| Repository | `git status`, `git rev-parse HEAD origin/…` | Clean; HEAD = origin = `771a615`; `ztirde`, `youthful-lamport`, `main` are all ancestors (no work missing) |
| PHPUnit | `php artisan test` | ✅ **195 passed, 2347 assertions** (≈33 s) |
| TypeScript | `npx tsc -b` | ✅ exit 0 |
| Production build | `npm run build` | ✅ exit 0; warning: chunks > 500 kB (`app` 565 kB / 184 kB gzip; admin-only `AdminDashboardPage` 431 kB) |
| Browser flows | `scripts/browser-tests.sh` (Playwright, Chromium) | ✅ all 10 flows: checkout 12, admin-orders 13, account 13, admin 11, admin-editors 8, homepage-studio 8, password-reset 7, newsletter-dashboard 24, seo 9, a11y 42 checks |
| Accessibility | `tests/browser/a11y.cjs` (axe-core 4.14.1, WCAG 2.1 A/AA) | ✅ 0 violations on 25 pages + bag drawer + search overlay |
| Composer audit | `composer audit` | ✅ no advisories |
| npm audit | `npm audit` and `npm audit --omit=dev` | ✅ 0 vulnerabilities (both) |
| Static style | `vendor/bin/pint --test` | ❌ **exit 1** — style-only issues in 30 files (import order, unused imports, spacing). No logic findings |
| Responsive sweep (ad-hoc Playwright) | 25 pages × phone (iPhone 13) / tablet (iPad Mini) / desktop 1440 | ✅ 75 views: 0 horizontal overflow, 0 console errors, 0 failed requests; screenshots reviewed |
| Query count (ad-hoc, in a rolled-back transaction with +60 orders, +100 products) | 20 key pages | ✅ query counts identical before/after (11–26 per page) → no N+1; ❌ page weight grows with catalogue (see D1) |
| Mobile transfer size (ad-hoc, local, uncompressed dev server) | `/`, `/fragrances`, PDP | Home 4.3 MB (images 3.2 MB), catalogue 4.1 MB, PDP 2.2 MB |

**Not performed (and why):** Larastan/PHPStan (not installed — would be a dependency change); Lighthouse with network throttling (not installed); Firefox/Safari engines (only Chromium is available); real email delivery (no provider; forbidden); real payments (none exist); a true parallel-load checkout test (row-lock logic reviewed and tested sequentially only); manual screen-reader pass; running CI on GitHub (triggers only on PRs into `main`); any production infrastructure, backup or restore test (none exists; forbidden to connect).

---

## 4. Security findings

### Verified as sound (with evidence)

- **Authorization:** every `/admin…` route carries `admin` middleware, enforced before route-model binding; `AdminAuthorizationSweepTest` enumerates all admin routes (guest → login, customer → 403).
- **Customer data isolation:** every account query is scoped by `user_id` (`app/Http/Controllers/Account/*.php`, e.g. `AddressController.php:86`, `OrderController.php:28`); checkout confirmation is also scoped (`CheckoutController::confirmation`). Order numbers are random and non-sequential (`PlaceOrder::uniqueOrderNumber`).
- **SQL injection:** all 27 raw-SQL call sites either bind parameters or use constants; LIKE input is escaped (`addcslashes`).
- **XSS:** no `dangerouslySetInnerHTML`/`innerHTML`/`eval` in `resources/js`; no `{!! !!}` in HTML Blade templates (the only unescaped output is our own signed URL in plain-text mail parts); homepage links restricted to internal paths or `https://` (`HomepageRequest`).
- **CSRF:** Laravel token check on all web routes, no exceptions.
- **Uploads:** extension + MIME + 8 MB + dimension validation, GD decode/re-encode to WebP (strips metadata, neutralises polyglots), UUID names, admin-only, throttled (`ImageUploadController`, `ImageStorage`).
- **Password reset:** tokens hashed, 60 min, single use, throttled, no enumeration, sessions revoked (`PasswordResetTest`, 9 tests).
- **Newsletter consent:** double opt-in; signed, single-use, time-limited links; GET has no side effects; replay/expiry/forgery handled; per-address send caps; signed unsubscribe (`NewsletterTest`, 23 tests).
- **Secrets:** no `.env`, keys or credentials tracked or ever committed; `.env` ignored; demo login shortcuts render only when `APP_ENV=local` (`AuthenticatedSessionController.php:20`); seeder creates demo accounts only in local/testing.
- **Headers/caching:** nosniff, SAMEORIGIN, referrer and permissions policies, COOP, `no-store` on admin/account/checkout (`SecurityHeaders`, `SecurityHeadersTest`).
- **Dependencies:** composer and npm audits clean.

### Findings

| ID | Severity | Finding (verified unless marked *recommendation*) | Evidence | Business impact | Remediation | Owner approval |
| :-- | :-- | :--- | :--- | :--- | :--- | :-- |
| S1 | **High** | `POST /login` and `POST /register` have **no route throttle**. Login is limited only per `identifier\|ip` (5/min), so one IP can try unlimited different accounts (credential stuffing); registration can be scripted without limit | `routes/web.php:110,112`; `LoginRequest::throttleKey()` | Account takeover risk; fake-account spam (feeds C1) | Add per-IP throttles (e.g. login 20/min, register 5/min) with distinct prefixes; optionally a per-account limit independent of IP | No |
| S2 | Medium | Email address can be changed **without re-entering the password** | `ProfileController::update` | A stolen session can switch the email, then use password reset → permanent takeover | Require `current_password` for email changes; notify the old address | No |
| S3 | Medium | **No email verification** (`MustVerifyEmail` commented out) | `app/Models/User.php:5` | Accounts can be created with someone else's address; order emails go to unverified addresses; feeds C1 | Enable verification before checkout (or before first order) | **Yes** (affects checkout UX) |
| S4 | Medium | **No second factor for administrators** *(recommendation)* | No 2FA code present | One leaked admin password exposes all customer data and catalogue control | TOTP 2FA for admin accounts | Yes (process) |
| S5 | Medium | **No Content-Security-Policy** (deliberately deferred to the payment step) | TD-042 | Weaker defence-in-depth against injected scripts | Define CSP with nonces once the gateway's origins are known | No |
| S6 | Low | Login timing differs for unknown accounts (no hash check when the user is missing) | `LoginRequest::authenticate()` | Minor account-enumeration signal (registration already reveals existence via "email already exists") | Optional dummy hash check | No |
| S7 | Low | Passwords: minimum 8, no breached-password check | `RegisteredUserController`, `PasswordController` | Weak passwords accepted | `Password::min(8)->uncompromised()` | No |
| S8 | Low | Exact stock counts of every variant are public in the storefront catalogue prop | `ProductResource::forPublic`, `HandleInertiaRequests.php:63` | Competitors can track sales | Expose availability bands instead of counts | **Yes** |
| S9 | Low | Google Fonts loaded from Google | `resources/views/app.blade.php:21` | Visitor IPs shared with Google; extra origin for CSP | Self-host the two font families | No |

---

## 5. E-commerce and inventory integrity

### Verified as sound

- **Pricing:** clients send only variant ids and quantities (`CartController`); checkout re-prices from **locked** variant rows and refuses if the total differs from what the customer saw (`PlaceOrder.php`, "Prices in your bag have changed…"). Displayed price = variant price whenever variants exist (`ProductDetailPage.tsx:108-110`, `utils/catalogue.ts:97`); only products with variants can be published or bagged. **No scenario found where a customer is charged a different amount than displayed at checkout.**
- **Inventory:** stock decremented inside the checkout transaction under row locks taken in id order (no deadlocks), with a DB CHECK `stock >= 0` as the last line of defence; every change is in the inventory ledger; admin stock edits apply only the admin's delta under lock, so concurrent sales are not erased (`SaveProduct.php:50,96`).
- **Cancellation:** single action under a row lock, transition-checked, audited, restores reserved stock exactly once (`ChangeOrderStatus`; `OrderLifecyclePolicyTest` checks all 25 transitions).
- **Snapshots:** order lines store name, volume, SKU, unit price, line total and image; shipping address stored as JSON at order time — later catalogue edits do not change history.
- **Bag/wishlist:** server rows for guests (token) and accounts, merged on sign-in, quantities clamped to live stock; guest rows pruned daily.
- **Email duplicates:** order confirmation is a unique job per order, sent at most once (`confirmation_sent_at` stamped in the same transaction).
- **Consistency tooling:** `benhur:check-consistency` reports no inconsistencies on the seeded data.

### Findings

| ID | Severity | Finding | Evidence | Business impact | Remediation | Owner approval |
| :-- | :-- | :--- | :--- | :--- | :--- | :-- |
| E1 | **Critical** (launch) | **Orders are created but cannot be paid.** Checkout produces `Pending / unpaid` orders, and by owner decision they **hold stock until an admin cancels**. Any registered user (registration unthrottled, unverified — S1/S3) can place unpaid orders (10/min) and lock inventory indefinitely | `PlaceOrder.php` (`payment_status 'unpaid'`, `stock_reserved true`); TD-050; `routes/web.php:98,112` | Stock can be exhausted by abuse or abandoned orders; customers receive "order reserved" emails with no way to pay | Do not open public checkout until a gateway exists (step 8); interim options: switch checkout off behind a flag, require email verification, cap open unpaid orders per account | **Yes** |
| E2 | Medium | **"Sale price" in the product editor has no effect.** Admins can enter "Optional Promotional / Sale Price"; for variant products (all purchasable products) neither the storefront nor checkout uses it. Seed data already has one (Rose Centifolia, ₹22,500 — *higher* than its regular price) | `ProductEditorForm.tsx:1340`; `utils/catalogue.ts:96-100`; DB query | An admin believes a promotion is live when it is not (customers are not mis-charged — they pay the displayed variant price) | Remove the field or make it per-variant and wire it into Pricing | **Yes** (promotion rules) |
| E3 | Medium | **Hard-coded customer promises ignore store settings**: bag drawer says "complimentary **Parisian** courier delivery & **2** discovery vials" and "Complimentary signature gift wrapping & 2 discovery vials included" regardless of `complimentarySamplesCount` and `giftWrappingEnabled`; the default announcement bar promises vial + gift wrapping "with every order" | `CartDrawer.tsx:24,141`; homepage document `announcementBar.text` | Customers may be promised items/services the boutique has switched off or never offers (an Indian boutique promising "Parisian courier") | Read these from settings; review all promotional copy | Copy: **Yes** |
| E4 | Medium | **No customer notification on cancellation or dispatch** *(gap)* | Only order-confirmation mail exists | Customers learn of cancellations only by checking their account | Transactional status emails | **Yes** (communication policy) |
| E5 | Low | Order-confirmation SMTP call happens while the order row is locked | `SendOrderConfirmation.php:44-48` | A slow mail server briefly blocks admin status changes on that order | Claim/stamp in a short transaction, send outside it (accepting the documented at-least-once edge) | No |
| E6 | Low | True parallel checkout load not exercised *(recommendation)* | `TEST_RESULTS.md` (sequential last-unit test) | Locking design is sound on review; not load-proven | k6/Artillery test of 20 concurrent checkouts on the last units in staging | No |

---

## 6. Database and performance

### Verified as sound
Schema relationships and FK behaviour (`nullOnDelete` keeps order history; products soft-deleted); all FK columns indexed (TD-041); `orders.created_at`, `status`, `payment_status` indexed; admin orders, newsletter and audit lists paginated server-side; dashboard aggregated in SQL; **no N+1** (identical query counts with +60 orders/+100 products); key pages 11–26 queries, 15–90 ms locally.

| ID | Severity | Finding | Evidence | Business impact | Remediation | Owner approval |
| :-- | :-- | :--- | :--- | :--- | :--- | :-- |
| D1 | Medium | **Whole published catalogue embedded in every storefront page** (shared `catalog` prop): 24 KB at 6 products, **253 KB at 106 products**, every page | `HandleInertiaRequests.php:63`; measured in rolled-back transaction | Slower pages and higher mobile data use as the catalogue grows | Send only what each page needs (paginate catalogue; per-page props); keep shared prop small | No |
| D2 | Medium | **Images heavy**: catalogue JPEGs 390–730 KB at ~900×1200 px; no `srcset`/responsive sizes; no cache headers configured; phone home page **4.3 MB** (3.2 MB images) | `public/images/*`; measurement in §3 | Slow first visit on mobile networks; data cost | Convert to WebP/AVIF at 2–3 widths with `srcset`; long-lived cache headers / CDN | No |
| D3 | Low | Account order history and client dossier load all of a client's orders | `Account/OrderController.php:19`; `CustomerController::show` | Fine at boutique volume; heavy for high-volume clients | Paginate | No |
| D4 | Low | Phone-number login scans all users with `regexp_replace` | `LoginRequest.php:61` | Linear in user count | Store normalised digits in an indexed column | No |
| D5 | Low | Admin search uses `lower(col) LIKE '%term%'` (46 ms at 60k orders) | TD-041 | Acceptable until ~100k orders | `pg_trgm` index later | No |
| D6 | Medium | **Backups not implemented or tested** (runbook describes nightly `pg_dump` only) | `DEPLOYMENT_RUNBOOK.md §5` | Data loss risk at launch | Automated encrypted backups + a documented, rehearsed restore | **Yes** (hosting) |
| D7 | Medium | **Queue/scheduler reliability depends on infrastructure not yet defined**: `queue:work` must be supervised and `schedule:run` cron'd; no alert on failed jobs | `routes/console.php`; `failed_jobs` table exists | Emails silently not sent if the worker stops | Supervisor/systemd units; failed-job alerting | Yes (hosting) |

---

## 7. Frontend and customer experience

### Verified as sound
Responsive layouts on phone/tablet/desktop for 25 pages (no overflow, no console errors, no failed requests; screenshots reviewed); visual identity consistent (Cormorant/Inter, hairlines, ivory/ink/gold); WCAG 2.1 AA automated scan clean; skip link; visible focus rings; no nested interactive controls; loading/disabled states on forms; empty states for bag, wishlist, orders, search; not-found pages return HTTP 404; per-page titles/meta, sitemap, robots.

| ID | Severity | Finding | Evidence | Business impact | Remediation | Owner approval |
| :-- | :-- | :--- | :--- | :--- | :--- | :-- |
| F1 | Medium | **Prototype leftovers visible to customers**: footer "© … All rights reserved. **(Phase 1 Prototype)**"; public footer link "**Admin Atelier**"; account button "**Sign Out (Demo)**" | `StorefrontFooter.tsx:165,175`; `AccountLayout.tsx:47` | Looks unfinished; advertises the admin entrance (server auth still protects it) | Remove/relabel | No |
| F2 | Low | Admin-only leftovers: "Order Queue (**Milestone 5**)", "Products (**Milestone 4B**)", "Clients (Milestone 5)", "Full order fulfillment … arrive in Milestone 5" (already implemented) | `AdminDashboardPage.tsx:449,578,641,773` | Confusing for staff | Relabel | No |
| F3 | Low | Many tap targets under 24 px on phone (≈17 per page, mostly inline text links and small icons) | ad-hoc sweep | Harder to tap; WCAG 2.2 target-size guidance | Increase hit areas of icon buttons/footer links | No |
| F4 | Low | 429/403 on the newsletter confirm POST shows Inertia's generic error instead of a styled message | `NewsletterConfirmPage.tsx` | Rare (20/min throttle) | Render an error state | No |
| F5 | Low | Manual screen-reader pass not done *(recommendation)* | — | Automated checks cover ~⅓ of WCAG | VoiceOver/NVDA pass of checkout/account | No |

---

## 8. Deployment readiness

| ID | Severity | Finding | Evidence | Business impact | Remediation | Owner approval |
| :-- | :-- | :--- | :--- | :--- | :--- | :-- |
| H1 | **High** | **No trusted-proxy / HTTPS scheme configuration.** Behind a TLS-terminating load balancer (typical for PaaS/CDN), Laravel will see HTTP: asset and email URLs generated as `http://` (mixed content, broken styles/scripts), HSTS never sent (`SecurityHeaders` requires `isSecure()`), secure-cookie behaviour inconsistent | No `trustProxies`/`forceScheme` in `bootstrap/` or `app/` (grep) | Site may render broken or insecurely on first deploy | Configure `trustProxies` for the chosen host (and/or `URL::forceScheme('https')` in production); test on staging | No (needs hosting choice) |
| H2 | **High** | **No error monitoring or alerting**; logs to a single file (`LOG_STACK=single`); only `/up` health route | `.env.example:19`; `config/logging.php` | Production errors and failed emails go unnoticed | Error tracker (e.g. Sentry), daily/rotated logs or log shipping, uptime + failed-job alerts | **Yes** (service choice) |
| H3 | Medium | **No hosting/infrastructure artefacts** (no Docker/Procfile/nginx/supervisor config); hosting not chosen | repo root | Deployment not reproducible yet | Choose host; add infra-as-code and a staging environment | **Yes** |
| H4 | Medium | **Uploads on the local disk** (`Storage::disk('public')` hard-coded) | `ImageStorage.php:45` | On ephemeral or multi-instance hosting, uploaded images are lost | Configurable disk (S3/R2) + CDN | **Yes** (provider) |
| H5 | Medium | **CI workflow never executed** (triggers only on PRs into `main`) | `.github/workflows/ci.yml` | Pipeline correctness unproven | Run once via `workflow_dispatch` or a PR | **Yes** (Actions minutes) |
| H6 | Low | `.env.example` defaults are development values (`APP_DEBUG=true`, `LOG_LEVEL=debug`, `MAIL_FROM_ADDRESS=hello@example.com`); runbook documents production values | `.env.example:4,21,58`; `DEPLOYMENT_RUNBOOK.md §2` | Risk only if copied verbatim | Add `.env.production.example` or a deploy-time check | No |
| — | Info | Mail: SPF/DKIM/DMARC for the sending domain needed once a provider is chosen | — | Deliverability | Part of C3 | Yes |
| — | Info | Rollback procedure documented; all migrations have `down()`; FK-index migration rollback verified | `DEPLOYMENT_RUNBOOK.md §4`, TD-041 | — | Rehearse on staging | No |

---

## 9. Confirmed completed features (evidence in tests)

Server-authoritative catalogue (`CatalogueTest`); session auth, roles, admin guard (`AuthenticationTest`, `AdminAuthorizationSweepTest`); password reset + change password (`PasswordResetTest`, `AccountPasswordTest`); server bag/wishlist with guest merge (`CartTest`); transactional checkout with locks and snapshots (`CheckoutTest`, `ConsistencyCheckTest`); customer account — profile, addresses, orders (`AccountTest`); admin products/collections/uploads (`CatalogueTest`); admin orders with approved lifecycle, audited transitions and stock-restoring cancellation (`AdminOrderTest`, `OrderLifecyclePolicyTest`); clients directory + dossier, SQL dashboard (`AdminInsightsTest`, `DashboardAnalyticsTest`); inventory ledger (`InventoryLedgerTest`); storefront settings (`AdminSettingsTest`); Homepage Editorial Studio (`HomepageStudioTest`); audit trail (`AuditTrailTest`); order-confirmation email (`OrderConfirmationEmailTest`); newsletter double opt-in (`NewsletterTest`); SEO + sitemap (`SeoTest`); security headers (`SecurityHeadersTest`); orphaned-upload report (`OrphanedImagesTest`); admin bootstrap command (`CreateAdminCommandTest`); legacy data import (`LegacyImportTest`); WCAG AA automated (Playwright `a11y.cjs`).

## 10. Incomplete features

| Feature | State | Blocked on |
| :--- | :--- | :--- |
| Payment (sandbox → live), webhooks, awaiting-payment state | Not started (step 8) | Gateway choice |
| Shipping integration, AWB/tracking | Not started (step 14) | Provider choice |
| GST computation and invoices | Not started (step 15) | Tax confirmation |
| Returns/refunds workflow | Not started | Policy approval |
| Customer status emails (dispatch/cancellation) | Not started | Communication policy |
| Email verification, admin 2FA | Not implemented | Owner approval |
| Legal/policy/contact pages | Missing | Content |
| Marketing campaigns / mailing provider | Deliberately absent | Provider choice |
| Customer tiers rules, guest checkout | Open | Owner decisions |
| Per-variant promotions (see E2) | Field exists, unused | Promotion rules |
| Monitoring, backups, hosting, object storage | Not set up | Infrastructure choice |

Dead code / hygiene: `resources/js/pages/storefront/MilestoneView.tsx` is unused; `admin-auth.png` (prototype screenshot) tracked at repo root; `README.md`, `FRONTEND_ARCHITECTURE.md`, `BACKEND_INTEGRATION_GUIDE.md` still describe the Phase 1 localStorage architecture (verified that no business data is written to localStorage any more); Pint style issues in 30 files.

---

## 11. Critical blockers (must be resolved before public orders)

| ID | Blocker | Owner approval |
| :-- | :--- | :-- |
| C1 / E1 | Payment gateway (or disable checkout) — unpaid orders hold stock indefinitely and can be abused | **Yes** |
| C2 | Terms of sale, privacy policy, shipping, returns/refund and contact/grievance pages (registration already requires acceptance of terms that do not exist) | **Yes** (legal content) |
| C3 | Transactional mail provider + domain authentication (SPF/DKIM/DMARC) | **Yes** |
| C4 | GST treatment and invoicing | **Yes** |

## 12. High-priority fixes (technical, no business decision needed unless noted)

1. **H1** trusted proxies / HTTPS scheme for the chosen host.
2. **S1** per-IP throttles on login and registration.
3. **H2** error monitoring, log rotation, failed-job and uptime alerts *(service choice)*.
4. **D6/D7** backups with a rehearsed restore; supervised queue worker and scheduler *(hosting)*.
5. **F1 + E3** remove prototype leftovers; make delivery/sample/gift-wrap copy follow settings *(copy review)*.

## 13. Medium and low-priority improvements

Medium: S2 password confirmation for email change · S3 email verification *(approval)* · S4 admin 2FA *(approval)* · S5 CSP with the payment step · E2 sale-price field *(approval)* · E4 status emails *(approval)* · D1 trim the shared catalogue prop · D2 image optimisation + caching · H3 infra artefacts · H4 object storage *(approval)* · H5 run CI once *(approval)*.
Low: S6–S9 · E5–E6 · D3–D5 · F2–F5 · H6 · Pint formatting · stale docs · dead code.

## 14. Business decisions requiring owner approval

1. Payment gateway, and whether checkout stays open before payment exists (interim: disable or restrict).
2. GST treatment (inclusive?, rate/HSN, GSTIN, invoice format).
3. Shipping provider and delivery promises (what "complimentary courier" means; which samples/gift wrap are offered).
4. Legal pages content (terms, privacy, shipping, returns/refunds, grievance officer/contact).
5. Transactional mail provider and sending domain; mailing-list provider.
6. Email verification for customers; 2FA for administrators.
7. Customer communications on dispatch/cancellation.
8. Promotions: remove the product-level "sale price" or define per-variant promotions.
9. Whether to show exact stock counts publicly.
10. Hosting, object storage, monitoring service, backup retention.
11. Newsletter data retention; customer tiers; guest checkout; returns/refunds policy (already listed in the roadmap).

## 15. Prioritised remediation roadmap

| Phase | Scope | Depends on |
| :-- | :--- | :--- |
| **0 — This week (no decisions needed)** | S1 login/register throttles; F1/F2 prototype leftovers; E3 settings-driven copy (wording to be confirmed); S2 password for email change; Pint formatting; stale docs/dead code; E5 send-outside-lock | — |
| **1 — Infrastructure (staging)** | Choose host → H1 proxies/HTTPS, H3 infra-as-code, H4 object storage, D7 worker + scheduler, H2 monitoring/logging, D6 backups + restore drill, H5 run CI, transactional mail on staging (C3) | Hosting, mail provider |
| **2 — Legal & commerce** | C2 legal pages; C4 GST engine + invoices; C1 payment gateway sandbox → webhooks → awaiting-payment state → CSP (S5); revisit reservation expiry | Owner decisions 1–4 |
| **3 — Hardening & performance** | S3 email verification, S4 admin 2FA, D2 images/CDN, D1 catalogue payload, E4 status emails, E6 load test, F5 screen-reader pass | Approvals 6–7 |
| **4 — Launch** | Production deploy from runbook, smoke tests, monitoring watch, backup verification | Phases 1–2 complete |

---

_Every finding above was verified in code, by measurement or by an executed check unless explicitly marked "recommendation" or "gap". No severities were raised for hypothetical issues without a concrete code path._

# ACCEPTANCE CHECKLIST — MAISON BENHUR

Tick only with evidence (test name, command output or screenshot noted in `TEST_RESULTS.md`).

- [x] Runs as an integrated Laravel + React + Inertia application
- [x] Approved design and storefront functionality preserved after the routing migration (Playwright smoke + screenshots)
- [x] Laravel session authentication (customer) works; simulated auth removed (`AuthenticationTest`, Playwright `auth.cjs`)
- [x] Admin authorisation enforced server-side on every admin route, before route-model binding (`AdminAuthorizationSweepTest` enumerates all routes: guest → login, customer → 403)
- [x] Products, prices and inventory are server-authoritative — catalogue, variant prices and stock served from PostgreSQL and edited only via validated admin endpoints (`CatalogueTest`); bag and checkout price from live variant rows and ignore client prices (`CartTest`, `CheckoutTest`)
- [x] Cart and wishlist persisted server-side (guest token + account, merged on sign-in) — `CartTest`, Playwright `tests/browser/checkout.cjs`
- [x] Checkout creates orders transactionally with concurrency-safe stock decrements and price snapshots — `CheckoutTest` (row locks, changed-total refusal, double-submit, last-unit), Playwright `checkout.cjs`. Payment pending (step 8)
- [ ] Payment integration (sandbox) with verified webhooks — blocked on provider choice
- [ ] Shipping integration — blocked on provider choice
- [ ] GST/tax rules confirmed and implemented — blocked on business confirmation
- [x] Customer account workflows (profile, addresses, orders) on DB data — `AccountTest`, `AuthenticationTest`, Playwright `tests/browser/account.cjs`
- [x] Admin workflows on DB data: products, collections, image uploads (`CatalogueTest`), orders with audited transitions and stock-returning cancellation (`AdminOrderTest`), client directory and dashboard analytics (`AdminInsightsTest`), inventory ledger (`InventoryLedgerTest`), storefront settings (`AdminSettingsTest`), Homepage Editorial Studio (`HomepageStudioTest`, Playwright `homepage-studio.cjs`)
- [x] Business data persisted in PostgreSQL (catalogue, customers, orders, bag/wishlist, CMS, settings, inventory ledger)
- [x] Data migration from Phase 1 dataset tested and repeatable (`LegacyImportTest`; browser-held bags/wishlists handed over on first visit — `CartTest`, Playwright `checkout.cjs`)
- [x] Automated feature tests + browser tests pass — **189 PHPUnit tests** (2026-12-19); 10 Playwright flows via `scripts/browser-tests.sh` (checkout, admin-orders, account, admin, admin-editors, homepage-studio, password-reset, newsletter-dashboard, seo, a11y). CI workflow prepared (`.github/workflows/ci.yml`), not yet run on GitHub
- [x] Newsletter double opt-in (owner decision 2026-12-19): pending until confirmed; signed, single-use, 48 h links; GET does not confirm; replay/expired/forged links refused; unsubscribed addresses not silently re-subscribed; per-address resend cooldown; no enumeration; signed unsubscribe kept; no campaigns; provider configurable (`NewsletterTest` 17 tests, Playwright `newsletter-dashboard.cjs`)
- [x] Order lifecycle matches the approved provisional policy; no cancellation after dispatch; refused transitions change nothing; cancellation restores stock once (`OrderLifecyclePolicyTest`, `AdminOrderTest`)
- [x] Unpaid-order expiry disabled; no automatic cancellation or stock release (`OrderLifecyclePolicyTest::test_unpaid_reservation_expiry_stays_disabled`)
- [x] WCAG 2.1 AA automated scan clean on 25 pages + overlays; gold button base 5.76:1, hover 7.33:1, visible focus ring; no nested interactive controls (Playwright `a11y.cjs`)
- [ ] Returns / refunds workflow — needs a separately approved policy (owner decision 3)
- [ ] Manual screen-reader pass of checkout/account
- [x] Setup and deployment procedures documented — `CLAUDE.md` (development), `DEPLOYMENT_RUNBOOK.md` (production preparation; nothing deployed)

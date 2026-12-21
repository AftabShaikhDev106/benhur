# TEST RESULTS — BENHUR

## 2026-12-17 — Step 1: Laravel + Inertia foundation

**Baseline before migration:** `npm run build` ✅ (Vite 6, 1.14 MB single chunk). No test suite existed.

| Check | Command | Result |
| :--- | :--- | :--- |
| Typecheck | `npx tsc -b` | ✅ 0 errors |
| Production build | `npm run build` | ✅ built (pages code-split per Inertia page) |
| Feature tests | `php artisan test` | ✅ 11 tests, 100 assertions (PostgreSQL `benhur_test`) |
| Browser smoke (Playwright, Chromium) | scratch `smoke.cjs` against `php artisan serve` | ✅ home renders, catalogue → PDP via Inertia link, add-to-bag, admin guard redirect, demo admin login, admin sidebar navigation; **0 console/page errors** |
| npm audit | `npm audit` | ⚠️ `zod <4.6.6` high advisory (react-router advisory removed with the package) |

## 2026-12-17 — Step 2: schema, models, idempotent Phase 1 import

| Check | Result |
| :--- | :--- |
| `php artisan migrate:fresh --seed` then `db:seed` again | ✅ identical counts: 4 users (1 admin), 4 collections, 6 products, 13 variants, 3 orders, 4 items (0 unlinked), 2 addresses, 2 settings |
| `php artisan test` | ✅ 19 tests, 140 assertions |
| New tests (`LegacyImportTest`) | full import, idempotency, order snapshot + original timestamps, settings not clobbered, invalid records reported, variant-less product → Standard variant, Data-URL → storage (dedup, invalid rejected), raw localStorage dump via command incl. `--dry-run` |
| Bug found & fixed | import backups written in the same second overwrote each other → microsecond file names |

## 2026-12-17 — Step 4: session authentication & admin authorisation

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ 40 tests, 266 assertions |
| `AuthenticationTest` (21 cases) | guest redirects (account → `/login`, admin → `/login?mode=admin`), customer 403 on admin, admin access, email login (case/space-insensitive), phone login (any format), ambiguous phone rejected, wrong password, password-less imported accounts blocked, rate limiting, intended-URL rules for admins/customers, registration ignores `role`/`tier`, validation, guest-only pages, logout, no secrets in shared props, demo accounts hidden outside local, profile view/update/validation |
| Playwright `auth.cjs` (Chromium) | ✅ guest → login, wrong-password message, phone login returns to intended `/account/orders`, profile edit persists across reload, customer `/admin` → 403, sign-out, demo admin → `/admin`; no unexpected console errors |
| Bugs found & fixed | in-memory `User` had `role = null` before refresh (added model attribute defaults); admin login honoured a stale storefront intended URL (intended URLs now filtered by area) |

## 2026-12-17 — Steps 3 + 5: server catalogue & admin catalogue CRUD

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ 61 tests, 461 assertions |
| `CatalogueTest` (21 cases) | storefront gets published products only, in the frontend shape; price/stock derived from variants; draft collections hidden; drafts shared only with admins inside `/admin`; create with variants; customers/guests cannot write; publish-completeness rules vs. incomplete drafts; SKU uniqueness across products and variants and duplicate volumes; Data-URL / `javascript:` image references rejected; variant sync by id (keep/add/remove, order); SKU swap between variants; **stock edits applied as deltas so concurrent sales are kept**; status toggle refuses incomplete publish; flags; duplicate → draft with fresh slug/SKUs and zero stock; soft delete keeps order-item snapshots; collection assignment sync and delete keeps products; collection validation; image upload (admin-only, re-encoded WebP, rejects non-images, tiny images, path traversal); cache invalidation |
| `npm run build` | ✅ (main chunk size warning unchanged) |
| Playwright `catalogue.cjs` (Chromium) | ✅ demo admin edits Ambre Impérial name, uploads a JPEG (stored as WebP), publishes; storefront PDP shows the new name and the uploaded image; no console errors |
| Bugs found & fixed | upload endpoint returned an absolute `APP_URL` URL that the image-reference rule rejected (the fake test disk hid it) — uploads now return root-relative `/storage/…` paths; stale "AVIF · Max 2 MB" upload copy corrected to the server's real limits |

## 2026-12-18 — Session 2: inherited-baseline verification

Environment: fresh container, branch `claude/amazing-thompson-ztirde` fast-forwarded to `f44e3e2`. `composer install` (≈ 8 min, git-clone fallback), `npm ci`, PostgreSQL 16 started, role/DBs created, `php artisan migrate --seed`.

| Check | Result |
| :--- | :--- |
| `php artisan test` on fresh clone | ❌ aborted: `Test directory "tests/Unit" not found` (empty dir not tracked) |
| `php artisan test --testsuite=Feature` before `npm run build` | ❌ 41/61 — `ViteManifestNotFoundException` (tests depended on built assets) |
| `npm run build` | ✅ |
| `php artisan test --testsuite=Feature` after build | ✅ 61 tests, 461 assertions |
| Playwright baseline (home, catalogue → PDP, `/admin` guard) | ✅ 0 console errors |

Both fresh-clone failures fixed this session (TD-025).

## 2026-12-18 — Steps 6, 7, 9: bag & wishlist, checkout, customer account

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **95 tests, 926 assertions** (Unit + Feature, PostgreSQL `benhur_test`) |
| `MoneyTest` (unit, 3) | decimal ↔ paise conversion, invalid input rejected |
| `CartTest` (14) | guest add + server-priced summary; client prices ignored; live price after admin change; stock clamping on add/update; sold-out/draft/unknown variants refused; unpublished / stock-drop lines flagged and only reducible; account bag persisted; guest bag + wishlist merged on login (clamped) and on registration; bags isolated between customers; wishlist idempotent + published-only; Phase 1 localStorage import by legacy id; guest rows stored in DB (not session payload) and isolated; prune command keeps account bags |
| `CheckoutTest` (11) | guest → login, empty bag → bag; checkout page props; server-priced order with snapshot, stock decrement, bag emptied, address saved, confirmation page; shipping fee below threshold; refusal on changed total (no side effects); refusal on insufficient stock / unpublished (no side effects); second submit can't duplicate; last unit can't be sold twice (sequential, locked path); own saved address only; address validation incl. Indian PIN; confirmation private to buyer |
| `AccountTest` (6) | overview counts; order history/detail scoped to account (by number and id; others' orders not disclosed); address CRUD keeps exactly one default; validation; cross-account address writes → 404; guest redirect |
| `npx tsc -b` | ✅ 0 errors |
| `npm run build` | ✅ (main chunk size warning unchanged) |
| Playwright `tests/browser/checkout.cjs` | ✅ legacy localStorage wishlist consumed; PDP add-to-bag → drawer; bag page server lines, no tax line; quantity persisted across reload; guest checkout → login → back to `/checkout` with merged bag; client PIN validation; order placed → `/checkout/confirmation/MB-2026-…`; unpaid notice; bag emptied; 0 console errors |
| Playwright `tests/browser/account.cjs` | ✅ overview, order history → detail, unknown order → not found, address add (persists across reload), set default, remove, one default remains; 0 console errors |
| Playwright `tests/browser/admin.cjs` | ✅ admin guard → login → dashboard, product list from DB, storefront for admin; 0 console errors |
| Bugs found & fixed | (1) guest bag lines lost when two requests overlapped (session payload overwrite) → DB rows + guest token; (2) checkout form name/phone empty right after login (store not yet re-synced) → read `usePage().props`; (3) wrong expectation in a new test (₹16,000 qualifies for free shipping) |

## 2026-12-18 — Session 3: step 10 (admin orders, clients, dashboard on DB)

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **108 tests, 1105 assertions** |
| `AdminOrderTest` (10) | guests → admin login, customers 403 on list/detail/status (no side effects); list/search (number, name/email, case-insensitive, `%` escaped)/status/payment filters/sort/pagination; detail props incl. allowed transitions + events, unknown number 404; forward transitions audited with actor + note, invalid/terminal/after-dispatch cancel refused, fulfilment doesn't touch stock; cancellation returns stock exactly once; cancelling from Processing returns stock; imported order cancel leaves inventory unchanged; deleted variant tolerated; expiry disabled by default; expiry when configured cancels only Pending/unpaid/expired, as system, idempotent |
| `AdminInsightsTest` (3) | dashboard + clients admin-only; dashboard gets all DB orders (with items) and customers (no secrets); lifetime value aggregated per account excluding cancelled, admins excluded |
| `AuthenticationTest::test_login_is_rate_limited` | was flaky (expected "60 seconds", got 59 at a second boundary) → asserts 59 or 60 |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright `checkout.cjs` | ✅ ×3 consecutive runs (previously failed: the legacy-wishlist hand-over was cancelled by an early click — fixed, TD-029) |
| Playwright `admin-orders.cjs` (new) | ✅ dashboard renders from DB; list; server-side search + URL filters; Pending filter → dossier; Begin Processing; Cancel → Confirm; no actions after cancel; client directory; 0 console errors. DB check around the run: checkout order qty 2, variant stock 4 → **6 after admin cancellation** |
| Playwright `account.cjs`, `admin.cjs` | ✅ 0 console errors |

## 2026-12-18 — Session 3: inventory ledger (step 10)

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **111 tests, 1141 assertions** |
| `InventoryLedgerTest` (3) | checkout sale (−2, stock_after 3, order + buyer) and cancellation restock (+2, stock_after 5, order + admin) recorded; atelier edit records the applied delta as an adjustment and a new variant's stock as initial, unchanged variants record nothing; `/admin/inventory` admin-only, lists all variants, filters movements by flacon |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright `checkout.cjs` → `admin-orders.cjs` (inventory steps added) | ✅ inventory lists flacons; ledger shows the cancellation restock from the admin-cancelled checkout order; 0 console errors |
| Playwright `account.cjs`, `admin.cjs` | ✅ 0 console errors |

## 2026-12-18 — Session 3: storefront settings (step 10) + final regression

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **114 tests, 1182 assertions** (Unit 3 + Feature 111) |
| `AdminSettingsTest` (3) | admin-only (guest redirect, customer 403 on view and save, no change); save normalises email, ignores currency (stays INR); new shipping fee/threshold and low-stock threshold reach bag pricing and shared settings (₹8,000 bag → ₹600 shipping, ₹8,600 total); validation of name, email, phone, negative fee, fractional count, 3-decimal money |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright `admin.cjs` (settings steps added) | ✅ save, persists after reload, client validation; 0 console errors |
| Playwright `checkout.cjs` → `admin-orders.cjs`, `account.cjs` | ✅ 0 console errors |

## 2026-12-18 — Session 4: Homepage Editorial Studio (step 10 complete)

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **119 tests, 1247 assertions** |
| `HomepageStudioTest` (5) | guest redirect / customer 403 on view and publish (document unchanged); studio receives saved document; edit + trim, hide announcement, single pillar, move newsletter first, hide bestsellers, curated shelf order, unknown keys dropped, orders normalised 1..10 — and the public `/` props reflect it; rejects `javascript:` and `//host` links, `data:` and `http:` images, empty heading, missing/duplicate sections, duplicate positions, zero pillars — nothing persisted; only published fragrances curatable |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright `homepage-studio.cjs` (new) | ✅ studio renders; unsafe link refused with field error; hero image upload → `/storage/homepage/…webp`; hide section, reorder, curate shelf; publish; public homepage shows new heading and uploaded image; 0 console errors |
| Playwright `checkout.cjs` → `admin-orders.cjs`, `account.cjs`, `admin.cjs` | ✅ 0 console errors |

## 2026-12-18 — Session 4: password reset (step 11A)

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **127 tests, 1306 assertions** |
| `PasswordResetTest` (8) | guest-only pages with token/email props; identical response for known/unknown email, one notification only to the real account; token stored hashed (not plaintext, `Hash::check` matches); valid token resets once, revokes DB sessions, sign-in with new password; reuse, wrong token, other email and 61-minute-old token refused; password rules; password-less imported client can set one; request endpoint rate-limited (6th → 429); mailed link targets `/reset-password/{token}?email=…` |
| Playwright `password-reset.cjs` (new) | ✅ login → "Forgot your password?" → generic confirmation → link read from the log mailer → new password → success notice → sign in with new password → reused link refused; 0 console errors |
| Playwright `admin.cjs`, `account.cjs`, `checkout.cjs` | ✅ 0 console errors |

## 2026-12-18 — Session 4: order-confirmation email (step 11B)

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **131 tests, 1320 assertions** |
| `OrderConfirmationEmailTest` (4) | checkout queues exactly one job for the new order; refused checkout queues nothing (and `PlaceOrder` throws); email sent once, `confirmation_sent_at` stamped, two extra job runs send nothing; rendered email has order number in subject/body, product, "× 2", ₹16,000, address, gift note, "no payment has been taken", never "payment received"; customer-supplied `<script>`/`<img onerror>` escaped |
| Dev end-to-end (database queue + log mailer) | Playwright checkout → 1 row in `jobs` → `queue:work` ran `SendOrderConfirmation` once → email for the order number in `laravel.log` (count 1), `confirmation_sent_at` set → second worker run: still 1 email |
| Email rendering | Rendered HTML screenshotted in Chromium: Benhur header, unpaid notice, line, totals, address, gift note, CTA |

## 2026-12-18 — Session 4 checkpoint: authorization sweep, audit, full regression

| Check | Result |
| :--- | :--- |
| `AdminAuthorizationSweepTest` (2, new) | every `/admin…` route has `admin` middleware; for all 30+ route/method pairs guests → login redirect and customers → 403. **First run failed**: guest `GET /admin/orders/1` returned 404 (binding ran before authorization) → fixed (TD-035) |
| `php artisan test` | ✅ **133 tests, 1430 assertions** |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright (fresh seed each): `checkout` → `admin-orders`, `account`, `admin`, `homepage-studio`, `password-reset` | ✅ all, 0 console errors |
| `composer audit` | ✅ no advisories |
| `npm audit --omit=dev` | ⚠️ 1 high: `zod < 4.6.6` (client-side only; TD-036) |

## 2026-12-19 — Session 5: newsletter, dashboard SQL aggregation, audit trail

Fresh sandbox (PostgreSQL 16 started, role + `benhur`/`benhur_test` DBs created, `composer install` from source, `npm ci`, `php artisan storage:link`).

| Check | Result |
| :--- | :--- |
| `php artisan test` | ✅ **155 tests, 1722 assertions** |
| `NewsletterTest` (7, new) | persisted lower-cased; repeat subscription keeps one unchanged row; empty/invalid/over-long email and unknown source refused (nothing stored); 7th request/min → 429; signed link `GET` shows confirmation and changes nothing, `POST` unsubscribes, re-subscribe restores the same row; unsigned and cross-id signatures → 403; admin list admin-only, status/search filters, `%` literal, invalid status refused; CSV header, status filter honoured, `=cmd@…` exported as `'=cmd@…` |
| `DashboardAnalyticsTest` (8, new) | 18:29 vs 18:31 UTC split into yesterday/today in IST, +100 % vs yesterday; revenue excludes Cancelled, counts include it, AOV, status shares; no-baseline → null; 7-day/12-month buckets, empty series without orders; prior-period −50 % / +50 %, new clients; YTD previous span and 29 Feb → 28 Feb; top sellers ranked by line revenue incl. a deleted product's snapshot line, Cancelled lines ignored; latest five orders in range with items; `?range=today` drives the Inertia prop, invalid range refused |
| `AuditTrailTest` (7, new) | settings change records actor, email, IP, only changed fields; identical save records nothing; refused/unauthorised writes record nothing; homepage publish lists changed sections; product edit records description but not stock; price change appears under `variants`; status/flag/duplicate/delete entries; collection status + delete; `/admin/audit` admin-only, area/search filters, invalid area refused; diff ignores `"450.00"` vs `450`, clips long values |
| `AdminInsightsTest` (updated) | dashboard prop no longer contains `orders`/`customers`; ≤ 5 recent clients without password fields |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| Playwright `newsletter-dashboard.cjs` (new) | homepage + footer forms (client validation, server confirmation), dashboard renders server report, range switch to `year`/`today` (URL + labels), refresh keeps range, admin list + search, CSV download honours filter, signed unsubscribe confirm, tampered signature refused, status visible to admin; 0 console errors |
| Playwright `admin.cjs` (audit steps added) | settings change visible in `/admin/audit`, area filter; 0 console errors |
| Playwright `checkout` → `admin-orders`, `account`, `homepage-studio`, `password-reset` | ✅ 0 console errors. `homepage-studio` first failed with a 403 on `/storage/homepage/…webp` — the fresh sandbox lacked the `public/storage` symlink; after `php artisan storage:link` it passes (setup step added to CLAUDE.md, not a code defect) |

## 2026-12-19 — Session 5: consistency check, index review, reset email, zod 4

| Check | Result |
| :--- | :--- |
| `ConsistencyCheckTest` (2, new) | real checkout + cancellation → no findings, exit 0; planted line/subtotal, total, unknown status, unreleased cancellation, released-but-active, ledger drift ("stock 40, ledger says 3") and empty order each reported alone; command prints the table, exits 1, changes nothing |
| `benhur:check-consistency` on the seeded DB | "No inconsistencies found (8 checks)" |
| EXPLAIN ANALYZE, 60k orders / 120k lines (scratch DB, dropped afterwards) | before → after FK indexes: order lines 8.97 → 0.09 ms, account history 6.07 → 0.24 ms; unchanged: order search 46 ms (seq, trigram deferred), client totals 36 ms, top sellers 90d 31 ms, dashboard totals ≈ 5 ms, order list p1 0.08 ms. Migration rolled back and re-applied cleanly |
| `PasswordResetTest` (+1) | branded subject, heading, "valid for 60 minutes", action URL in body, first name HTML-escaped |
| Branded reset email | rendered HTML screenshotted in Chromium; Playwright `password-reset.cjs` still reads the link from the log mailer ✅ |
| zod 4.6.7 / resolvers 5.9.2 | `npx tsc -b` ✅ after fixes; `npm run build` ✅; Playwright `admin-editors.cjs` (new: price > 0, sale-price union, integer stock, save + reload, collection display order, save) ✅ |
| `php artisan test` | ✅ **158 tests, 1739 assertions** |
| Playwright full set, fresh seed each (exit codes) | checkout 0, admin-orders 0, account 0, admin 0, admin-editors 0, homepage-studio 0, password-reset 0, newsletter-dashboard 0 — 0 console errors |
| `npm audit --omit=dev` / `composer audit` | ✅ 0 vulnerabilities / ✅ no advisories |

## 2026-12-19 — Session 5: security review / headers

| Check | Result |
| :--- | :--- |
| `SecurityHeadersTest` (3, new) | storefront: nosniff, SAMEORIGIN, referrer policy, permissions policy, no HSTS over HTTP, cacheable; `/admin`, `/account`, guest redirect from `/admin/orders` all `no-store` + headers; unknown URL carries headers; password hash / `"password":` / `"remember_token"` absent from account page HTML. **First run failed**: the guest admin redirect had no headers (admin guard sorted ahead of the web group) → middleware made global |
| `php artisan test` | ✅ **161 tests, 1761 assertions** |
| Playwright full set (fresh seed each) | all 8 scripts exit 0 |

## 2026-12-19 — Session 5: CI / runbook (step 16)

| Check | Result |
| :--- | :--- |
| `CreateAdminCommandTest` (3, new) | creates admin (email normalised, hashed password via hidden prompt); refuses < 12-char password, mismatched repeat, invalid email (no user created); promoting a client needs confirmation (declined → unchanged) |
| `scripts/browser-tests.sh` (new) | ✅ all 8 flows, exit 0 (checkout 12, admin-orders 13, account 9, admin 10, admin-editors 8, homepage-studio 8, password-reset 7, newsletter-dashboard 17 checks) |
| `.github/workflows/ci.yml` (new) | YAML parsed; **not executed** — it runs only on pull requests into `main` / manual dispatch, and none was triggered from this session |
| `php artisan test` | ✅ **164 tests, 1782 assertions** |

## 2026-12-19 — Session 5: SEO metadata + sitemap

| Check | Result |
| :--- | :--- |
| `SeoTest` (4, new) | fragrance HTML has its own `<title inertia>`, description, canonical without query string, `og:type=product`, `index, follow`; customer text with `<script>` escaped; `seo` prop on Inertia pages; bag/login/admin/draft/unknown slug → `noindex, nofollow`; sitemap is valid XML with 3 + published collections + published fragrances (draft excluded); robots disallows private areas and points to the sitemap |
| `php artisan test` | ✅ **168 tests, 1875 assertions** |
| Playwright `seo.cjs` (new) | home title; client visit to a fragrance updates title/canonical; exactly one title/description/canonical after the visit; bag noindex; sitemap served; 0 console errors |
| `scripts/browser-tests.sh` | ✅ all 9 flows exit 0 |

## 2026-12-19 — Session 5: accessibility

| Check | Result |
| :--- | :--- |
| axe-core 4.14.1, WCAG 2.1 A/AA, first scan (21 pages) | ❌ `color-contrast` (gold button 3.76:1 on `/`, `/login`), `label-content-name-mismatch` (bag button on every storefront page; account link when signed in) |
| After fixes — `tests/browser/a11y.cjs` (new, 24 pages + bag drawer + search overlay) | ✅ 0 violations (second run had caught `ink-400` helper text on `/admin/homepage` → fixed); first Tab = "Skip to content", Enter moves focus to `#main-content` |
| `php artisan test` | ✅ 168 tests |
| `scripts/browser-tests.sh` | ✅ all 10 flows exit 0 (a11y: 29 checks) |

## 2026-12-19 — Session 5: change password

| Check | Result |
| :--- | :--- |
| `AccountPasswordTest` (5, new) | guest redirected; change succeeds, remember token rotated, other DB session deleted, still signed in (first run failed: session cleanup was conditional on the session driver — made unconditional); wrong/empty current, too short, mismatched, unchanged password refused in the `password` bag; password-less imported client can set one; 7th attempt/min → 429 |
| `php artisan test` | ✅ **173 tests, 1921 assertions** |
| Playwright `account.cjs` (password steps added) | wrong current password refused, change succeeds, sign-in with the new password; 0 console errors |
| Playwright `a11y.cjs` | ✅ profile page still clean with the new form |

## 2026-12-19 — Session 5: client dossier

| Check | Result |
| :--- | :--- |
| `AdminInsightsTest::test_client_dossier_shows_profile_addresses_and_orders` (new) | guest → login, client → 403; admin sees profile (no password field), all orders, summary count and lifetime value (revenue statuses), addresses; admin id and unknown id → 404. Authorization sweep covers the new route |
| `php artisan test` | ✅ **174 tests, 1948 assertions** |
| Playwright `admin.cjs` (+ dossier step), `a11y.cjs` (+ dossier page) | ✅ |

## 2026-12-19 — Session 5: orphaned uploads

| Check | Result |
| :--- | :--- |
| `OrphanedImagesTest` (new) | references kept: product main + additional, soft-deleted product, collection hero, homepage document, order-line snapshot, file younger than grace period, files outside upload folders; the single orphan is reported, not deleted without `--force`, deleted with `--force`; second run reports none |
| Dev sandbox dry run | `--grace-hours=1`: "No orphaned uploads found" (the Playwright uploads were < 1 h old, inside the grace period); `--grace-hours=0` is clamped to 1 h by the command, so the same result; nothing deleted |
| `php artisan test` | ✅ 175 tests |

## 2026-12-19 — Session 5: fixes from independent code review

| Check | Result |
| :--- | :--- |
| `NewsletterTest::test_csv_export_includes_every_row_beyond_one_chunk` (new) | 1,203 rows with shuffled dates → 1,203 unique rows. **Verified it fails without the fix** (1,504 rows, duplicates) |
| `NewsletterTest::test_newsletter_limit_is_not_consumed_by_other_throttled_routes` (new) | 8 wishlist requests then newsletter succeeds. **Verified it fails with the old unprefixed throttles** |
| `NewsletterTest` (updated) | unsubscribed address stays unsubscribed when re-entered in the form; `|cmd` and ` =1+1` CSV cells neutralised |
| `AuditTrailTest` (updated) | `"24500.00"` vs `"24500.0"` equal; `"0012"` → `"12"` recorded; `"450.00"` → 451 recorded |
| `PasswordResetTest` (updated) | plain-text part contains the action URL and no HTML |
| `php artisan test` | ✅ **177 tests, 1977 assertions** |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| `scripts/browser-tests.sh` | ✅ all 10 flows exit 0 |
| Real 404 for unknown/unpublished fragrance & collection slugs (follow-up) | `SeoTest` asserts 404 + Inertia component for unknown fragrance, draft fragrance, unknown collection and 200 for published ones; `InertiaRoutingTest` now seeds before requesting a detail page; Playwright `seo.cjs` checks HTTP 404 + "Composition Unavailable" + noindex (first run failed only on the browser's console log of that intentional 404 — filtered; full suite then 10/10); manual client visit to a fragrance unpublished after page load rendered the not-found page without the Inertia error modal; `php artisan test` ✅ 177 tests |

## 2026-12-19 — Session 6: owner decisions (newsletter double opt-in, lifecycle, expiry, gold button)

| Check | Result |
| :--- | :--- |
| Git pre-check | `ooufzn` contains `ztirde` (ancestor, 0 missing commits); clean; equal to origin `0535e1b` |
| `NewsletterTest` (17; rewritten for double opt-in) | pending row + exactly one queued confirmation email; DB stores sha256 of the token, URL carries `expires` + `signature`; GET shows confirm step and changes nothing; POST subscribes once, replay → "already subscribed"; expired link (49 h) → `expired`, stays pending; tampered signature, altered expiry, other id, unsigned → 403; resend within 10 min sends nothing, after cooldown a new link replaces the old (old → `used`); identical responses for member and stranger, member gets no email; unsubscribed address re-submitted stays unsubscribed and only the emailed link re-subscribes it; unsubscribing a pending address kills its link; HTML + text email content; unknown provider refused; admin list `pending` count/filter, token never in props, CSV excludes unconfirmed; CSV > 500 rows; throttles; CSV cell neutralisation |
| `OrderLifecyclePolicyTest` (4, new) | transition map equals the approved policy; all 25 pairs via `ChangeOrderStatus` (allowed → one audit event, Cancelled restores 1 unit; refused → no status/event/stock change); admin cannot cancel Dispatched/Delivered; customer 403; expiry unconfigured, command reports "disabled", year-old unpaid order stays Pending with stock held |
| `php artisan test` | ✅ **189 tests, 2293 assertions** |
| `npx tsc -b` | ✅ (first attempt after the ButtonLink conversion had unused-import errors that a pipe in my check masked — fixed before commit) |
| `npm run build` | ✅ |
| Playwright `newsletter-dashboard.cjs` (24 checks) | form asks to confirm by email; still pending; `queue:work` delivers the email to the log mailer; signed link opens confirm step (GET → still pending); Confirm → subscribed; reopening the link → "Already Subscribed", no button; admin shows "awaiting confirmation"; unsubscribe flow; 0 console errors |
| Playwright `a11y.cjs` (41 checks) | 25 pages + overlays 0 WCAG A/AA violations; gold text 5.76:1; hover rgb(106,79,46) 7.33:1; focus ring solid 1 px rgb(212,188,139); single Tab stop; 0 nested interactive elements on `/`, `/fragrances`, `/wishlist`, `/cart`; card action focusable and slid into view. First probe found the ring computed as `outline-style: none` (Tailwind v4 `focus:outline-none` overrides the variable) → fixed with `outline-solid` |
| `scripts/browser-tests.sh` | ✅ all 10 flows exit 0 |
| `npm audit --omit=dev` / `composer audit` | ✅ 0 vulnerabilities / ✅ no advisories |

## 2026-12-19 — Session 6: fixes from independent review of the double opt-in work

| Check | Result |
| :--- | :--- |
| New `NewsletterTest` cases (6) | unsubscribed address resubmitted 30× over 15 h → 1 email, stays unsubscribed; any address ≤ 3 confirmations per rolling 24 h, 4th after a day; expiry enforced server-side (shorter policy wins over a still-valid signature); unknown id → 403 on GET and POST; email includes the decline link and is `ShouldBeEncrypted` + `deleteWhenMissingModels`, declining kills the pending link; CSV export defaults to subscribed only, `?status=pending` explicit |
| Defects found while testing | (1) 500 on resend — new `confirmation_window_started_at` lacked a datetime cast → added; (2) unsubscribed cooldown counted the original sign-up email, blocking a genuine rejoin → only sends since the opt-out count |
| `php artisan test` | ✅ **195 tests, 2348 assertions** |
| `npx tsc -b` / `npm run build` | ✅ / ✅ |
| `scripts/browser-tests.sh` | ✅ all 10 flows exit 0 (a11y 42 checks: gold ring gold-300 on the dark hero, ink on the ivory login page) |
| `npm audit --omit=dev` / `composer audit` | ✅ / ✅ |

## 2026-12-20 — Session 7: pre-launch audit remediation (no-decision items)

Environment: fresh sandbox; PostgreSQL 16 started, role/databases created, `.env` from example (password generated locally, not committed), `composer install`, `npm ci`, `migrate --seed`, `storage:link`. Baseline at `306f320`: **207 tests / 2485 assertions ✅**, `tsc` ✅.

| Item | Tests / evidence | Result |
| :--- | :--- | :--- |
| E5 mail outside lock | `OrderConfirmationEmailTest`: no open transaction at `MessageSending`; failed send leaves order unstamped; stamp written by another attempt during the send is kept (verified it **fails** with an unconditional update); `WithoutOverlapping` key/expiry | ✅ |
| Pint | `vendor/bin/pint --test` | ✅ (was ❌ in 32 files) |
| H1 proxies / https | `TrustedProxyTest` (6): forwarded headers ignored by default (IP not spoofable), trusted range honoured, out-of-range proxy ignored, HSTS behind trusted TLS proxy in production, forced https, forwarded host ignored when https is forced | ✅ |
| H6 config check | `ProductionConfigCheckTest` (5): production values pass; dev defaults fail naming each setting; warnings alone exit 0; `TRUSTED_PROXIES=*` flagged; DB password and APP_KEY never printed. Local run lists 7 errors + 2 warnings as expected | ✅ |
| S6 login timing | `AuthenticationTest`: exactly one hash check for unknown email, imported password-less account, known-wrong and phone identifiers (fails on the old code) | ✅ |
| F4 form errors | `InertiaErrorResponseTest` (5): throttled POST, forged confirm POST, PUT and DELETE → **303** back with `errors.request`, 419, plain requests keep 429/403/419. Playwright `form-errors.cjs` (6): inline message + layout notice, dismissible, no modal | ✅ |
| D1 catalogue once-prop | `CatalogueOncePropTest` (7): first visit sends it with versioned key; skipped when held; any write → new version → resent with new stock; version moves only after commit, not on rollback; cache keyed by version; explicit reload; admin gets `adminCatalog` only. Playwright `catalog-once.cjs` (10): skip, resend after rename, draft never on storefront after the atelier. Measured 13,206 B → 4,033 B per later visit (6 products) | ✅ |
| D2 images | `ResponsiveImagesTest` (3) + upload test (sibling dimensions) + orphan siblings test; Playwright `images.cjs` (10): no broken images on 4 pages, variants used, no original JPEG on phone; `homepage-studio.cjs` uploaded hero served from a WebP variant. `perf-measure.cjs` iPhone 13 first view: `/` 4,316 → 1,509 KB, `/fragrances` 4,139 → 1,225 KB, PDP 2,227 → 1,082 KB; visual side-by-side showed no visible difference | ✅ |
| Hygiene | dead services removed; `tsc` + build | ✅ |
| Independent review (subagent) | found 302-after-PUT/DELETE bug, forwarded-host reset-link risk, cache race, weak test — fixed in `a79e565` | ✅ |
| `php artisan test` (at `dddded0`) | **239 tests / 2664 assertions** | ✅ |
| `scripts/browser-tests.sh` | **14 flows** (12 previous + `form-errors`, `catalog-once`, `images`) all pass — last full run before the upload-variant commit; studio/editors/images re-run after it | ✅ |

Correction: commit `a79e565`'s message says "239 PHPUnit tests"; at that commit the suite had **235** (239 was reached two commits later). Commits are pushed and not rewritten.

## 2026-12-20 — Session 7 (continued): D2 uploads, D4, D3, S9, F3, E6

| Item | Tests / evidence | Result |
| :--- | :--- | :--- |
| D2 upload variants | upload test: stored as `-full.webp` 1200×1600, siblings 480×640 / 960×1280 / 1200×1600 (never upscaled); `OrphanedImagesTest`: siblings kept with a referenced original, deleted with an orphaned one (Deleted 4); `homepage-studio.cjs`: public hero served from `-1600.webp` with a `960w` candidate | ✅ |
| D4 phone index | EXPLAIN on 50,000 synthetic users (rolled back): seq scan 34.96 ms → index scan 0.022 ms; `AuthenticationTest` asserts the planner uses `users_phone_digits_index` with the shared expression; rollback + re-migrate clean | ✅ |
| D3 pagination | `OrderHistoryPaginationTest` (2): 10/page newest first, last page, no cross-account rows, dossier 15/page with SQL totals equal to in-memory totals over 30+ orders; visual check of the control | ✅ |
| S9 fonts | `images.cjs`: Cormorant Garamond + Inter loaded, **0 third-party requests**; typography screenshot unchanged; `npm audit --omit=dev` 0, `composer audit` clean | ✅ |
| F3 tap targets | `a11y.cjs` probes effective hit areas ±11.5 px on 7 phone pages: **fails on the previous build** (search, wishlist, bag, footer links, editorial links…), passes now; exemptions: inline text links, sr-only, checkboxes inside labels | ✅ |
| E6 parallel checkout | `tests/load/concurrent-checkout.cjs` vs `PHP_CLI_SERVER_WORKERS=16` (18 PHP processes): 19 buyers/5 units → 5 placed, 14 refused, stock 0, 5 ledger sales; 15/3 → 3/12; 6/1 ×3 → 1/5 each; consistency check clean every run; no 5xx. First 6/1 runs showed a ledger-count mismatch that was a harness bug (counted earlier runs' sales) — fixed and re-run | ✅ |
| `php artisan test` | **242 tests / 2736 assertions** | ✅ |
| `scripts/browser-tests.sh` | **14 flows** all pass (a11y now 49 checks, images 12) | ✅ |

## 2026-12-20 — Session 7 (continued): checkout switch, policy pages, operations health, CSP

| Item | Tests / evidence | Result |
| :--- | :--- | :--- |
| Second review fixes (`7ab65e1`) | ProductCard `sizes` 100vw/50vw/25vw; uploads `-full-<W>.webp` + only narrower siblings, full file in srcset; orphan pruning by upload; `?page=` past the end redirects; load test refuses writes without `LOAD_TEST_WRITES=1` | ✅ |
| C1 checkout switch | `CheckoutTest` paused case (no order, no reservation, bag kept; re-enable restores); config-check warning; browser with `CHECKOUT_ENABLED=false`: button disabled, notice, `/checkout` → bag; env parsing verified for '', false, true, 0, off, yes | ✅ |
| C2 policy pages | `PolicyPageTest` (4): empty/unpublished 404 + noindex, publish → page/SEO/sitemap/footer prop/audit, publish needs text, unpublish hides, admin-only, text never HTML. Playwright `policies.cjs` (13) incl. "refused save keeps the typed text" (fails on the pre-fix effect); axe: 3 new pages clean | ✅ |
| D7/H2 operations health | `OperationsHealthTest` (5): healthy, backlog vs reserved, failed jobs, missing/stale heartbeat refreshed by `schedule:run`, `--log` at error level | ✅ |
| S5 CSP | `ContentSecurityPolicyTest` (5): report-only default + directives + per-response nonce, enforce/off/unknown→report, redirects/404 carry it, report endpoint sanitises (query strings stripped) without CSRF, garbage/oversize ignored, 429 after 30/min. **Full browser suite (15 flows) under `CSP_MODE=enforce`: all pass, 0 violation reports** (after `z.config({ jitless: true })`; before it, 48 reports of Zod's `new Function` probe) | ✅ |
| Third review (`4cf0a83`) | editor text wiped after refused save, cache forget before commit, empty `CHECKOUT_ENABLED` paused checkout, same-length body audit, missing noindex assertion — fixed | ✅ |
| `php artisan test` | **258 tests / 2930 assertions** | ✅ |
| `scripts/browser-tests.sh` | **15 flows** pass (default report-only CSP and enforced CSP) | ✅ |

Process note: at `889cca8` the commit-time PHPUnit run showed 10 "relation does not exist" errors because a review agent was running tests against the same `benhur_test` database concurrently; the same tree passed 253/253 when run alone. Reviews now avoid overlapping test runs.

## 2026-12-20 — Session 7 checkpoint: homepage revision history (in progress)

| Check | Result |
| :--- | :--- |
| `HomepageStudioTest` (+2): baseline + one revision per publish, history prop, `loadedRevision` only on request, loading changes nothing until published, restore = normal publish with validation, keeps newest 50, admin-only | ✅ |
| `php artisan test` | ✅ **260 tests / 2956 assertions** |
| `npx tsc -b` | ✅ |
| Playwright `homepage-studio.cjs` (now 15 checks): refused publish keeps edits; history lists live + baseline; loading an earlier version changes nothing until Publish; republishing restores it and becomes a new version (completed on the owner's request after the checkpoint) | ✅ |
| Final regression before merging to `main` | ✅ 260 PHPUnit, Pint, **15/15** browser flows |


## 2026-12-22 — Session 8: brand renamed to BENHUR (Windows dev machine)

| Check | Result |
| :--- | :--- |
| Old brand prefix in tracked files (`git grep`) | ✅ 0 matches |
| `npx tsc -b` | ✅ |
| `vendor/bin/pint --test` | ✅ |
| `php artisan test` | ✅ **260 tests / 2956 assertions** (first run: 5 failures from PHP `intl` being disabled locally — `NumberFormatter` in the order-confirmation mail; passed after enabling it) |
| `npm run build` | ✅ |
| HTTP smoke on `php artisan serve` after `migrate:fresh --seed`: `/`, `/collections`, `/search`, `/login`, `/register`, `/cart`, `/wishlist`, `/up` → 200 with the expected Inertia component; `/admin`, `/account` → 302 to login; old brand prefix absent from every response; title `BENHUR — …` | ✅ |
| Playwright browser flows | ⏭️ not run this session (they reseed the local database) |

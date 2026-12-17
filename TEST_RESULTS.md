# TEST RESULTS — MAISON BENHUR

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

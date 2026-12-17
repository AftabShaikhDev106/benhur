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

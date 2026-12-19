# Backend Integration Guide — Maison Benhur

The Phase 1 plan in this file (replacing `localStorage` services with a REST API) is **superseded**: the approved architecture is one Laravel + Inertia application (see `CLAUDE.md`, `TECHNICAL_DECISIONS.md`). This guide describes how features are connected today.

## Adding or changing a feature

1. **Route** — add a named route in `routes/web.php` (URLs match the original storefront). Protect it with `auth`, `admin` (`EnsureUserIsAdmin`, runs before route-model binding) and a `throttle:` limiter where it writes.
2. **Validation** — a Form Request in `app/Http/Requests`. Client-side Zod schemas are hints only.
3. **Business rules** — an action in `app/Actions/<Area>` or a service in `app/Services`, inside a DB transaction with row locks where stock or order state changes (see `PlaceOrder`, `ChangeOrderStatus`).
4. **Response** — `Inertia::render('<namespace>/<Page>', props)` for pages; `back()` / `redirect()->route(...)` with `success`/`error` flash for writes.
5. **Page** — `resources/js/pages/<namespace>/<Page>.tsx`, named export = file name.
6. **Tests** — a PHPUnit feature test asserting the Inertia component/props and the rule; a Playwright flow in `tests/browser` when the UI behaviour matters (add it to `scripts/browser-tests.sh`).

## Where things live

| Concern | Server | Notes |
| :--- | :--- | :--- |
| Catalogue read model | `App\Services\Catalogue` (cached, versioned) | Flush via `Catalogue::flush()` after bulk writes that bypass model events |
| Money / totals | `App\Support\Money` (integer minor units), `App\Services\Pricing` | Shipping/tax/total computed only here |
| Bag / wishlist | `App\Services\Cart`, `Wishlist`, `Shopper` (user or guest token) | Never accept client prices |
| Checkout | `App\Actions\Checkout\PlaceOrder` | Creates **unpaid** orders that hold stock (TD-050); no gateway yet |
| Order lifecycle | `App\Actions\Orders\ChangeOrderStatus` | Approved transitions only (TD-051); audited |
| Inventory | `App\Services\InventoryLedger` | Every sale, restock and edit recorded |
| Images | `App\Services\ImageStorage`, `Admin\ImageUploadController` | Public disk today; object storage is an owner decision (audit H4) |
| Email | `App\Jobs\SendOrderConfirmation`, `App\Mail\*`, branded reset notification | Needs a production mail provider + queue worker |
| Newsletter | `App\Actions\Newsletter\*`, `App\Contracts\NewsletterProvider` | Double opt-in; provider `none` until chosen |
| Audit trail | `App\Services\AuditTrail` | Admin changes |
| Operations | `routes/console.php` (`benhur:*` commands) | Read-only checks: production config, consistency |

## Not yet integrated (owner decisions)

Payment gateway, GST/invoicing, shipping provider, transactional mail and mailing-list providers, object storage, monitoring, hosting. Requirements and proposed designs are recorded in `IMPLEMENTATION_ROADMAP.md` and `PRE_LAUNCH_AUDIT.md`.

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

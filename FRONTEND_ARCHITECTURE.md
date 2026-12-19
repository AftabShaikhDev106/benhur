# Frontend Architecture — Maison Benhur

The React UI is rendered by **Inertia** inside the Laravel application. There is no client-side router and no browser persistence of business data. Laravel decides which page component to render and with which props; React renders the approved editorial design.

## Directory structure (`resources/js`)

```text
app.tsx            # Inertia entry: resolves pages/<namespace>/<Name>.tsx, assigns persistent layouts
pages/
  storefront/      # HomePage, CataloguePage, ProductDetailPage, CollectionsPage, CollectionDetailPage, SearchPage,
                   # CartPage, WishlistPage, CheckoutPage, OrderConfirmationPage, NewsletterConfirm/UnsubscribePage
  auth/            # LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage
  customer/        # Account overview, profile, orders (+ detail), addresses
  admin/           # Dashboard, products, collections, inventory, orders, clients, homepage studio, settings,
                   # newsletter, audit log
layouts/           # StorefrontLayout (announcement bar, header, footer, bag drawer), AdminLayout (atelier shell)
components/        # common/ (Button, ButtonLink, Input, Select, Drawer, ProductCard…), storefront/ (+ home/ section
                   # registry), customer/, admin/ (product & collection editors)
lib/               # navigation.tsx (Inertia-backed Link/useNavigate/useParams), ServerStateSync, serverData, SeoHead,
                   # forms.ts (applyServerErrors), uploadImage, useFlashFeedback, legacyStorageImport
stores/            # Zustand: UI state + mirrors of server props (never authoritative)
services/          # settingsService (reads server snapshot), adminAnalyticsService (dashboard date-range options; aggregates come from Laravel)
utils/             # catalogue filters/sorting, search, currency/format, order status labels
types/             # domain types; types/inertia.ts = shared props contract
data/              # Phase 1 dataset, used only by `scripts/export-phase1-data.ts` to produce the seed JSON
```

Pages are named exports matching the file name. Layouts are chosen by page namespace (`admin/` → AdminLayout, `customer/` → Storefront + AccountLayout, otherwise StorefrontLayout), so chrome persists across visits.

## Data flow

1. **Shared props** (`App\Http\Middleware\HandleInertiaRequests`): `auth`, `settings`, `homepage`, `cart` (server-priced summary), `wishlist`, `flash`, `routeParams`, `seo`, and the catalogue:
   - `catalog` (storefront, published only) is an Inertia **once-prop** keyed by a catalogue version — sent on the first visit and again only when the catalogue changes (TD-054);
   - `adminCatalog` (drafts included) only on `/admin` pages for administrators. Read it through `catalogOf(props)`.
2. **`ServerStateSync`** copies shared props into the stores and `serverData` snapshot in a layout effect on every visit, so existing components keep reading `useProductStore`, `useCartStore`, etc. Pages that need data immediately after a visit (e.g. right after login) read `usePage().props` instead.
3. **Page props** carry page-specific data (order detail, dashboard aggregates, editor records, paginated admin lists).
4. **Writes** are Inertia form visits (`router.post/patch/delete`) to named Laravel routes. Validation errors come back as `errors`; `applyServerErrors` maps them onto form fields and returns the rest for a form-level message. Throttled (429), expired (419) or refused (403) form posts return the visitor to the form with a `request` error (audit F4) instead of an error modal.
5. **Never trusted from the client:** prices, totals, stock, discounts, shipping, roles. The bag and checkout re-price on the server; checkout refuses if the total changed.

## Boundaries

- Zustand holds UI state (drawer open, filters) and mirrors of server data only.
- Hiding UI is not authorisation — every admin/account route is protected by Laravel middleware.
- Design system: `resources/css/app.css` `@theme` tokens (Tailwind v4 CSS-first), 0 px radii, hairlines, no shadows; see `DESIGN_GUIDELINES.md`.
- `legacyStorageImport` hands any Phase 1 browser-stored bag/wishlist to Laravel once; nothing else touches `localStorage`.

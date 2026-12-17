# Frontend Architecture — Maison Benhur

## Directory Structure

```text
src/
  components/
    common/        # Button, Input, Select, Badge, Drawer, BrandMark, EditorialHeading, ProductCard
    customer/      # AccountLayout (Private Client Salon sidebar + mobile nav)
    storefront/    # CartDrawer, ProductQuickViewModal, ProductGallery, SearchOverlay, CatalogueFilterDrawer, home/ (type-safe section registry + 10 dynamic sections)
    admin/         # ProductEditorForm, CollectionEditorForm + Admin UI modules (Milestones 4–5)
    forms/         # Shared validated form controls
  data/            # Initial mock collections, products, homepage config, orders, customers, settings
  layouts/
    StorefrontLayout/  # Announcement bar, sticky luxury header + mega-menu, footer, cart drawer
    AdminLayout/       # Dark obsidian atelier sidebar + ivory content shell
  pages/
    storefront/    # HomePage, CataloguePage, ProductDetailPage, CollectionsPage, CollectionDetailPage, SearchPage, CartPage, WishlistPage
    auth/          # LoginPage, RegisterPage (mock auth + demo admin access)
    customer/      # AccountOverviewPage, AccountProfilePage, AccountOrdersPage, AccountOrderDetailPage, AccountAddressesPage
    admin/         # AdminDashboardPage (/admin), Products CRUD (4B), Collections CRUD (4C) + Milestone 4D+ placeholders (protected by RequireAdminAuth)
  routes/          # AppRouter & RouteGuards
  services/        # Storage-backed service modules + pure adminAnalyticsService isolated from UI components
  stores/          # Zustand stores (productStore, homepageStore, cartStore, wishlistStore, authStore)
  styles/          # Global Tailwind entry & editorial utility classes
  types/           # Strict TypeScript domain interfaces
  utils/           # Safe localStorage wrappers & formatters
```

## Architectural Boundaries

1. **No Business Logic in Components:** Components read reactive state from Zustand stores (`src/stores/*`) which delegate persistence to services (`src/services/*`).
2. **Safe Persistence (`src/utils/storage.ts`):** All `localStorage` reads/writes are wrapped in `try/catch` with schema-prefixed keys (`maison_benhur_v2_*`) and safe fallback initialization from `src/data/*`.
3. **Separated Layouts:** `StorefrontLayout` and `AdminLayout` share zero structural chrome while reading from the same reactive `productStore` and `homepageStore`, guaranteeing immediate storefront updates from admin edits.
4. **Derived Admin Analytics (`src/services/adminAnalyticsService.ts`):** All `/admin` dashboard KPIs, Recharts series, status counts, line-item rankings, inventory alerts, and client activity summaries are computed via pure functions without mutating source data or duplicating currency logic.
5. **Admin Product Management & Data Integrity (`src/utils/adminProducts.ts`, `src/components/admin/ProductEditorForm.tsx`):** Product CRUD operates on `useProductStore` and `productService` (`localStorage` key `maison_benhur_v2_products`) with collision-safe ID generation, global SKU/slug uniqueness validation, duplicate-volume prevention, `beforeunload`/navigation dirty guards, compressed local image previews (max 2 MB, max 960px JPEG in Phase 1), and non-mutating draft previews (`/admin/products/:productId`). Public storefront routes strictly filter for `status === 'published'`.
6. **Admin Collections & Relationship Integrity (`src/utils/adminCollections.ts`, `src/components/admin/CollectionEditorForm.tsx`):** Collections CRUD operates on `useProductStore` and `collectionService` (`localStorage` key `maison_benhur_v2_collections`) with publication status (`published`/`draft`), unique slug validation, product assignment syncing via `Product.collectionId` (preventing duplicate product records or orphaned links), delete safety (preserving all products cleanly under `Atelier Archive` and leaving historical orders untouched), and storefront filtering across `/collections`, `/collections/:slug`, header navigation, and homepage showcase.

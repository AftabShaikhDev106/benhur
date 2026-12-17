# MAISON BENHUR — Luxury Perfume E-Commerce Platform

An original luxury haute parfumerie storefront and atelier admin platform built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, React Hook Form, Zod, Recharts, and Lucide React.

> **Phase 2 (in progress):** migrating to an integrated **Laravel 13 + Inertia + React 18 + TypeScript + PostgreSQL** application. See `PROJECT_STATUS.md` for what is server-backed so far; areas not yet migrated still use the Phase 1 `localStorage` mock services.

## Brand Identity

- **Maison Name:** Maison Benhur — *Haute Parfumerie · Paris & Grasse*
- **Design Inspiration:** Quiet-luxury Parisian fragrance editorial layout inspired by Guerlain’s Fragrance universe, executed with original branding, copy, and cohesive photography.

## Tech Stack

- **Framework:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, CSS-first `@theme` tokens with `Cormorant Garamond` + `Inter`)
- **Routing:** React Router v6
- **State & Persistence:** Zustand + `localStorage` service layer
- **Forms & Validation:** React Hook Form + Zod
- **Animation & Charts:** Framer Motion + Recharts + Lucide React

## Running Locally

Requirements: PHP 8.3+ (pdo_pgsql), Composer 2, Node 22, PostgreSQL 16.

```bash
cp .env.example .env            # set DB_CONNECTION=pgsql and DB_* credentials
composer install
npm ci
php artisan key:generate
php artisan migrate --seed
npm run build                   # or `npm run dev` for HMR
php artisan serve               # http://127.0.0.1:8000
php artisan test                # PHPUnit (uses PostgreSQL database `benhur_test`)
node tests/browser/checkout.cjs # Playwright browser flows (needs a running server + seeded DB)
```

## Milestone Progress

- [x] **Milestone 1:** Project setup, luxury design system & tokens, domain types, mock datasets, `localStorage` service layer, Zustand stores, `StorefrontLayout` + `AdminLayout`, mock auth routes & guards, cohesive photography assets, and initial documentation.
- [x] **Milestone 2:** Complete 13-section dynamic Editorial Homepage with type-safe section registry, Quick View modal with live variant pricing & cart integration, and Collections showcase (`/collections` & `/collections/:slug`).
- [x] **Milestone 3A:** Full Fragrance Catalogue (`/fragrances`) with multi-facet filtering (family, concentration, price range, availability), search, sorting, active filter chips, load-more pagination, Quick View, and wishlist integration.
- [x] **Milestone 3B:** Dynamic Fragrance Product Detail Page (`/fragrances/:slug`) with image gallery & lightbox zoom, real variant selection & stock validation, olfactory pyramid, grounded storytelling, wishlist, cart drawer integration, and related fragrances.
- [x] **Milestone 3C:** Global Search Overlay & dedicated `/search?q=...` Search Results Page with centralized search across names, collections, descriptions, families, concentrations, and olfactory notes, keyboard navigation, sorting, and INR pricing.
- [x] **Milestone 3D:** Shopping Bag (`/cart`) and Wishlist (`/wishlist`) pages with variant stock enforcement, complimentary courier shipping progress, demo tax disclosure, inline variant selection, and unavailable-item handling.
- [x] **Milestone 3E:** Customer Account experience (`/account`, `/account/profile`, `/account/orders`, `/account/orders/:orderId`, `/account/addresses`, `/account/login`, `/account/register`) with Zod + React Hook Form validation, local persistence, zero password storage, and INR order details.
- [x] **Milestone 4A:** Admin Dashboard & Analytics (`/admin`) with date-range filtering (`Today`, `7d`, `30d`, `90d`, `This year`), 4 derived KPI cards with prior-period comparison baselines, Recharts Revenue & Order Analytics, Recent Orders with read-only drawer preview, line-item Top-Selling Fragrances, Inventory Alerts, and Customer Activity.
- [x] **Milestone 4B:** Admin Product Management & Product Editor (`/admin/products`, `/admin/products/new`, `/admin/products/:productId`, `/admin/products/:productId/edit`) with catalogue search/filters/sort/pagination, sectioned React Hook Form + Zod editor, dynamic bottle variants, unique SKU/slug/volume validation, compressed local image upload previews, publish/draft protection, duplication, and delete confirmation.
- [x] **Milestone 4C:** Admin Collections Management (`/admin/collections`, `/admin/collections/new`, `/admin/collections/:collectionId`, `/admin/collections/:collectionId/edit`) with collection listing, search/status/featured filters, sort, load-more pagination, editorial editor, cover image upload/presets, non-duplicating product assignment sync, draft hiding across storefront collections/header/homepage, and safe collection deletion preserving products.
- [ ] **Milestone 4D+:** Inventory, Orders, Customers, Homepage Studio, and Settings.

## Admin Dashboard Analytics Rules (Milestone 4A)

- **Route:** `/admin` (with `/admin/dashboard` redirecting to `/admin`).
- **Analytics Service:** `resources/js/services/adminAnalyticsService.ts` computes pure derived metrics from `orderService`, `customerService`, `productStore`, and `settingsService`.
- **Revenue Qualification Rule:** `Total Revenue`, `Average Order Value`, the Revenue chart, and Top-Selling Fragrances count non-cancelled orders (`Pending`, `Processing`, `Dispatched`, `Delivered`) and exclude `Cancelled` orders.
- **Mock Data Limitations:** Default mock orders are dated Nov–Dec 2026 (`MB-2026-0841`, `MB-2026-0879`, `MB-2026-0884`), so narrower ranges such as `Today` or `Last 7 days` intentionally display empty states rather than fabricated activity, and ranges without prior-period orders display `"No prior-period baseline"` instead of invented growth percentages.
- [ ] **Milestone 4:** Admin Dashboard overview (Recharts revenue/orders), low-stock alerts, and full Product CRUD + validated creation/edit forms.
- [ ] **Milestone 5:** Admin Homepage Studio (live hero, announcement, curated product rows, section reordering/toggling), Collections, Orders, Customers, Inventory, Settings, and end-to-end QA.

## Documentation

- [Design Guidelines](./DESIGN_GUIDELINES.md)
- [Frontend Architecture](./FRONTEND_ARCHITECTURE.md)
- [Backend Integration Guide](./BACKEND_INTEGRATION_GUIDE.md)

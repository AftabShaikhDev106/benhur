# Backend Integration Guide — Maison Benhur

This document outlines how to replace Phase 1 `localStorage` mock services with real backend APIs in Phase 2 without refactoring UI components.

## Service Layer Mapping

| Frontend Service | Phase 1 Storage Key | Phase 2 Target Endpoint Group |
| :--- | :--- | :--- |
| `productService` | `maison_benhur_v2_products` | `GET/POST/PATCH/DELETE /api/products` |
| `collectionService` | `maison_benhur_v2_collections` | `GET/POST/PATCH/DELETE /api/collections` |
| `homepageService` | `maison_benhur_v2_homepage` | `GET/PUT /api/cms/homepage` |
| `orderService` | `maison_benhur_v2_orders` | `GET/POST/PATCH /api/orders` |
| `customerService` | `maison_benhur_v2_customers` | `GET/PATCH /api/customers` |
| `settingsService` | `maison_benhur_v2_settings` | `GET/PUT /api/settings` |
| `authService` | `maison_benhur_v2_auth` | `POST /api/auth/login`, `/register`, `/logout`, `GET /api/auth/me` |
| `adminAnalyticsService` | Derived client-side | `GET /api/admin/analytics?range=...` (server-side SQL aggregations in Phase 2) |

## Migration Strategy

1. Convert synchronous return types on `resources/js/services/*.ts` methods to `Promise<T>` backed by `fetch` or an HTTP client (with JWT/cookie credentials).
2. Add `isLoading` / `error` flags in Zustand stores (`resources/js/stores/*`) for async hydration.
3. Replace `authService` simulated demo buttons with real password hashing, session cookies/JWT verification, and server-enforced RBAC for `/admin/*` routes.
4. Move image uploads in Product, Collection & Homepage forms from browser-compressed `localStorage` Data URLs (Phase 1 demo persistence capped at 2 MB / 960px JPEG via `compressImageForLocalStorage`) to pre-signed object storage URLs (S3/R2/Cloudinary) with server-side MIME/dimension verification.
5. Enforce SKU, slug (`products.slug`, `collections.slug`), and variant volume uniqueness constraints at the database index layer (`UNIQUE` constraints) to complement client-side Zod validation, and configure `ON DELETE SET NULL` on `products.collection_id` to preserve delete safety.

# MAISON BENHUR — Luxury Perfume E-Commerce Platform

An original haute-parfumerie storefront and atelier (admin) console, built as **one integrated Laravel 13 + Inertia 2 + React 18 + TypeScript + PostgreSQL 16 application**. Laravel is the source of truth for catalogue, prices, stock, bag, orders, accounts and permissions; React renders the approved editorial design through Inertia pages.

> Status, open items and owner decisions: [`PROJECT_STATUS.md`](./PROJECT_STATUS.md), [`IMPLEMENTATION_ROADMAP.md`](./IMPLEMENTATION_ROADMAP.md), [`PRE_LAUNCH_AUDIT.md`](./PRE_LAUNCH_AUDIT.md). **Not launched:** no payment gateway, GST treatment, legal pages or transactional mail provider yet.

## Tech stack

- **Server:** Laravel 13 (PHP 8.3) — named routes, controllers, Form Requests, actions/services, policies and middleware; PostgreSQL 16; database queue, cache and sessions.
- **Bridge:** Inertia 2 (`inertiajs/inertia-laravel`, `@inertiajs/react`) — server-routed pages with props; no separate REST API for page data.
- **Client:** React 18 + TypeScript, Vite 6, Tailwind CSS v4 (CSS-first `@theme` tokens, Cormorant Garamond + Inter), Framer Motion, Lucide, Recharts, React Hook Form + Zod 4 (client hints only — validation that matters is server-side), Zustand (UI state only).
- **Tests:** PHPUnit feature tests on PostgreSQL, Playwright browser flows (`tests/browser`), Laravel Pint, `tsc`.

## Running locally

Requirements: PHP 8.3+ (pdo_pgsql), Composer 2, Node 22, PostgreSQL 16.

```bash
cp .env.example .env            # set DB_* credentials (never commit .env)
composer install
npm ci
php artisan key:generate
php artisan migrate --seed      # demo catalogue + demo admin/customer (local/testing only)
php artisan storage:link
npm run build                   # or `npm run dev` for HMR
php artisan serve               # http://127.0.0.1:8000
```

Checks:

```bash
php artisan test                # PHPUnit (PostgreSQL database `benhur_test`)
npx tsc -b                      # typecheck
vendor/bin/pint --test          # PHP code style
scripts/browser-tests.sh        # every Playwright flow, fresh seed each (needs `php artisan serve`)
```

Operations (read-only unless stated): `php artisan benhur:check-production-config`, `benhur:check-consistency`, `benhur:create-admin <email>`, `benhur:prune-orphaned-images` (report; `--force` deletes). Production steps: [`DEPLOYMENT_RUNBOOK.md`](./DEPLOYMENT_RUNBOOK.md) — never deploy without owner authorisation.

## What is implemented

Storefront (home with editorial sections, catalogue with filters/search, product pages, collections, wishlist, server-side bag, server-priced checkout creating *unpaid* orders, order confirmation email), client accounts (profile, addresses, orders, password change/reset), Private Salon newsletter with double opt-in, and the atelier (dashboard analytics, products and collections with image uploads, inventory ledger, orders with an approved lifecycle, clients, homepage studio, storefront settings, newsletter list, audit trail). Details and test evidence per step: `IMPLEMENTATION_ROADMAP.md`, `TEST_RESULTS.md`.

## Documentation

- [CLAUDE.md](./CLAUDE.md) — non-negotiables, layout and conventions for contributors
- [Design Guidelines](./DESIGN_GUIDELINES.md)
- [Frontend Architecture](./FRONTEND_ARCHITECTURE.md)
- [Backend Integration Guide](./BACKEND_INTEGRATION_GUIDE.md) — how pages get and change server data
- [Technical Decisions](./TECHNICAL_DECISIONS.md) · [Acceptance Checklist](./ACCEPTANCE_CHECKLIST.md) · [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)

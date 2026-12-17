# ACCEPTANCE CHECKLIST — MAISON BENHUR

Tick only with evidence (test name, command output or screenshot noted in `TEST_RESULTS.md`).

- [x] Runs as an integrated Laravel + React + Inertia application
- [x] Approved design and storefront functionality preserved after the routing migration (Playwright smoke + screenshots)
- [x] Laravel session authentication (customer) works; simulated auth removed (`AuthenticationTest`, Playwright `auth.cjs`)
- [x] Admin authorisation enforced server-side (`admin` middleware; 403 for customers), with tests — policies to be added with admin write endpoints
- [ ] Business data persisted in PostgreSQL (catalogue, customers, orders, CMS, settings)
- [~] Products, prices and inventory are server-authoritative — catalogue, variant prices and stock served from PostgreSQL and edited only via validated admin endpoints (`CatalogueTest`); checkout-side enforcement pending (step 7)
- [ ] Cart and wishlist persisted server-side
- [ ] Checkout creates orders transactionally with concurrency-safe stock decrements and price snapshots
- [ ] Payment integration (sandbox) with verified webhooks — blocked on provider choice
- [ ] Shipping integration — blocked on provider choice
- [ ] GST/tax rules confirmed and implemented — blocked on business confirmation
- [ ] Customer account workflows (profile, addresses, orders) on DB data
- [~] Admin workflows: products, collections and image uploads done (`CatalogueTest`, Playwright `catalogue.cjs`); remaining on DB data: orders, customers, inventory, homepage, settings) on DB data
- [x] Data migration from Phase 1 dataset tested and repeatable (`LegacyImportTest`; cart/wishlist dumps pending)
- [ ] Automated feature tests + browser tests pass
- [ ] Setup and deployment procedures documented

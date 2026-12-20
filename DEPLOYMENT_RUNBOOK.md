# DEPLOYMENT RUNBOOK — MAISON BENHUR

> **Status:** preparation only. Nothing has been deployed. Hosting, domain, mail provider and payment gateway are owner decisions (see `IMPLEMENTATION_ROADMAP.md`, open decisions). Do not deploy, take payments or send marketing email without explicit owner authorisation.

## 1. What runs in production

| Component | Requirement |
| :--- | :--- |
| PHP | 8.3 with `pdo_pgsql`, `intl`, `gd` (WebP), `mbstring`, `openssl` |
| Web server | Nginx/Apache (or a PaaS) pointing at `public/`; HTTPS only |
| Database | PostgreSQL 16 |
| Node | 22 — build time only (`npm ci && npm run build`); not needed at runtime |
| Queue worker | `php artisan queue:work --tries=5` (order-confirmation and newsletter-confirmation emails; password-reset mail is sent during the request) — keep alive with systemd/Supervisor |
| Scheduler | cron `* * * * * php artisan schedule:run` (guest-cart prune daily; unpaid-reservation expiry hourly — no-op until enabled; heartbeat every minute; `benhur:health --log` every 5 min) |
| Storage | `storage/app/public` persistent and writable; `php artisan storage:link` |

## 2. Environment (`.env`) — production values

Never commit `.env`. Generate secrets on the server.

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://<domain>            # signed unsubscribe links and email links use this
APP_FORCE_HTTPS=true                # always generate https:// links (audit H1)
TRUSTED_PROXIES=<lb IPs/CIDRs>      # the TLS-terminating load balancer / CDN, comma-separated.
                                    # Use `*` only if PHP is reachable *only* through it —
                                    # otherwise clients can spoof IP (throttles) and scheme.
APP_KEY=                            # php artisan key:generate (once; rotating it logs everyone out)
LOG_LEVEL=warning

DB_CONNECTION=pgsql
DB_HOST=… DB_PORT=5432 DB_DATABASE=… DB_USERNAME=… DB_PASSWORD=…

SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true          # required on HTTPS (TD-042)
QUEUE_CONNECTION=database
CACHE_STORE=database

MAIL_MAILER=smtp                    # transactional provider = owner decision; never a personal mailbox.
                                    # With `log`, nothing is delivered: password reset, order
                                    # confirmations and newsletter double opt-in cannot work.
MAIL_FROM_ADDRESS="concierge@<domain>"
MAIL_FROM_NAME="Maison Benhur"

STORE_REPORTING_TIMEZONE=Asia/Kolkata
CSP_MODE=report                     # Content-Security-Policy: report first (violations logged via /csp-report),
                                    # then enforce once staging logs are clean (TD-057)
CHECKOUT_ENABLED=false              # pause online ordering until a payment gateway exists (audit C1);
                                    # true = signed-in clients place unpaid orders that hold stock
UNPAID_RESERVATION_HOURS=           # leave EMPTY — expiry disabled by owner decision (TD-050)
NEWSLETTER_PROVIDER=none            # no mailing provider chosen; list stays in PostgreSQL
NEWSLETTER_CONFIRMATION_HOURS=48    # double opt-in link lifetime
NEWSLETTER_RESEND_COOLDOWN_MINUTES=10
```

## 3. First deployment

```bash
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan key:generate            # first time only
php artisan migrate --force
php artisan storage:link
php artisan benhur:import-legacy database/seeders/data/phase1.json   # optional: Phase 1 catalogue
php artisan benhur:create-admin owner@<domain>                      # password asked interactively
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

- **Do not run `db:seed` in production expecting accounts:** the seeder creates the demo admin/customer (`password`) only in `local`/`testing`.
- Check before opening the site: `php artisan benhur:check-production-config` (exit 0; review any warnings — it compares the loaded config with §2 and prints setting names only), `php artisan benhur:check-consistency` (exit 0), `php artisan about`, sign in at `/login?mode=admin`, place no real orders until payment is decided (orders are Pending/unpaid and hold stock).

### Static assets (audit D2)
- Bundled photography is served from `public/images/responsive/` (JPEG variants + `srcset`); regenerate with `php artisan benhur:image-variants` whenever a file in `public/images` changes and commit the result (CI runs `--check`).
- Configure the web server/CDN to send long-lived cache headers for `/build/*` (content-hashed) and `/images/*`, e.g. `Cache-Control: public, max-age=31536000, immutable` for `/build`, `max-age=604800` for `/images` and `/storage`. Enable gzip/brotli for HTML, JS, CSS and JSON.
- Admin uploads are re-encoded to WebP (max 2400 px) and stored as `<uuid>-full-<width>.webp` with `-480/-960/-1600` siblings (narrower widths only) used for `srcset`. Uploads made before 2026-12-20 have plain names and are served without variants (re-upload to optimise). `benhur:prune-orphaned-images` keeps or removes siblings together with their original.

## 4. Routine release

```bash
php artisan down --render="errors::503"     # optional for schema changes
git pull && composer install --no-dev --optimize-autoloader && npm ci && npm run build
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
php artisan queue:restart                   # workers pick up new code
php artisan up
```

Rollback: redeploy the previous commit; `php artisan migrate:rollback --step=N` only for migrations of that release and only after a backup (every migration in this repo has a `down()`; FK-index migration verified reversible).

### Keeping the worker and scheduler alive (provider-neutral templates)

```ini
# /etc/systemd/system/benhur-queue.service
[Unit]
Description=Maison Benhur queue worker
After=network.target postgresql.service

[Service]
User=www-data
WorkingDirectory=/srv/benhur/current
ExecStart=/usr/bin/php artisan queue:work --tries=5 --sleep=3 --max-time=3600
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```cron
# crontab -u www-data -e
* * * * * cd /srv/benhur/current && php artisan schedule:run >> /dev/null 2>&1
```

After each release: `php artisan queue:restart` (workers finish the current job and reload code).

### Operations health (audit D7/H2)
`php artisan benhur:health` (read-only, exit 1 on errors) checks the database, a queue backlog older than 10 min (= no worker, emails not sent), failed jobs, and the scheduler heartbeat. The scheduler runs it every 5 minutes with `--log`, so problems are written to the application log at error level; point the chosen log shipping / error tracker / uptime monitor at that (service choice is open — H2). It can also back an external cron or uptime probe directly via its exit code.

## 5. Backups and data

- Nightly `pg_dump -Fc` of the database plus a copy of `storage/app/public` (uploaded images). Test a restore before launch.
- Never run `migrate:fresh`, `db:wipe` or destructive SQL against production.
- Personal data: client accounts, addresses, orders, newsletter list. Admin CSV exports contain email addresses — store them securely.

## 6. Verification before launch (CI)

`.github/workflows/ci.yml` runs on pull requests into `main` and on manual dispatch: dependency audit, PHPUnit on PostgreSQL, typecheck + build, and all Playwright flows (`scripts/browser-tests.sh`). No secrets are used; the database password is a throwaway for the job's container.

## 7. Open items that block a public launch

1. Payment gateway (decision 1) — until then orders are unpaid reservations.
2. GST treatment and invoices (decision 3).
3. Shipping provider (decision 2).
4. Transactional mail provider — required before launch: without it no one can confirm a newsletter subscription, reset a password or receive an order confirmation. Mailing-list provider for campaigns (none chosen; no campaigns are sent).
5. Content-Security-Policy, to be defined with the payment provider's origins (TD-042).
6. Hosting choice, domain, TLS, backups.

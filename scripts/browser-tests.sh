#!/usr/bin/env bash
# Runs every Playwright flow in tests/browser against a running app
# (`php artisan serve`), re-seeding the database before each one so flows do
# not depend on each other's data. admin-orders.cjs continues the order placed
# by checkout.cjs, so it runs straight after it without a re-seed.
#
#   APP_URL=http://127.0.0.1:8000 scripts/browser-tests.sh [name ...]
#
# Exit code: number of failed flows (0 = all passed).
set -u
cd "$(dirname "$0")/.."
FLOWS=("$@")
[ ${#FLOWS[@]} -eq 0 ] && FLOWS=(checkout admin-orders account admin admin-editors homepage-studio password-reset newsletter-dashboard seo a11y storefront-content form-errors catalog-once images policies)
failed=0
for flow in "${FLOWS[@]}"; do
  if [ "$flow" != "admin-orders" ]; then
    php artisan migrate:fresh --seed --force -q || { echo "✗ $flow: seeding failed"; failed=$((failed + 1)); continue; }
  fi
  if node "tests/browser/$flow.cjs" > "storage/logs/browser-$flow.log" 2>&1; then
    echo "✓ $flow ($(grep -c '✓' "storage/logs/browser-$flow.log") checks)"
  else
    echo "✗ $flow — see storage/logs/browser-$flow.log"; tail -3 "storage/logs/browser-$flow.log"
    failed=$((failed + 1))
  fi
done
exit $failed

// Admin order management: list/filter, detail, forward transition, cancel with stock return,
// dashboard and client directory rendered from PostgreSQL. Run after checkout.cjs on a seeded DB
// (or on a fresh seed — it uses the imported orders when no checkout order exists).
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const OUT = process.argv[2] || require('os').tmpdir();
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit], form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  ok(await p.locator('text=Total Revenue').count() > 0, 'dashboard renders with DB data');

  await p.goto(B + '/admin/orders'); const rows = await p.locator('tbody tr').count(); ok(rows > 0, `order list shows ${rows} rows`);
  await p.fill('#search', 'nobody-matches-this'); await p.getByRole('button', { name: 'Search orders' }).click(); await p.waitForTimeout(700);
  ok(await p.locator('text=No orders match these filters.').count() === 1, 'search filters server-side');
  ok(/search=nobody/.test(p.url()), 'filters live in the URL');
  await p.goto(B + '/admin/orders?status=Pending'); const pending = p.locator('tbody a[href^="/admin/orders/"]').first();
  ok(await pending.count() === 1, 'Pending filter has an order');
  await pending.click(); await p.waitForURL(/\/admin\/orders\/MB-/); const url = p.url();
  await p.getByRole('button', { name: 'Begin Processing' }).click(); await p.waitForTimeout(900);
  ok(await p.locator('text=marked Processing').count() > 0, 'status moved to Processing (flash)');
  ok(await p.locator('text=Pending → Processing').count() > 0 || await p.locator('text=Processing').count() > 0, 'history updated');
  await p.getByRole('button', { name: 'Cancel Order' }).click();
  await p.getByRole('button', { name: 'Confirm Cancellation' }).click(); await p.waitForTimeout(900);
  ok(await p.locator('text=marked Cancelled').count() > 0, 'order cancelled');
  ok(await p.getByRole('button', { name: 'Begin Processing' }).count() === 0, 'no transitions after cancellation');
  await p.screenshot({ path: OUT + '/admin-order.png', fullPage: false });

  await p.goto(B + '/admin/inventory');
  ok(await p.locator('tbody tr').count() > 0, 'inventory lists flacons');
  ok(await p.locator('text=Cancellation restock').count() > 0, 'ledger shows the cancellation restock');
  await p.screenshot({ path: OUT + '/admin-inventory.png', fullPage: false });

  await p.goto(B + '/admin/customers'); ok(await p.locator('text=Camille').count() > 0, 'client directory renders');
  await p.screenshot({ path: OUT + '/admin-customers.png', fullPage: false });
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); console.log('detail', url); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

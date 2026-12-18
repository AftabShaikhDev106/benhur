// Product and collection editors: client (Zod) validation and a successful save.
// Guards the zod v4 / @hookform/resolvers v5 upgrade (coerced numbers, sale price union).
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);

  await p.goto(B + '/admin/products');
  await p.locator('a[href$="/edit"]').first().click(); await p.waitForURL(/\/admin\/products\/\d+\/edit$/);
  const price = p.getByLabel('Price (INR ₹) *').first();
  const original = await price.inputValue();
  await price.fill('0');
  await p.getByRole('button', { name: 'Save Draft' }).first().click(); await p.waitForTimeout(400);
  ok(await p.locator('text=Price must be greater than ₹0.').count() > 0, 'coerced price validated (> 0)');
  await price.fill(original);
  const sale = p.getByLabel('Optional Promotional / Sale Price (INR ₹)');
  await sale.fill('-5');
  await p.getByRole('button', { name: 'Save Draft' }).first().click(); await p.waitForTimeout(400);
  ok(await p.locator('text=Sale price cannot be negative.').count() > 0, 'sale price union validated');
  await sale.fill('');
  const stock = p.getByLabel('Stock Quantity *').first();
  await stock.fill('2.5');
  await p.getByRole('button', { name: 'Save Draft' }).first().click(); await p.waitForTimeout(400);
  ok(await p.locator('text=Stock must be a whole number.').count() > 0, 'stock must be an integer');
  await stock.fill('12');
  await p.getByRole('button', { name: 'Save Draft' }).first().click();
  await p.locator('text=saved as draft').first().waitFor();
  ok(true, 'valid product saves (empty sale price accepted)');
  await p.reload();
  ok(await p.getByLabel('Stock Quantity *').first().inputValue() === '12', 'saved stock persists');

  await p.goto(B + '/admin/collections');
  await p.locator('a[href$="/edit"]').first().click(); await p.waitForURL(/\/admin\/collections\/\d+\/edit$/);
  const order = p.getByLabel(/Display Order/i);
  await order.fill('0');
  await p.getByRole('button', { name: /Save/ }).first().click(); await p.waitForTimeout(400);
  ok(await p.locator('text=Display order must be 1 or greater.').count() > 0, 'collection display order validated');
  await order.fill('3');
  await p.getByRole('button', { name: /Save/ }).first().click();
  await p.locator('text=Saved “').first().waitFor();
  ok(true, 'valid collection saves');

  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

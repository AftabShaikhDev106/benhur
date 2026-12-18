// Admin smoke: guard, demo-credential login, product list and editor render.
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/admin'); ok(/\/login\?mode=admin/.test(p.url()), 'guest → admin login');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit], form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  ok(true, 'admin dashboard reached');
  await p.goto(B + '/admin/products'); ok(await p.locator('text=Oud Céleste').count() > 0, 'product list renders from DB');
  await p.goto(B + '/admin/settings');
  await p.fill('input[name=standardShippingFee]', '525');
  await p.getByRole('button', { name: 'Save Settings' }).click(); await p.waitForTimeout(900);
  ok(await p.locator('text=Storefront settings saved.').count() > 0, 'settings saved');
  await p.reload(); ok(await p.inputValue('input[name=standardShippingFee]') === '525', 'saved setting persists after reload');
  await p.fill('input[name=contactEmail]', 'not-an-email');
  await p.getByRole('button', { name: 'Save Settings' }).click(); await p.waitForTimeout(400);
  ok(await p.locator('text=Enter a valid email address.').count() > 0, 'settings validation shown');
  await p.goto(B + '/admin/audit');
  ok(await p.locator('text=Settings updated').count() > 0 && await p.locator('text=standardShippingFee').count() > 0, 'audit trail shows the settings change');
  await p.selectOption('select[name=area]', 'product'); await p.waitForURL(/area=product/);
  ok(await p.locator('text=Settings updated').count() === 0, 'audit trail filters by area');
  await p.goto(B + '/fragrances'); ok(await p.locator('a[href^="/fragrances/"]').count() > 0, 'storefront catalogue renders for admin');
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

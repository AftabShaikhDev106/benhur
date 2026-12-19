// Content integrity (PRE_LAUNCH_AUDIT F1/E3): no prototype leftovers for
// customers; delivery / sample / gift-wrap lines follow store settings only;
// admins still reach the atelier.
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
const setStore = (patch) => execFileSync('php', ['artisan', 'tinker', '--execute',
  `$s = App\\Models\\Setting::getValue(App\\Models\\Setting::STORE) ?? config('storefront.defaults'); App\\Models\\Setting::putValue(App\\Models\\Setting::STORE, array_merge($s, json_decode('${JSON.stringify(patch)}', true))); App\\Services\\Catalogue::flush(); echo 'ok';`]);
const FORBIDDEN = [/Admin Atelier/i, /Prototype/i, /\(Demo\)/i, /Parisian/i, /2 ml/i, /Milestone/i];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext()).newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  setStore({ complimentarySamplesCount: 2, giftWrappingEnabled: true });
  for (const u of ['/', '/fragrances', '/fragrances/ambre-imperial', '/collections', '/cart', '/login']) {
    await p.goto(B + u); await p.waitForLoadState('networkidle');
    const text = await p.locator('body').innerText();
    const hit = FORBIDDEN.find((re) => re.test(text));
    ok(!hit, `${u}: no prototype/unapproved wording${hit ? ' (found ' + hit + ')' : ''}`);
  }
  await p.goto(B + '/fragrances/ambre-imperial'); await p.waitForLoadState('networkidle');
  ok(await p.locator('text=Complimentary delivery above ₹15,000 · 2 complimentary discovery vials · signature gift wrapping available.').count() === 1, 'PDP service line built from settings');
  await p.getByRole('button', { name: /add to bag/i }).first().click(); await p.waitForTimeout(800);
  ok(await p.locator('text=2 complimentary discovery vials · signature gift wrapping available.').count() >= 1, 'bag drawer extras follow settings');

  // Boutique switches extras off → nothing is promised.
  setStore({ complimentarySamplesCount: 0, giftWrappingEnabled: false });
  for (const u of ['/fragrances/ambre-imperial', '/cart']) {
    await p.goto(B + u); await p.waitForLoadState('networkidle');
    const text = await p.locator('body').innerText();
    ok(!/discovery vial/i.test(text) && !/gift wrapping/i.test(text), `${u}: no vial or gift-wrap promise when disabled`);
  }
  await p.goto(B + '/fragrances/ambre-imperial');
  ok(await p.locator('text=Complimentary delivery above ₹15,000.').count() === 1, 'only the configured delivery line remains');
  setStore({ complimentarySamplesCount: 2, giftWrappingEnabled: true });

  // Customer sees "Sign Out"; admin link only for administrators.
  await p.goto(B + '/login'); await p.fill('#identifier, input[name=identifier]', 'camille.laurent@example.com'); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/account$/);
  ok(await p.getByRole('button', { name: 'Sign Out', exact: true }).count() >= 1 && !/\(Demo\)/.test(await p.locator('body').innerText()), 'account shows "Sign Out", no demo wording');
  const phone = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  await phone.goto(B + '/'); await phone.getByRole('button', { name: /menu/i }).first().click(); await phone.waitForTimeout(400);
  ok(await phone.locator('a[href="/admin"], a[href="/admin/dashboard"]').count() === 0, 'guest phone menu has no admin link');
  await phone.goto(B + '/login?mode=admin'); await phone.fill('#identifier, input[name=identifier]', 'atelier-admin@maisonbenhur.example'); await phone.fill('input[type=password]', 'password');
  await phone.locator('main form button[type=submit]').first().click(); await phone.waitForURL(/\/admin$/);
  ok(true, 'admin signs in at /login?mode=admin and lands in the atelier');
  await phone.goto(B + '/'); await phone.getByRole('button', { name: /menu/i }).first().click(); await phone.waitForTimeout(400);
  ok(await phone.locator('a[href="/admin"]').count() === 1, 'admin sees the atelier link in the phone menu');
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

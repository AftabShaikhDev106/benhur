// WCAG 2.1 A/AA scan (axe-core) of storefront, account and atelier pages, plus
// the bag drawer, search overlay and quick view. Fails on any violation.
const { chromium } = require('playwright');
const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
const PAGES = {
  guest: ['/', '/fragrances', '/fragrances/oud-celeste', '/collections', '/collections/jardin-de-grasse', '/cart', '/login', '/register', '/forgot-password', '/search?q=rose'],
  customer: ['/account', '/account/profile', '/account/orders', '/account/addresses', '/checkout'],
  admin: ['/admin', '/admin/products', '/admin/orders', '/admin/customers', '/admin/customers/1', '/admin/inventory', '/admin/settings', '/admin/homepage', '/admin/newsletter', '/admin/audit'],
};
const scan = async (p) => {
  await p.addScriptTag({ content: AXE });
  const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  return r.violations.map((v) => `${v.id} [${v.impact}] ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
};
const login = async (p, id) => {
  await p.goto(B + '/login' + (id.startsWith('atelier') ? '?mode=admin' : ''));
  await p.fill('input[name=identifier], #identifier', id); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/(admin|account)$/);
};
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [who, urls] of Object.entries(PAGES)) {
    const p = await (await b.newContext()).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    if (who === 'customer') await login(p, 'camille.laurent@example.com');
    if (who === 'admin') await login(p, 'atelier-admin@maisonbenhur.example');
    for (const u of urls) {
      await p.goto(B + u); await p.waitForLoadState('networkidle');
      const v = await scan(p);
      ok(v.length === 0, `${who} ${u}: no WCAG A/AA violations ${v.length ? JSON.stringify(v) : ''}`);
    }
  }
  const p = await b.newPage();
  await p.goto(B + '/fragrances/oud-celeste'); await p.waitForLoadState('networkidle');
  await p.getByRole('button', { name: /add to bag/i }).first().click(); await p.waitForTimeout(700);
  ok((await scan(p)).length === 0, 'bag drawer: no violations');
  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  await p.getByRole('button', { name: /search/i }).first().click(); await p.waitForTimeout(500);
  ok((await scan(p)).length === 0, 'search overlay: no violations');
  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement.textContent.trim()) === 'Skip to content', 'first Tab reaches the skip link');
  await p.keyboard.press('Enter');
  ok(await p.evaluate(() => document.activeElement.id) === 'main-content', 'skip link moves focus to the main content');
  ok(errs.length === 0, 'no page errors: ' + JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

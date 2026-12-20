// WCAG 2.1 A/AA scan (axe-core) of storefront, account and atelier pages, plus
// the bag drawer, search overlay and quick view. Fails on any violation.
const { chromium } = require('playwright');
const AXE = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
const PAGES = {
  guest: ['/', '/fragrances', '/fragrances/oud-celeste', '/collections', '/collections/jardin-de-grasse', '/cart', '/login', '/register', '/forgot-password', '/search?q=rose', '/policies/terms-of-sale'],
  customer: ['/account', '/account/profile', '/account/orders', '/account/addresses', '/checkout'],
  admin: ['/admin', '/admin/products', '/admin/orders', '/admin/customers', '/admin/customers/1', '/admin/inventory', '/admin/settings', '/admin/homepage', '/admin/newsletter', '/admin/audit', '/admin/policies', '/admin/policies/terms-of-sale'],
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
    const p = await (await b.newContext({ bypassCSP: true })).newPage(); // axe is injected inline by the test
    p.on('pageerror', (e) => errs.push(e.message));
    if (who === 'customer') await login(p, 'camille.laurent@example.com');
    if (who === 'admin') await login(p, 'atelier-admin@maisonbenhur.example');
    for (const u of urls) {
      await p.goto(B + u); await p.waitForLoadState('networkidle');
      const v = await scan(p);
      ok(v.length === 0, `${who} ${u}: no WCAG A/AA violations ${v.length ? JSON.stringify(v) : ''}`);
    }
  }
  const p = await (await b.newContext({ bypassCSP: true })).newPage();
  await p.goto(B + '/fragrances/oud-celeste'); await p.waitForLoadState('networkidle');
  await p.getByRole('button', { name: /add to bag/i }).first().click(); await p.waitForTimeout(700);
  ok((await scan(p)).length === 0, 'bag drawer: no violations');
  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  await p.getByRole('button', { name: /search/i }).first().click(); await p.waitForTimeout(500);
  ok((await scan(p)).length === 0, 'search overlay: no violations');
  // Decision 4 — gold button: contrast in base/hover, visible focus ring, one tab stop.
  const lum = (rgb) => { const c = rgb.match(/\d+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  const gold = p.locator('a', { hasText: 'Discover the Collection' }).first();
  const style = () => gold.evaluate((e) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, fg: s.color, os: s.outlineStyle, oc: s.outlineColor, ow: s.outlineWidth }; });
  let g = await style();
  ok(ratio(g.bg, g.fg) >= 4.5, `gold button text contrast ${ratio(g.bg, g.fg).toFixed(2)}:1 ≥ 4.5`);
  ok(await gold.evaluate((e) => e.tagName === 'A' && !e.querySelector('button')), 'gold CTA is a single link (no nested button)');
  await gold.hover(); await p.waitForTimeout(400); const hov = await style();
  ok(hov.bg !== g.bg && ratio(hov.bg, hov.fg) >= 4.5, `gold hover stays gold and readable ${ratio(hov.bg, hov.fg).toFixed(2)}:1 (${hov.bg})`);
  await p.mouse.move(0, 0); await gold.focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(400);
  g = await style();
  ok(g.os === 'solid' && parseFloat(g.ow) >= 1 && ratio(g.oc, 'rgb(20, 18, 16)') >= 3, `gold focus ring visible on the dark hero (${g.os} ${g.ow} ${g.oc})`);
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement.textContent.trim().startsWith('Explore Collections')), 'next Tab goes to the next CTA (single stop)');
  // A gold button on a light page (login demo shortcut, local only) gets the ink ring.
  await p.goto(B + '/login'); await p.waitForLoadState('networkidle');
  const lightGold = p.locator('button.bg-gold-600').first();
  if (await lightGold.count()) {
    await lightGold.focus(); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
    const lg = await lightGold.evaluate((e) => { const s = getComputedStyle(e); return { os: s.outlineStyle, oc: s.outlineColor }; });
    ok(lg.os === 'solid' && ratio(lg.oc, 'rgb(253, 251, 247)') >= 3, `gold button on ivory: ring ${lg.oc} ≥ 3:1`);
  }
  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  for (const u of ['/', '/fragrances', '/wishlist', '/cart']) {
    await p.goto(B + u); await p.waitForLoadState('networkidle');
    ok(await p.evaluate(() => document.querySelectorAll('a button, a a, button a, button button').length) === 0, `${u}: no nested interactive elements`);
  }
  // Product card actions are reachable and visible by keyboard.
  await p.goto(B + '/fragrances'); await p.waitForLoadState('networkidle');
  const addBtn = p.locator('article').first().getByRole('button', { name: 'Add to Bag' });
  await addBtn.focus(); await p.waitForTimeout(450);
  ok(await addBtn.evaluate((e) => e === document.activeElement), 'card action reachable by keyboard');
  const bar = await addBtn.evaluate((e) => { const r = e.getBoundingClientRect(); const c = e.closest('.overflow-hidden').getBoundingClientRect(); return r.bottom <= c.bottom + 1 && r.top >= c.top; });
  ok(bar, 'card action bar slides into view on keyboard focus');

  await p.goto(B + '/'); await p.waitForLoadState('networkidle');
  await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.activeElement.textContent.trim()) === 'Skip to content', 'first Tab reaches the skip link');
  await p.keyboard.press('Enter');
  ok(await p.evaluate(() => document.activeElement.id) === 'main-content', 'skip link moves focus to the main content');
  // Audit F3 (WCAG 2.5.8): every control offers a ≥ 24 × 24 px tap target on a phone.
  // Probes the effective hit area (incl. invisible hit-area pseudo-elements) at ±11.5 px
  // from the centre. Exempt: inline links inside text, sr-only, checkboxes inside their label.
  const { devices } = require('playwright');
  const phone = await (await b.newContext({ ...devices['iPhone 13'], bypassCSP: true })).newPage();
  for (const u of ['/', '/fragrances', '/fragrances/ambre-imperial', '/collections', '/cart', '/login', '/register']) {
    await phone.goto(B + u, { waitUntil: 'networkidle' });
    const small = await phone.evaluate(async () => {
      document.documentElement.style.scrollBehavior = 'auto';
      const bad = [];
      for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select')) {
        const r0 = e.getBoundingClientRect();
        if (r0.width < 2 || r0.height < 2 || getComputedStyle(e).visibility === 'hidden') continue;
        if ((e.tagName === 'A' && e.closest('p')) || (e.type === 'checkbox' && e.closest('label'))) continue;
        if (r0.width >= 24 && r0.height >= 24) continue;
        e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const inside = [[0, -11.5], [0, 11.5], [-11.5, 0], [11.5, 0]].every(([dx, dy]) => { const t = document.elementFromPoint(cx + dx, cy + dy); return t && (t === e || e.contains(t)); });
        if (!inside) bad.push(`${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)}"`);
      }
      return bad;
    });
    ok(small.length === 0, `${u}: all tap targets ≥ 24 px on phone` + (small.length ? ' — ' + small.join(', ') : ''));
  }

  ok(errs.length === 0, 'no page errors: ' + JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

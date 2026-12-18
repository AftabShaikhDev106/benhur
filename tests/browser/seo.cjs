// Server-rendered head + Inertia visits: title/description/canonical update on
// client navigation without duplicate tags.
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
const head = (p) => p.evaluate(() => ({
  title: document.title,
  titles: document.querySelectorAll('head title').length,
  descriptions: document.querySelectorAll('head meta[name=description]').length,
  description: document.querySelector('head meta[name=description]')?.content,
  canonical: document.querySelector('head link[rel=canonical]')?.href,
  canonicals: document.querySelectorAll('head link[rel=canonical]').length,
  robots: document.querySelector('head meta[name=robots]')?.content,
}));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/');
  let h = await head(p);
  ok(h.title === 'MAISON BENHUR — Haute Parfumerie · Paris & Grasse' && h.titles === 1, 'home title, single <title>');
  await p.locator('a[href^="/fragrances/"]').first().click();
  await p.waitForURL(/\/fragrances\/[a-z0-9-]+$/); await p.waitForTimeout(300);
  h = await head(p);
  ok(/ — MAISON BENHUR$/.test(h.title) && !h.title.startsWith('MAISON'), 'client visit updates title: ' + h.title);
  ok(h.titles === 1 && h.descriptions === 1 && h.canonicals === 1, 'no duplicated head tags after visit');
  ok(h.canonical === p.url().split('?')[0] && h.robots === 'index, follow', 'canonical and robots follow the page');
  await p.goto(B + '/cart'); h = await head(p);
  ok(h.title === 'Shopping Bag — MAISON BENHUR' && h.robots === 'noindex, nofollow', 'bag is noindex');
  const missing = await p.goto(B + '/fragrances/no-such-fragrance');
  ok(missing.status() === 404 && await p.locator('text=Composition Unavailable').count() === 1, 'unknown fragrance: HTTP 404 with the not-found page');
  h = await head(p); ok(h.robots === 'noindex, nofollow', 'unknown fragrance is noindex');
  errs.splice(0, errs.length, ...errs.filter((e) => !/status of 404/.test(e))); // the intentional 404 above
  const r = await p.request.get(B + '/sitemap.xml'); const xml = await r.text();
  ok(r.ok() && xml.includes('<urlset') && xml.includes('/fragrances/'), 'sitemap served');
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

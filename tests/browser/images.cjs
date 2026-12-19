// Audit D2: storefront photography is served from responsive variants and no
// image is broken. Audit S9: brand fonts are self-hosted (no third-party request). Run against `php artisan serve` on a freshly seeded database.
const { chromium, devices } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  const errs = []; let originals = 0; const foreign = new Set();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('request', r => { const h = new URL(r.url()).host; if (h !== new URL(B).host) foreign.add(h); });
  p.on('response', r => { if (/\/images\/[^/]+\.jpe?g$/.test(new URL(r.url()).pathname)) originals++; });
  for (const u of ['/', '/fragrances', '/collections', '/fragrances/ambre-imperial']) {
    await p.goto(B + u, { waitUntil: 'networkidle' });
    for (let y = 0; y < 20; y++) { await p.mouse.wheel(0, 800); await p.waitForTimeout(80); }
    await p.waitForLoadState('networkidle');
    const imgs = await p.evaluate(() => [...document.images].filter(i => i.complete).map(i => ({ src: i.currentSrc || i.src, w: i.naturalWidth })));
    ok(imgs.length > 0 && imgs.every(i => i.w > 0), `${u}: ${imgs.length} images, none broken`);
    ok(imgs.some(i => i.src.includes('/images/responsive/')), `${u}: responsive variants in use`);
  }
  const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family} ${f.weight} ${f.style}`); });
  ok(fonts.some(f => f.startsWith('"Cormorant Garamond"') || f.startsWith('Cormorant Garamond')) && fonts.some(f => /Inter/.test(f)), 'self-hosted Cormorant Garamond and Inter loaded: ' + [...new Set(fonts)].slice(0, 4).join(', '));
  ok(foreign.size === 0, 'no third-party requests (fonts self-hosted): ' + [...foreign].join(', '));
  ok(originals === 0, `no full-size original JPEG downloaded on phone (${originals})`);
  ok(errs.length === 0, 'no console errors: ' + errs.join(' | '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

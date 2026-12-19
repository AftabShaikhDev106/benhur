// Page-weight measurement used for the Stage 1 before/after comparison.
// Conditions: Chromium, iPhone 13 emulation (390×844 @3x), cold cache, local
// `php artisan serve` on a freshly seeded DB, wait for network idle + 1.5 s,
// then scroll to the bottom (so lazy images load) and wait again.
// Reports transferred bytes by type plus a gzip estimate for JS/CSS/HTML
// (the dev server does not compress; production should).
const { chromium, devices } = require('playwright');
const zlib = require('zlib');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const PAGES = ['/', '/fragrances', '/fragrances/ambre-imperial', '/collections'];
(async () => {
  const b = await chromium.launch(); const out = [];
  for (const u of PAGES) {
    for (const scroll of [false, true]) {
      const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
      const r = { page: u, scrolled: scroll, html: 0, js: 0, css: 0, img: 0, font: 0, other: 0, gz: 0, imgs: [] };
      p.on('response', async (res) => { try { const body = await res.body(); const t = res.headers()['content-type'] || ''; const n = body.length;
        if (t.includes('html')) { r.html += n; r.gz += zlib.gzipSync(body).length; }
        else if (t.includes('javascript')) { r.js += n; r.gz += zlib.gzipSync(body).length; }
        else if (t.includes('css')) { r.css += n; r.gz += zlib.gzipSync(body).length; }
        else if (t.startsWith('image')) { r.img += n; r.gz += n; r.imgs.push([n, res.url().replace(B, '')]); }
        else if (t.includes('font')) { r.font += n; r.gz += n; } else { r.other += n; r.gz += n; } } catch {} });
      await p.goto(B + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
      if (scroll) { for (let y = 0; y < 30; y++) { await p.mouse.wheel(0, 900); await p.waitForTimeout(120); } await p.waitForLoadState('networkidle'); await p.waitForTimeout(1000); }
      r.total = r.html + r.js + r.css + r.img + r.font + r.other; r.imgs.sort((a, c) => c[0] - a[0]); r.imgs = r.imgs.slice(0, 4).map(([n, url]) => `${(n / 1024).toFixed(0)}KB ${url}`);
      out.push(r); await ctx.close();
    }
  }
  const k = (n) => (n / 1024).toFixed(0).padStart(5) + 'KB';
  for (const r of out) console.log(`${r.page.padEnd(28)} ${r.scrolled ? 'full-scroll' : 'first-view '} total ${k(r.total)} | img ${k(r.img)} js ${k(r.js)} css ${k(r.css)} html ${k(r.html)} | with gzip ≈${k(r.gz)}`);
  console.log('\nLargest images (first view):'); for (const r of out.filter((x) => !x.scrolled)) console.log(' ', r.page, '→', r.imgs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

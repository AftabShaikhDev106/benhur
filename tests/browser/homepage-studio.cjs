// Homepage Studio: edit hero copy, hide a section, reorder, curate a shelf, upload a hero image,
// reject an unsafe link, publish, then verify the public homepage. Needs a freshly seeded DB.
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const OUT = process.argv[2] || require('os').tmpdir();
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/422/.test(m.text()) && errs.push(m.text()));
  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  await p.goto(B + '/admin/homepage'); ok(await p.locator('text=Homepage Editorial Studio').count() > 0, 'studio renders');

  // Unsafe link is refused by the server and nothing is published.
  await p.fill('input[name="hero.ctaHref"]', 'javascript:alert(1)');
  await p.getByRole('button', { name: 'Publish Homepage' }).click(); await p.waitForTimeout(900);
  ok(await p.locator('text=Use an internal path').count() > 0, 'unsafe link rejected with field error');
  ok(await p.inputValue('input[name="hero.ctaHref"]') === 'javascript:alert(1)', 'refused publish keeps the edits in the editor');
  await p.fill('input[name="hero.ctaHref"]', '/fragrances');

  await p.fill('input[name="hero.heading"]', 'Nuit de Grasse');
  await p.setInputFiles('input[aria-label="Upload Desktop image"]', require('path').join(__dirname, '../fixtures/hero-upload.png'));
  await p.waitForTimeout(1500);
  const heroSrc = await p.locator('img[alt="Desktop image"]').getAttribute('src');
  ok(/^\/storage\/homepage\/.+\.webp$/.test(heroSrc || ''), 'hero image uploaded and re-encoded: ' + heroSrc);

  await p.getByRole('button', { name: 'Hide Bestsellers' }).click();
  await p.getByRole('button', { name: 'Move Private Salon Newsletter up' }).click();
  await p.locator('li', { hasText: 'Featured Fragrances' }).locator('button', { hasText: 'Featured Fragrances' }).click();
  const before = await p.locator('ol li:has(button[aria-label="Remove from shelf"])').count();
  await p.selectOption('select[aria-label="Add a fragrance to this shelf"]', { index: 1 });
  ok(await p.locator('ol li:has(button[aria-label="Remove from shelf"])').count() === before + 1, 'fragrance added to curated shelf');

  await p.getByRole('button', { name: 'Publish Homepage' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('text=Homepage published').count() > 0, 'published');
  await p.screenshot({ path: OUT + '/homepage-studio.png', fullPage: false });

  const shop = await b.newPage(); await shop.goto(B + '/');
  ok(await shop.locator('h1, h2', { hasText: 'Nuit de Grasse' }).count() > 0, 'public homepage shows the new hero heading');
  ok((await shop.content()).includes(heroSrc), 'public homepage uses the uploaded hero image');
  const hero = await shop.evaluate(() => { const i = document.querySelector('section picture img'); return i && { current: i.currentSrc, set: i.getAttribute('srcset'), w: i.naturalWidth }; });
  ok(hero && /-(480|960|1600|full-\d+)\.webp$/.test(hero.current) && hero.w > 0 && /-full-(\d+)\.webp \1w$/.test(hero.set || '')
    && (Number((hero.set.match(/-full-(\d+)/) || [])[1]) <= 480 || /-480\.webp 480w/.test(hero.set)),
    'uploaded hero served from a responsive WebP variant: ' + (hero && hero.current));
  await shop.screenshot({ path: OUT + '/homepage-public.png', fullPage: false });
  // Revision history: the original homepage can be loaded back and republished.
  await p.bringToFront(); await p.goto(B + '/admin/homepage');
  const history = p.getByRole('list', { name: 'Published versions' });
  ok(await history.locator('li').count() === 2, 'history lists the live version and the pre-history baseline');
  await history.locator('li').nth(1).getByRole('button', { name: 'Load into editor' }).click();
  await p.locator('text=An earlier version is in the editor').waitFor();
  ok(await p.inputValue('input[name="hero.heading"]') !== 'Nuit de Grasse', 'earlier version loaded into the editor (not yet published)');
  await shop.goto(B + '/');
  ok(await shop.locator('h1, h2', { hasText: 'Nuit de Grasse' }).count() > 0, 'loading changes nothing on the storefront');
  await p.getByRole('button', { name: 'Publish Homepage' }).click();
  await p.locator('text=Homepage published').waitFor();
  await shop.goto(B + '/');
  ok(await shop.locator('h1, h2', { hasText: 'Nuit de Grasse' }).count() === 0, 'republishing restores the earlier homepage');
  ok(await p.getByRole('list', { name: 'Published versions' }).locator('li').count() === 3, 'the restore is itself a new version');
  await p.screenshot({ path: OUT + '/homepage-history.png', fullPage: false });
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

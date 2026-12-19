// Audit D1: the storefront catalogue travels once per browser and again only
// when it changes; the atelier's draft-inclusive catalogue never reaches the
// storefront. Run against `php artisan serve` on a freshly seeded database.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const php = (code) => execFileSync('php', ['artisan', 'tinker', '--execute', code]).toString().trim().split('\n').pop();
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  // Record every Inertia XHR page response.
  const visits = [];
  p.on('response', async (r) => {
    if (r.headers()['x-inertia']) { // Inertia JSON page responses (also after a redirect)
      try { const j = await r.json(); visits.push({ url: r.url(), props: Object.keys(j.props), size: (await r.body()).length }); } catch { /* redirects */ }
    }
  });
  const lastVisit = () => visits[visits.length - 1];
  const waitVisit = async (n) => { for (let i = 0; visits.length === n; i++) { if (i > 100) throw new Error('no Inertia visit recorded'); await p.waitForTimeout(50); } };
  const clickAndWait = async (locator, url) => { const n = visits.length; await locator.click(); await p.waitForURL(url); await waitVisit(n); };
  const navigate = async (href) => { const n = visits.length; await p.locator(`a[href="${href}"]`).first().click(); await p.waitForURL(new RegExp(href.replace('/', '\\/') + '$')); await waitVisit(n); };

  await p.goto(B + '/');
  await navigate('/fragrances');
  ok(!lastVisit().props.includes('catalog'), `second visit skips the catalogue (${lastVisit().size} bytes)`);
  const cards = await p.locator('main a[href^="/fragrances/"]').count();
  ok(cards > 0, `catalogue page still renders products from the kept copy (${cards} links)`);

  php("App\\Models\\Product::where('slug','oud-celeste')->first()->update(['name' => 'Oud Céleste Nouveau']);");
  await navigate('/collections');
  ok(lastVisit().props.includes('catalog'), 'after a catalogue change the next visit resends it');
  await navigate('/fragrances');
  ok(await p.locator('text=Oud Céleste Nouveau').count() > 0, 'renamed product shown without a full reload');

  // Atelier: a draft is visible there, but never on the storefront — even when
  // the browser held the current storefront catalogue before entering the atelier.
  php("App\\Models\\Product::where('slug','oud-celeste')->first()->update(['status' => 'draft']);");
  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  await clickAndWait(p.getByRole('link', { name: 'View Storefront' }).first(), B + '/');
  ok(lastVisit().props.includes('catalog'), 'storefront catalogue (current version) received');
  await clickAndWait(p.getByRole('link', { name: 'Admin — account' }).first(), /\/admin(\/dashboard)?$/);
  ok(lastVisit().props.includes('adminCatalog') && !lastVisit().props.includes('catalog'), 'atelier visit carries adminCatalog only');
  await navigate('/admin/products');
  ok(await p.locator('text=Oud Céleste Nouveau').count() > 0, 'atelier lists the draft');
  await clickAndWait(p.getByRole('link', { name: 'View Storefront' }).first(), B + '/');
  // Atelier pages carry no `catalog`, so the browser holds no storefront copy on
  // the way out and Laravel sends a fresh one — never the admin catalogue.
  ok(lastVisit().props.includes('catalog') && !lastVisit().props.includes('adminCatalog'), 'back on the storefront: fresh storefront catalogue, no admin catalogue');
  await navigate('/fragrances');
  ok(await p.locator('text=Oud Céleste Nouveau').count() === 0 && await p.locator('main a[href^="/fragrances/"]').count() > 0,
    'draft not shown on the storefront after leaving the atelier');

  ok(errs.length === 0, 'no console errors: ' + errs.join(' | '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

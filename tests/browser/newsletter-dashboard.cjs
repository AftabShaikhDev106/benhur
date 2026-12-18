// Newsletter persistence (homepage + footer forms, admin list, CSV, signed unsubscribe)
// and the SQL-aggregated dashboard (range switching). Run against `php artisan serve`
// on a freshly seeded database.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
const stamp = Date.now();
const homeEmail = `salon.home.${stamp}@example.com`;
const footEmail = `salon.foot.${stamp}@example.com`;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));

  await p.goto(B + '/');
  const salon = p.locator('section', { hasText: 'Letters from Grasse' });
  await salon.locator('input[type=email]').fill('nope');
  await salon.getByRole('button', { name: 'Subscribe' }).click();
  ok(await salon.locator('text=Please enter a valid email address.').count() > 0, 'homepage form: client validation');
  await salon.locator('input[type=email]').fill(homeEmail.toUpperCase());
  await salon.getByRole('button', { name: 'Subscribe' }).click();
  await salon.locator(`text=${homeEmail}`).waitFor();
  ok(true, 'homepage form: server confirmation shows normalised address');

  const footer = p.locator('footer');
  await footer.locator('input[type=email]').fill('bad@');
  await footer.getByRole('button', { name: 'Subscribe to newsletter' }).click();
  ok(await footer.locator('[role=alert]').count() > 0, 'footer form: invalid address refused');
  await footer.locator('input[type=email]').fill(footEmail);
  await footer.getByRole('button', { name: 'Subscribe to newsletter' }).click();
  await footer.locator('text=Your address is on our list.').waitFor();
  ok(true, 'footer form: subscribed');

  // Admin: list, filter, CSV.
  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  ok(await p.locator('text=Total Revenue').count() > 0, 'dashboard renders server report');
  ok(await p.locator('text=Asia/Kolkata calendar').count() > 0, 'dashboard states reporting calendar');
  await p.selectOption('select[aria-label="Dashboard date range"]', 'year');
  await p.waitForURL(/\/admin\?range=year$/);
  await p.locator('text=This year · Monthly').waitFor();
  ok(true, 'range switch reloads the report (?range=year, monthly series)');
  await p.selectOption('select[aria-label="Dashboard date range"]', 'today');
  await p.waitForURL(/\/admin\?range=today$/);
  ok(await p.locator('text=vs. yesterday').count() > 0, 'today range compares with yesterday');
  await p.getByRole('button', { name: 'Refresh' }).click(); await p.waitForTimeout(600);
  ok(/range=today/.test(p.url()), 'refresh keeps the range');

  await p.goto(B + '/admin/newsletter');
  ok(await p.locator(`text=${homeEmail}`).count() === 1 && await p.locator(`text=${footEmail}`).count() === 1, 'admin list shows both addresses');
  await p.fill('#newsletter-search', `salon.foot.${stamp}`); await p.keyboard.press('Enter');
  await p.waitForURL(/search=/); await p.waitForTimeout(300);
  ok(await p.locator(`text=${homeEmail}`).count() === 0 && await p.locator(`text=${footEmail}`).count() === 1, 'admin search filters');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('link', { name: 'Export CSV' }).click()]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  ok(csv.startsWith('email,status,source') && csv.includes(footEmail) && !csv.includes(homeEmail), 'CSV export honours filter');

  // Signed unsubscribe link (as it would appear in a future letter). The signature covers
  // the host, so the link is opened exactly as generated from APP_URL.
  const url = execFileSync('php', ['artisan', 'tinker', '--execute',
    `echo App\\Models\\NewsletterSubscriber::where('email','${homeEmail}')->first()->unsubscribeUrl();`]).toString().trim().split('\n').pop();
  await p.goto(url);
  ok(await p.locator('text=Leave the Private Salon?').count() > 0, 'signed link shows confirmation, changes nothing yet');
  await p.getByRole('button', { name: 'Unsubscribe' }).click();
  await p.locator('text=You Have Left the Salon').waitFor();
  ok(true, 'unsubscribe confirmed');
  await p.goto(url.replace(/signature=[0-9a-f]+/, 'signature=deadbeef'));
  ok(await p.locator('text=Leave the Private Salon?').count() === 0, 'tampered signature refused');
  errs.splice(0, errs.length, ...errs.filter(e => !/403/.test(e)));
  await p.goto(B + '/admin/newsletter?status=unsubscribed');
  ok(await p.locator(`text=${homeEmail}`).count() === 1, 'admin sees the unsubscribed status');

  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

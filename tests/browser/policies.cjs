// Audit C2 groundwork: the owner writes and publishes policy pages in the atelier;
// they appear in the footer, at registration and as public pages only once
// published. Run against `php artisan serve` on a freshly seeded database.
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text()));

  const guest = await b.newPage();
  ok((await guest.goto(B + '/policies/terms-of-sale')).status() === 404, 'unpublished page is a 404');
  await guest.goto(B + '/');
  ok(await guest.locator('footer nav[aria-label="Policies"]').count() === 0, 'no policy links in the footer before publication');

  await p.goto(B + '/login?mode=admin');
  await p.fill('input[name=identifier], #identifier', 'atelier-admin@maisonbenhur.example'); await p.fill('input[type=password]', 'password');
  await p.locator('form button[type=submit]').first().click(); await p.waitForURL(/\/admin$/);
  await p.getByRole('link', { name: 'Policies' }).first().click(); await p.waitForURL(/\/admin\/policies$/);
  ok(await p.locator('text=Not written').count() === 5, 'atelier lists five unwritten pages');
  await p.locator('tr', { hasText: 'Terms of Sale' }).getByRole('link', { name: 'Edit' }).click(); await p.waitForURL(/terms-of-sale$/);

  await p.check('input[name=published]');
  await p.getByRole('button', { name: 'Save Page' }).click();
  ok(await p.locator('text=Write the page before publishing it.').count() === 1, 'cannot publish an empty page');
  // A save the server refuses (title too short) must keep what was typed.
  await p.uncheck('input[name=published]');
  await p.fill('#policy-body', 'Draft text that must survive.'); await p.fill('input[name=title]', 'x');
  await p.getByRole('button', { name: 'Save Page' }).click();
  await p.locator('text=/at least 2 characters/').waitFor();
  ok(await p.inputValue('#policy-body') === 'Draft text that must survive.' && await p.inputValue('input[name=title]') === 'x', 'refused save keeps the typed text');
  await p.fill('input[name=title]', 'Terms of Sale'); await p.check('input[name=published]');
  await p.fill('#policy-body', '## Orders\n\nEvery order is confirmed by email.\n\n- First point\n- Second point');
  ok(await p.locator('section[aria-label=Preview] h2', { hasText: 'Orders' }).count() === 1 && await p.locator('section[aria-label=Preview] li').count() === 2, 'live preview renders heading and list');
  await p.getByRole('button', { name: 'Save Page' }).click();
  await p.locator('text=Page saved and published.').waitFor();
  ok(true, 'page saved and published');

  await guest.goto(B + '/');
  const link = guest.locator('footer nav[aria-label="Policies"] a', { hasText: 'Terms of Sale' });
  ok(await link.count() === 1, 'footer links the published page');
  await link.click(); await guest.waitForURL(/\/policies\/terms-of-sale$/);
  ok(await guest.locator('main h1', { hasText: 'Terms of Sale' }).count() === 1 && await guest.locator('main h2', { hasText: 'Orders' }).count() === 1 && await guest.locator('main li').count() === 2, 'public page renders the text');
  await guest.goto(B + '/register');
  ok(await guest.locator('label a[href="/policies/terms-of-sale"]').count() === 1 && await guest.locator('label a[href="/policies/privacy-policy"]').count() === 0, 'registration links the published terms only');

  await p.uncheck('input[name=published]'); await p.getByRole('button', { name: 'Save Page' }).click();
  await p.locator('text=Page saved as a draft').waitFor();
  ok((await guest.goto(B + '/policies/terms-of-sale')).status() === 404, 'unpublishing hides the page again');
  await p.goto(B + '/admin/audit?area=policy');
  ok(await p.locator('text=Terms of Sale').count() > 0, 'audit trail records policy changes');
  ok(errs.length === 0, 'no console errors: ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });

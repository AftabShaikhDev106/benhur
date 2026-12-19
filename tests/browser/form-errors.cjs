// Audit F4: a throttled Inertia form post shows a readable inline message and
// never Inertia's raw-HTML error modal. Run against `php artisan serve` on a
// freshly seeded database (the newsletter limit is 6 per minute per IP).
const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && !/429|Too Many Requests/.test(m.text()) && errs.push(m.text()));

  await p.goto(B + '/');
  const footer = p.locator('footer');
  for (let i = 1; i <= 6; i++) {
    await footer.locator('input[type=email]').fill(`throttle${i}.${Date.now()}@example.com`);
    await footer.getByRole('button', { name: 'Subscribe to newsletter' }).click();
    await footer.locator('text=please confirm through the link we have emailed you').waitFor();
    await p.goto(B + '/'); // fresh form each time
  }
  ok(true, 'six subscriptions accepted');

  await footer.locator('input[type=email]').fill(`throttle7.${Date.now()}@example.com`);
  await footer.getByRole('button', { name: 'Subscribe to newsletter' }).click();
  const alert = footer.locator('[role=alert]', { hasText: 'Too many attempts' });
  await alert.waitFor({ timeout: 5000 });
  ok(/Please try again in \d+ seconds?\./.test(await alert.innerText()), 'seventh attempt: inline "Too many attempts … try again in N seconds" message');
  ok(await p.locator('[role=alert]', { hasText: 'Too many attempts' }).filter({ has: p.getByRole('button', { name: 'Dismiss message' }) }).count() === 1, 'layout-level notice also shows the message');
  await p.getByRole('button', { name: 'Dismiss message' }).click();
  ok(await p.getByRole('button', { name: 'Dismiss message' }).count() === 0, 'notice can be dismissed');
  ok(await p.locator('dialog, iframe').count() === 0, 'no Inertia error modal / iframe');
  ok(errs.length === 0, 'no console errors: ' + errs.join(' | '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

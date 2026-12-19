const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const OUT = process.argv[2] || require('os').tmpdir();
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/login');
  await p.fill('input[name=identifier], #identifier', 'camille.laurent@example.com'); await p.fill('input[type=password]', 'password');
  await p.locator('form button[type=submit]').first().click(); await p.waitForURL(/\/account$/);
  const overview = await p.locator('main').innerText(); ok(/Orders\s*\n?\s*\d+/i.test(overview), 'overview shows order count');
  await p.goto(B + '/account/orders'); const n = await p.locator('a[href^="/account/orders/MB-"]').count(); ok(n > 0, `order history lists ${n} order links`);
  await p.locator('a[href^="/account/orders/MB-"]').first().click(); await p.waitForURL(/\/account\/orders\/MB-/);
  ok(await p.locator('text=Order Not Found').count() === 0, 'order detail renders ' + p.url());
  await p.goto(B + '/account/orders/MB-0000-NOPE'); ok(await p.locator('text=Order Not Found').count() > 0, 'unknown order → not found');
  await p.goto(B + '/account/addresses'); const before = await p.locator('article').count();
  await p.getByRole('button', { name: /Add Address/ }).first().click();
  await p.fill('input[name=line1]', '5 Altamount Road'); await p.fill('input[name=city]', 'Mumbai'); await p.fill('input[name=state]', 'Maharashtra');
  await p.fill('input[name=postalCode]', '400026'); await p.fill('input[name=phone]', '+91 98201 55148');
  await p.locator('main form button[type=submit]').click(); await p.waitForTimeout(1200);
  ok(await p.locator('article').count() === before + 1, 'address added and persisted');
  await p.reload(); ok(await p.locator('text=5 Altamount Road').count() === 1, 'address survives reload (server)');
  const card = p.locator('article', { hasText: '5 Altamount Road' });
  if (await card.getByRole('button', { name: /Set as Default/ }).count()) { await card.getByRole('button', { name: /Set as Default/ }).click(); await p.waitForTimeout(900); }
  ok(await p.locator('article', { hasText: '5 Altamount Road' }).locator('text=Default').count() > 0, 'set as default');
  await p.locator('article', { hasText: '5 Altamount Road' }).getByRole('button', { name: /Remove/ }).click(); await p.waitForTimeout(900);
  ok(await p.locator('text=5 Altamount Road').count() === 0, 'address removed');
  ok(await p.locator('article >> text=Default').count() === (before > 0 ? 1 : 0), 'exactly one default remains');
  await p.screenshot({ path: OUT + '/addresses.png', fullPage: false });

  // Change password (then sign in with the new one).
  await p.goto(B + '/account/profile');
  await p.getByLabel('Current Password').fill('wrong-password');
  await p.getByLabel('New Password', { exact: true }).fill('grasse-rose-7');
  await p.getByLabel('Confirm New Password').fill('grasse-rose-7');
  await p.getByRole('button', { name: 'Change Password' }).click(); await p.waitForTimeout(800);
  ok(await p.locator('text=The current password is incorrect.').count() === 1, 'wrong current password refused');
  await p.getByLabel('Current Password').fill('password');
  await p.getByRole('button', { name: 'Change Password' }).click();
  await p.locator('text=Other devices have been signed out.').first().waitFor();
  ok(true, 'password changed');
  await p.getByRole('button', { name: /sign out/i }).first().click().catch(async () => p.request.post(B + '/logout'));
  await p.context().clearCookies(); await p.goto(B + '/login');
  await p.fill('input[name=identifier], #identifier', 'camille.laurent@example.com'); await p.fill('input[type=password]', 'grasse-rose-7');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/account$/);
  ok(true, 'signed in with the new password');

  // Email change needs the current password.
  await p.goto(B + '/account/profile');
  await p.fill('input[name=email]', 'camille.new@example.com');
  const confirmPw = p.getByLabel('Current Password (to confirm the new email)');
  ok(await confirmPw.isVisible(), 'password field appears when the email changes');
  await p.getByRole('button', { name: 'Save Changes' }).click(); await p.waitForTimeout(800);
  ok(await p.locator('text=Enter your current password to change your email address.').count() === 1, 'email change without password refused');
  await confirmPw.fill('grasse-rose-7');
  await p.getByRole('button', { name: 'Save Changes' }).click(); await p.waitForTimeout(1000);
  await p.reload();
  ok(await p.inputValue('input[name=email]') === 'camille.new@example.com', 'email changed with the current password');
  ok(errs.filter(e => !/422/.test(e)).length === 0, 'no console errors: ' + JSON.stringify(errs));
  console.log('errors', errs); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

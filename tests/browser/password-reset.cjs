// Password reset end to end with MAIL_MAILER=log: request link, read it from storage/logs/laravel.log,
// set a new password, sign in with it, and confirm the link cannot be reused. Needs a seeded DB.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const LOG = path.join(__dirname, '../../storage/logs/laravel.log');
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const start = fs.existsSync(LOG) ? fs.statSync(LOG).size : 0;
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(B + '/login'); await p.getByRole('link', { name: 'Forgot your password?' }).click();
  await p.waitForURL(/\/forgot-password/);
  await p.fill('input[type=email]', 'camille.laurent@example.com');
  await p.getByRole('button', { name: 'Send Reset Link' }).click(); await p.waitForTimeout(1200);
  ok(await p.locator('text=If an account exists for that email').count() > 0, 'generic confirmation shown');
  const fresh = fs.readFileSync(LOG, 'utf8').slice(start).replace(/=\r?\n/g, '').replace(/=3D/g, '=');
  const m = fresh.match(/https?:\/\/[^\s"<>]+\/reset-password\/[A-Za-z0-9]+\?email=[^\s"<>\]]+/);
  ok(m, 'reset link written to the mail log');
  const link = m[0].replace(/^https?:\/\/[^/]+/, B);
  await p.goto(link); ok(await p.locator('text=Choose a New Password').count() > 0, 'reset page opens from link');
  await p.fill('input[autocomplete="new-password"] >> nth=0', 'Gr4sse-nouveau');
  await p.fill('input[autocomplete="new-password"] >> nth=1', 'Gr4sse-nouveau');
  await p.getByRole('button', { name: 'Set New Password' }).click(); await p.waitForURL(/\/login/);
  ok(await p.locator('text=Your password has been reset').count() > 0, 'success message on sign-in page');
  await p.fill('input[name=identifier], #identifier', 'camille.laurent@example.com'); await p.fill('input[type=password]', 'Gr4sse-nouveau');
  await p.locator('main form button[type=submit]').first().click(); await p.waitForURL(/\/account/);
  ok(true, 'signed in with the new password');
  const c2 = await b.newContext(); const p2 = await c2.newPage(); await p2.goto(link);
  await p2.fill('input[autocomplete="new-password"] >> nth=0', 'Another-pass-1'); await p2.fill('input[autocomplete="new-password"] >> nth=1', 'Another-pass-1');
  await p2.getByRole('button', { name: 'Set New Password' }).click(); await p2.waitForTimeout(900);
  ok(await p2.locator('text=invalid or has expired').count() > 0, 'link cannot be reused');
  ok(errs.length === 0, 'no console errors: ' + JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

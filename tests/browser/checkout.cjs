const { chromium } = require('playwright');
const B = process.env.APP_URL || 'http://127.0.0.1:8000';
const OUT = process.argv[2] || require('os').tmpdir();
const ok = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  // Legacy localStorage bag gets imported once
  await p.goto(B + '/');
  await p.evaluate(() => { localStorage.setItem('maison_benhur_v2_wishlist', JSON.stringify(['prod-ambre-imperial','nope'])); });
  await p.goto(B + '/fragrances/oud-celeste');
  await p.getByRole('button', { name: 'Add to Shopping Bag', exact: true }).click();
  await p.waitForTimeout(1200);
  const drawer = await p.locator('text=Your Shopping Bag').count(); ok(drawer > 0, 'drawer opened after add-to-bag');
  await p.goto(B + '/cart');
  
  ok(await p.locator('text=Oud Céleste').count() > 0, 'cart page shows server line');
  ok(await p.locator('text=Estimated Tax').count() === 0, 'no fake tax line');
  const wl = await p.evaluate(() => localStorage.getItem('maison_benhur_v2_wishlist')); ok(wl === null, 'legacy wishlist key consumed');
  // increase qty
  await p.getByRole('button', { name: /Increase quantity of Oud/ }).click(); await p.waitForTimeout(800);
  await p.reload(); ok((await p.locator('li span.min-w-\\[2\\.5rem\\]').first().textContent()).trim() === '2', 'quantity persisted server-side after reload');
  // proceed to checkout -> login
  await p.getByRole('button', { name: /Proceed to Checkout/ }).click(); await p.waitForURL(/\/login/); ok(true, 'guest redirected to login');
  await p.fill('input[name=identifier], #identifier', 'camille.laurent@example.com');
  await p.fill('input[type=password]', 'password');
  await p.locator('form button[type=submit]').first().click();
  await p.waitForURL(/\/checkout$/); ok(true, 'returned to /checkout after login, bag merged');
  ok(await p.locator('text=Oud Céleste').count() > 0, 'checkout summary shows merged bag');
  // new address
  if (await p.locator('input[value=new]').count()) await p.check('input[value=new]');
  await p.fill('input[name=postalCode]', '12345'); await p.fill('input[name=line1]', '14 Marine Drive');
  await p.fill('input[name=city]', 'Mumbai'); await p.fill('input[name=state]', 'Maharashtra');
  await p.getByRole('button', { name: /Place Order/ }).click(); await p.waitForTimeout(500);
  ok(await p.locator('text=valid 6-digit PIN').count() > 0, 'client PIN validation shown');
  await p.fill('input[name=postalCode]', '400020');
  await p.fill('#giftNote', 'Bon anniversaire');
  await p.getByRole('button', { name: /Place Order/ }).click();
  
  await p.waitForURL(/\/checkout\/confirmation\/MB-/); ok(true, 'order placed: ' + p.url());
  ok(await p.locator('text=Payment pending').count() > 0, 'honest unpaid notice');
  await p.screenshot({ path: OUT + '/confirmation.png', fullPage: true });
  await p.goto(B + '/cart'); ok(await p.locator('text=Your Shopping Bag is Empty').count() > 0, 'bag emptied after order');
  console.log('errors', errs); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });

// Audit E6: true parallel checkouts competing for the last units.
//
//   PHP_CLI_SERVER_WORKERS=16 php artisan serve --port=8010   (multi-process server)
//   LOAD_TEST_WRITES=1 APP_URL=http://127.0.0.1:8010 node tests/load/concurrent-checkout.cjs [buyers=15] [stock=3]
//
// Creates `buyers` throwaway clients (load-N@example.com), puts 1 unit of one
// variant in each bag, sets that variant's stock to `stock`, then fires every
// checkout at the same moment. Expects exactly `stock` orders, stock 0 (never
// negative), every other buyer refused, a ledger entry per sale and a clean
// `benhur:check-consistency`.
//
// It WRITES to the database in .env (users, bag rows, stock, ledger, orders):
// run only on a disposable, freshly seeded local database, and confirm with
// LOAD_TEST_WRITES=1. It refuses to run when APP_ENV is production.
const { request } = require('playwright');
const { execFileSync } = require('child_process');
const B = process.env.APP_URL || 'http://127.0.0.1:8010';
const BUYERS = Number(process.argv[2] || 15); const STOCK = Number(process.argv[3] || 3);
const php = (code) => execFileSync('php', ['artisan', 'tinker', '--execute', code]).toString().trim().split('\n').pop();
const ok = (c, m) => { if (!c) { console.error('✗ ' + m); process.exitCode = 1; } else console.log('✓', m); };
const address = { fullName: 'Load Test', line1: '14 Marine Drive', city: 'Mumbai', state: 'Maharashtra', postalCode: '400020', country: 'India', phone: '+91 98201 55148' };

(async () => {
  if (process.env.LOAD_TEST_WRITES !== '1') throw new Error('Refusing to write test data: set LOAD_TEST_WRITES=1 (disposable local database only).');
  if (php("echo app()->environment();") === 'production') throw new Error('Refusing to run against a production environment.');
  const variantId = Number(php(`
    $v = App\\Models\\ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->first();
    for ($i = 1; $i <= ${BUYERS}; $i++) {
      $u = App\\Models\\User::updateOrCreate(['email' => "load-$i@example.com"], ['first_name' => 'Load', 'last_name' => "$i", 'password' => Illuminate\\Support\\Facades\\Hash::make('load-test-pass'), 'role' => 'customer']);
      App\\Models\\CartItem::where('user_id', $u->id)->delete();
      App\\Models\\CartItem::create(['user_id' => $u->id, 'product_variant_id' => $v->id, 'quantity' => 1]);
    }
    $before = $v->stock; $v->update(['stock' => ${STOCK}]);
    App\\Services\\InventoryLedger::record($v->id, ${STOCK} - $before, 'adjustment', null, null, 'load test setup');
    echo $v->id;`));
  const ordersBefore = Number(php('echo App\\Models\\Order::count();'));
  const movementsBefore = Number(php('echo (int) App\\Models\\StockMovement::max("id");'));
  console.log(`variant ${variantId}: stock ${STOCK}, ${BUYERS} buyers`);

  // Sign every buyer in (sequentially — sign-in is throttled per IP) and read the server total.
  const buyers = [];
  for (let i = 1; i <= BUYERS; i++) {
    const ctx = await request.newContext({ baseURL: B });
    await ctx.get('/login');
    const xsrf = async () => decodeURIComponent((await ctx.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN').value);
    const login = await ctx.post('/login', { form: { identifier: `load-${i}@example.com`, password: 'load-test-pass' }, headers: { 'X-XSRF-TOKEN': await xsrf() }, maxRedirects: 0 });
    if (login.status() !== 302 || !/account/.test(login.headers().location || '')) throw new Error(`login ${i} failed: ${login.status()}`);
    const html = await (await ctx.get('/checkout')).text();
    const page = JSON.parse(html.match(/data-page="([^"]+)"/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    buyers.push({ ctx, total: page.props.cart.total, token: await xsrf() });
  }

  // Fire all checkouts at once.
  const t0 = Date.now();
  const results = await Promise.all(buyers.map((b) => b.ctx.post('/checkout', {
    data: { address, expectedTotal: b.total }, headers: { 'X-XSRF-TOKEN': b.token, Accept: 'text/html' }, maxRedirects: 0,
  }).then((r) => ({ status: r.status(), location: r.headers().location || '' }))));
  const ms = Date.now() - t0;
  const placed = results.filter((r) => r.status === 302 && r.location.includes('/checkout/confirmation/')).length;
  const refused = results.filter((r) => r.status === 302 && !r.location.includes('/checkout/confirmation/')).length;
  console.log(`${BUYERS} parallel checkouts in ${ms} ms → placed ${placed}, refused ${refused}, other ${results.length - placed - refused}`);

  const stock = Number(php(`echo App\\Models\\ProductVariant::find(${variantId})->stock;`));
  const orders = Number(php('echo App\\Models\\Order::count();')) - ordersBefore;
  const sales = Number(php(`echo App\\Models\\StockMovement::where('product_variant_id', ${variantId})->where('reason', 'sale')->where('id', '>', ${movementsBefore})->count();`));
  ok(placed === STOCK, `exactly ${STOCK} checkouts succeeded (${placed})`);
  ok(refused === BUYERS - STOCK, `the other ${BUYERS - STOCK} were refused (${refused})`);
  ok(orders === STOCK, `exactly ${STOCK} orders written (${orders})`);
  ok(stock === 0, `stock is 0, never negative (${stock})`);
  ok(sales === STOCK, `one ledger sale entry per order (${sales})`);
  let consistent = true;
  try { execFileSync('php', ['artisan', 'benhur:check-consistency'], { stdio: 'pipe' }); } catch { consistent = false; }
  ok(consistent, 'benhur:check-consistency reports no inconsistencies');
  for (const b of buyers) await b.ctx.dispose();
})().catch((e) => { console.error(e); process.exit(1); });

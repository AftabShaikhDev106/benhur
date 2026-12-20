<?php

use App\Http\Controllers\Account\AddressController;
use App\Http\Controllers\Account\OrderController as AccountOrderController;
use App\Http\Controllers\Account\OverviewController;
use App\Http\Controllers\Account\PasswordController;
use App\Http\Controllers\Account\ProfileController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\CollectionController as AdminCollectionController;
use App\Http\Controllers\Admin\CustomerController as AdminCustomerController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\HomepageController;
use App\Http\Controllers\Admin\ImageUploadController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\NewsletterController as AdminNewsletterController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\PolicyPageController as AdminPolicyPageController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\Checkout\CheckoutController;
use App\Http\Controllers\CspReportController;
use App\Http\Controllers\Newsletter\NewsletterController;
use App\Http\Controllers\Storefront\CartController;
use App\Http\Controllers\Storefront\CatalogueController;
use App\Http\Controllers\Storefront\PolicyPageController;
use App\Http\Controllers\Storefront\SitemapController;
use App\Http\Controllers\Storefront\WishlistController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Storefront
|--------------------------------------------------------------------------
| URLs are identical to the original React Router table so existing links,
| bookmarks and SEO paths keep working. Every route is named.
*/

Route::inertia('/', 'storefront/HomePage')->name('home');
Route::inertia('/fragrances', 'storefront/CataloguePage')->name('fragrances.index');
Route::get('/fragrances/{slug}', [CatalogueController::class, 'fragrance'])->name('fragrances.show');
Route::inertia('/collections', 'storefront/CollectionsPage')->name('collections.index');
Route::get('/collections/{slug}', [CatalogueController::class, 'collection'])->name('collections.show');
// Owner-written policy pages (audit C2): 404 until published.
Route::get('/policies/{slug}', [PolicyPageController::class, 'show'])->where('slug', '[a-z0-9-]+')->name('policies.show');
Route::inertia('/search', 'storefront/SearchPage')->name('search');
Route::inertia('/cart', 'storefront/CartPage')->name('cart');
Route::inertia('/wishlist', 'storefront/WishlistPage')->name('wishlist');
Route::get('/sitemap.xml', [SitemapController::class, 'sitemap'])->name('sitemap');
// Browser CSP violation reports (TD-057); CSRF-exempt, throttled, logged in summary only.
Route::post('/csp-report', CspReportController::class)->middleware('throttle:30,1,csp-report')->name('csp.report');
Route::get('/robots.txt', [SitemapController::class, 'robots'])->name('robots');

/*
|--------------------------------------------------------------------------
| Bag & wishlist (guest session or account; see App\Services\Cart)
|--------------------------------------------------------------------------
| Rows are stored in the database for guests too (keyed by a token held in
| the session), so concurrent requests cannot lose a line.
*/

Route::middleware('throttle:120,1,bag')->group(function () {
    Route::post('/cart/items', [CartController::class, 'store'])->name('cart.items.store');
    Route::patch('/cart/items/{variant}', [CartController::class, 'update'])->whereNumber('variant')->name('cart.items.update');
    Route::delete('/cart/items/{variant}', [CartController::class, 'destroy'])->whereNumber('variant')->name('cart.items.destroy');
    Route::delete('/cart', [CartController::class, 'clear'])->name('cart.clear');
    Route::post('/cart/import', [CartController::class, 'import'])->name('cart.import');

    Route::post('/wishlist/{product}', [WishlistController::class, 'store'])->whereNumber('product')->name('wishlist.store');
    Route::delete('/wishlist/{product}', [WishlistController::class, 'destroy'])->whereNumber('product')->name('wishlist.destroy');
    Route::delete('/wishlist', [WishlistController::class, 'clear'])->name('wishlist.clear');
    Route::post('/wishlist/import', [WishlistController::class, 'import'])->name('wishlist.import');
});

/*
|--------------------------------------------------------------------------
| Private Salon newsletter — double opt-in; no campaigns are sent (TD-037, TD-049)
|--------------------------------------------------------------------------
*/

Route::post('/newsletter', [NewsletterController::class, 'store'])->middleware('throttle:6,1,newsletter')->name('newsletter.subscribe');
// Signature (incl. expiry) is checked in the controller so an expired link
// gets a helpful page instead of a bare 403.
Route::get('/newsletter/confirm/{subscriber}/{token}', [NewsletterController::class, 'showConfirm'])
    ->missing(fn () => abort(403))->whereNumber('subscriber')->where('token', '[A-Za-z0-9]{64}')->name('newsletter.confirm');
Route::post('/newsletter/confirm/{subscriber}/{token}', [NewsletterController::class, 'confirm'])
    ->missing(fn () => abort(403))->middleware('throttle:20,1,newsletter-confirm')->whereNumber('subscriber')->where('token', '[A-Za-z0-9]{64}')->name('newsletter.confirm.store');
Route::get('/newsletter/unsubscribe/{subscriber}', [NewsletterController::class, 'confirmUnsubscribe'])
    ->middleware('signed')->whereNumber('subscriber')->name('newsletter.unsubscribe');
Route::post('/newsletter/unsubscribe/{subscriber}', [NewsletterController::class, 'unsubscribe'])
    ->middleware(['signed', 'throttle:20,1,unsubscribe'])->whereNumber('subscriber')->name('newsletter.unsubscribe.store');

/*
|--------------------------------------------------------------------------
| Checkout (signed-in clients; payment provider pending — orders are
| created Pending / unpaid with stock held)
|--------------------------------------------------------------------------
*/

Route::middleware('auth')->group(function () {
    Route::get('/checkout', [CheckoutController::class, 'create'])->name('checkout');
    Route::post('/checkout', [CheckoutController::class, 'store'])->middleware('throttle:10,1,checkout')->name('checkout.store');
    Route::get('/checkout/confirmation/{orderNumber}', [CheckoutController::class, 'confirmation'])->name('checkout.confirmation');
});

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    // Per-IP buckets on top of LoginRequest's per-account limiter (5 failures
    // per identifier+IP): stops one IP from trying many accounts (credential
    // stuffing) while leaving room for shared office/carrier IPs.
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])->middleware('throttle:20,1,login-ip')->name('login.store');
    Route::get('/register', [RegisteredUserController::class, 'create'])->name('register');
    Route::post('/register', [RegisteredUserController::class, 'store'])->middleware('throttle:10,10,register-ip')->name('register.store');
    Route::get('/forgot-password', [PasswordResetController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'store'])->middleware('throttle:5,1,password-email')->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])->middleware('throttle:5,1,password-reset')->name('password.store');
});
Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->middleware('auth')->name('logout');
Route::redirect('/account/login', '/login')->name('account.login');
Route::redirect('/account/register', '/register')->name('account.register');

/*
|--------------------------------------------------------------------------
| Customer account
|--------------------------------------------------------------------------
*/

Route::middleware('auth')->prefix('account')->name('account.')->group(function () {
    Route::get('/', OverviewController::class)->name('overview');
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile');
    // Throttled: the email-change path checks the current password.
    Route::put('/profile', [ProfileController::class, 'update'])->middleware('throttle:10,1,profile')->name('profile.update');
    Route::put('/password', [PasswordController::class, 'update'])->middleware('throttle:6,1,account-password')->name('password.update');
    Route::get('/orders', [AccountOrderController::class, 'index'])->name('orders.index');
    Route::get('/orders/{orderId}', [AccountOrderController::class, 'show'])->name('orders.show');
    Route::get('/addresses', [AddressController::class, 'index'])->name('addresses');
    Route::post('/addresses', [AddressController::class, 'store'])->name('addresses.store');
    Route::put('/addresses/{address}', [AddressController::class, 'update'])->whereNumber('address')->name('addresses.update');
    Route::delete('/addresses/{address}', [AddressController::class, 'destroy'])->whereNumber('address')->name('addresses.destroy');
    Route::patch('/addresses/{address}/default', [AddressController::class, 'makeDefault'])->whereNumber('address')->name('addresses.default');
});

/*
|--------------------------------------------------------------------------
| Admin atelier
|--------------------------------------------------------------------------
*/

Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', DashboardController::class)->name('dashboard');
    Route::redirect('/dashboard', '/admin');

    Route::inertia('/products', 'admin/AdminProductsPage')->name('products.index');
    Route::inertia('/products/new', 'admin/AdminProductEditorPage')->name('products.create');
    Route::inertia('/products/{productId}', 'admin/AdminProductPreviewPage')->name('products.show');
    Route::inertia('/products/{productId}/edit', 'admin/AdminProductEditorPage')->name('products.edit');

    Route::post('/products', [AdminProductController::class, 'store'])->name('products.store');
    Route::put('/products/{product}', [AdminProductController::class, 'update'])->name('products.update');
    Route::patch('/products/{product}/status', [AdminProductController::class, 'updateStatus'])->name('products.status');
    Route::patch('/products/{product}/flags', [AdminProductController::class, 'updateFlag'])->name('products.flags');
    Route::post('/products/{product}/duplicate', [AdminProductController::class, 'duplicate'])->name('products.duplicate');
    Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])->name('products.destroy');

    Route::inertia('/collections', 'admin/AdminCollectionsPage')->name('collections.index');
    Route::inertia('/collections/new', 'admin/AdminCollectionEditorPage')->name('collections.create');
    Route::inertia('/collections/{collectionId}', 'admin/AdminCollectionPreviewPage')->name('collections.show');
    Route::inertia('/collections/{collectionId}/edit', 'admin/AdminCollectionEditorPage')->name('collections.edit');

    Route::post('/collections', [AdminCollectionController::class, 'store'])->name('collections.store');
    Route::put('/collections/{collection}', [AdminCollectionController::class, 'update'])->name('collections.update');
    Route::patch('/collections/{collection}/status', [AdminCollectionController::class, 'updateStatus'])->name('collections.status');
    Route::delete('/collections/{collection}', [AdminCollectionController::class, 'destroy'])->name('collections.destroy');

    Route::post('/uploads/images', ImageUploadController::class)->middleware('throttle:60,1,uploads')->name('uploads.images');

    Route::get('/orders', [AdminOrderController::class, 'index'])->name('orders.index');
    Route::get('/orders/{order:order_number}', [AdminOrderController::class, 'show'])->name('orders.show');
    Route::patch('/orders/{order:order_number}/status', [AdminOrderController::class, 'updateStatus'])->name('orders.status');

    Route::get('/customers', [AdminCustomerController::class, 'index'])->name('customers');
    Route::get('/customers/{customer}', [AdminCustomerController::class, 'show'])->whereNumber('customer')->name('customers.show');

    Route::get('/newsletter', [AdminNewsletterController::class, 'index'])->name('newsletter');
    Route::get('/newsletter/export', [AdminNewsletterController::class, 'export'])->name('newsletter.export');

    Route::get('/inventory', [InventoryController::class, 'index'])->name('inventory');
    Route::get('/policies', [AdminPolicyPageController::class, 'index'])->name('policies');
    Route::get('/policies/{page:slug}', [AdminPolicyPageController::class, 'edit'])->name('policies.edit');
    Route::put('/policies/{page:slug}', [AdminPolicyPageController::class, 'update'])->middleware('throttle:30,1,policies')->name('policies.update');
    Route::get('/settings', [SettingsController::class, 'edit'])->name('settings');
    Route::put('/settings', [SettingsController::class, 'update'])->name('settings.update');

    Route::get('/audit', [AuditLogController::class, 'index'])->name('audit');

    Route::get('/homepage', [HomepageController::class, 'edit'])->name('homepage');
    Route::put('/homepage', [HomepageController::class, 'update'])->name('homepage.update');
});

Route::fallback(fn () => redirect()->route('home'));

<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

/*
|--------------------------------------------------------------------------
| Storefront
|--------------------------------------------------------------------------
| URLs are identical to the original React Router table so existing links,
| bookmarks and SEO paths keep working. Every route is named.
*/

Route::inertia('/', 'storefront/HomePage')->name('home');
Route::inertia('/fragrances', 'storefront/CataloguePage')->name('fragrances.index');
Route::inertia('/fragrances/{slug}', 'storefront/ProductDetailPage')->name('fragrances.show');
Route::inertia('/collections', 'storefront/CollectionsPage')->name('collections.index');
Route::inertia('/collections/{slug}', 'storefront/CollectionDetailPage')->name('collections.show');
Route::inertia('/search', 'storefront/SearchPage')->name('search');
Route::inertia('/cart', 'storefront/CartPage')->name('cart');
Route::inertia('/wishlist', 'storefront/WishlistPage')->name('wishlist');

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

Route::inertia('/login', 'auth/LoginPage')->name('login');
Route::inertia('/register', 'auth/RegisterPage')->name('register');
Route::redirect('/account/login', '/login')->name('account.login');
Route::redirect('/account/register', '/register')->name('account.register');

/*
|--------------------------------------------------------------------------
| Customer account
|--------------------------------------------------------------------------
*/

Route::prefix('account')->name('account.')->group(function () {
    Route::inertia('/', 'customer/AccountOverviewPage')->name('overview');
    Route::inertia('/profile', 'customer/AccountProfilePage')->name('profile');
    Route::inertia('/orders', 'customer/AccountOrdersPage')->name('orders.index');
    Route::inertia('/orders/{orderId}', 'customer/AccountOrderDetailPage')->name('orders.show');
    Route::inertia('/addresses', 'customer/AccountAddressesPage')->name('addresses');
});

/*
|--------------------------------------------------------------------------
| Admin atelier
|--------------------------------------------------------------------------
*/

Route::prefix('admin')->name('admin.')->group(function () {
    Route::inertia('/', 'admin/AdminDashboardPage')->name('dashboard');
    Route::redirect('/dashboard', '/admin');

    Route::inertia('/products', 'admin/AdminProductsPage')->name('products.index');
    Route::inertia('/products/new', 'admin/AdminProductEditorPage')->name('products.create');
    Route::inertia('/products/{productId}', 'admin/AdminProductPreviewPage')->name('products.show');
    Route::inertia('/products/{productId}/edit', 'admin/AdminProductEditorPage')->name('products.edit');

    Route::inertia('/collections', 'admin/AdminCollectionsPage')->name('collections.index');
    Route::inertia('/collections/new', 'admin/AdminCollectionEditorPage')->name('collections.create');
    Route::inertia('/collections/{collectionId}', 'admin/AdminCollectionPreviewPage')->name('collections.show');
    Route::inertia('/collections/{collectionId}/edit', 'admin/AdminCollectionEditorPage')->name('collections.edit');

    $upcoming = [
        'orders' => ['Order Management', 'Inspect client orders and update fulfillment statuses.'],
        'customers' => ['Private Clients', 'View registered clients, tiers, and lifetime value.'],
        'inventory' => ['Inventory Ledger', 'Monitor flacon & variant stock levels and restock thresholds.'],
        'homepage' => ['Homepage Editorial Studio', 'Edit hero copy/imagery, announcement bar, curated rows, and section order.'],
        'settings' => ['Boutique Settings', 'Configure shipping thresholds, currency display, and sample allowances.'],
    ];

    foreach ($upcoming as $path => [$title, $subtitle]) {
        Route::get("/{$path}", fn () => Inertia::render('admin/AdminMilestoneView', [
            'title' => $title,
            'subtitle' => $subtitle,
            'milestone' => 'Scheduled: Milestone 5',
        ]))->name($path);
    }
});

Route::fallback(fn () => redirect()->route('home'));

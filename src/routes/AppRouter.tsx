import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AccountLayout } from '@/components/customer/AccountLayout';
import { AdminLayout } from '@/layouts/AdminLayout/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout/StorefrontLayout';
import { AdminCollectionEditorPage } from '@/pages/admin/AdminCollectionEditorPage';
import { AdminCollectionPreviewPage } from '@/pages/admin/AdminCollectionPreviewPage';
import { AdminCollectionsPage } from '@/pages/admin/AdminCollectionsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminMilestoneView } from '@/pages/admin/AdminMilestoneView';
import { AdminProductEditorPage } from '@/pages/admin/AdminProductEditorPage';
import { AdminProductPreviewPage } from '@/pages/admin/AdminProductPreviewPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { AccountAddressesPage } from '@/pages/customer/AccountAddressesPage';
import { AccountOrderDetailPage } from '@/pages/customer/AccountOrderDetailPage';
import { AccountOrdersPage } from '@/pages/customer/AccountOrdersPage';
import { AccountOverviewPage } from '@/pages/customer/AccountOverviewPage';
import { AccountProfilePage } from '@/pages/customer/AccountProfilePage';
import { CataloguePage } from '@/pages/storefront/CataloguePage';
import { CartPage } from '@/pages/storefront/CartPage';
import { CollectionDetailPage } from '@/pages/storefront/CollectionDetailPage';
import { CollectionsPage } from '@/pages/storefront/CollectionsPage';
import { HomePage } from '@/pages/storefront/HomePage';
import { ProductDetailPage } from '@/pages/storefront/ProductDetailPage';
import { SearchPage } from '@/pages/storefront/SearchPage';
import { WishlistPage } from '@/pages/storefront/WishlistPage';
import { RequireAdminAuth, RequireCustomerAuth } from './RouteGuards';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Customer Storefront Routes */}
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/fragrances" element={<CataloguePage />} />
          <Route path="/fragrances/:slug" element={<ProductDetailPage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/collections/:slug" element={<CollectionDetailPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />

          {/* Authentication Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account/login" element={<LoginPage />} />
          <Route path="/account/register" element={<RegisterPage />} />

          {/* Customer Account Routes */}
          <Route
            path="/account"
            element={
              <RequireCustomerAuth>
                <AccountLayout />
              </RequireCustomerAuth>
            }
          >
            <Route index element={<AccountOverviewPage />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="orders" element={<AccountOrdersPage />} />
            <Route path="orders/:orderId" element={<AccountOrderDetailPage />} />
            <Route path="addresses" element={<AccountAddressesPage />} />
          </Route>
        </Route>

        {/* Admin Atelier Routes */}
        <Route
          path="/admin"
          element={
            <RequireAdminAuth>
              <AdminLayout />
            </RequireAdminAuth>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="dashboard" element={<Navigate to="/admin" replace />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="products/new" element={<AdminProductEditorPage />} />
          <Route path="products/:productId" element={<AdminProductPreviewPage />} />
          <Route path="products/:productId/edit" element={<AdminProductEditorPage />} />
          <Route path="collections" element={<AdminCollectionsPage />} />
          <Route path="collections/new" element={<AdminCollectionEditorPage />} />
          <Route path="collections/:collectionId" element={<AdminCollectionPreviewPage />} />
          <Route path="collections/:collectionId/edit" element={<AdminCollectionEditorPage />} />
          <Route
            path="orders"
            element={
              <AdminMilestoneView
                title="Order Management"
                subtitle="Inspect client orders and update fulfillment statuses."
                milestone="Scheduled: Milestone 5"
              />
            }
          />
          <Route
            path="customers"
            element={
              <AdminMilestoneView
                title="Private Clients"
                subtitle="View registered clients, tiers, and lifetime value."
                milestone="Scheduled: Milestone 5"
              />
            }
          />
          <Route
            path="inventory"
            element={
              <AdminMilestoneView
                title="Inventory Ledger"
                subtitle="Monitor flacon & variant stock levels and restock thresholds."
                milestone="Scheduled: Milestone 5"
              />
            }
          />
          <Route
            path="homepage"
            element={
              <AdminMilestoneView
                title="Homepage Editorial Studio"
                subtitle="Edit hero copy/imagery, announcement bar, curated rows, and section order."
                milestone="Scheduled: Milestone 5"
              />
            }
          />
          <Route
            path="settings"
            element={
              <AdminMilestoneView
                title="Boutique Settings"
                subtitle="Configure shipping thresholds, currency display, and sample allowances."
                milestone="Scheduled: Milestone 5"
              />
            }
          />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

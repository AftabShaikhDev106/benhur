import {
  Copy,
  Edit3,
  Eye,
  FilterX,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Select } from '@/components/common/Select';
import { settingsService } from '@/services/settingsService';
import { useProductStore } from '@/stores/productStore';
import type { Product } from '@/types';
import {
  createDuplicateProductPayload,
  filterAndSortAdminProducts,
  INITIAL_ADMIN_PRODUCT_FILTERS,
  type AdminAvailabilityFilter,
  type AdminProductFilters,
  type AdminProductSortOption,
} from '@/utils/adminProducts';
import {
  FRAGRANCE_CONCENTRATIONS,
  FRAGRANCE_FAMILIES,
  getLowestProductPrice,
  getTotalProductStock,
  isProductInStock,
  isProductLowStock,
} from '@/utils/catalogue';
import { formatDate, formatPrice } from '@/utils/format';

const PAGE_SIZE = 5;

export function AdminProductsPage() {
  const { products, createProduct, setProductStatus, deleteProduct } = useProductStore();
  const settings = useMemo(() => settingsService.get(), []);

  const [filters, setFilters] = useState<AdminProductFilters>(INITIAL_ADMIN_PRODUCT_FILTERS);
  const [sortBy, setSortBy] = useState<AdminProductSortOption>('updated-desc');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<Product | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const filteredProducts = useMemo(
    () =>
      filterAndSortAdminProducts(
        products,
        filters,
        sortBy,
        settings.lowStockThreshold,
      ),
    [products, filters, sortBy, settings.lowStockThreshold],
  );

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );

  const hasMore = visibleProducts.length < filteredProducts.length;

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== 'all' ||
    filters.family !== 'all' ||
    filters.concentration !== 'all' ||
    filters.availability !== 'all';

  const summaryCounts = useMemo(() => {
    const published = products.filter((p) => p.status === 'published').length;
    const draft = products.filter((p) => p.status === 'draft').length;
    const lowOrOut = products.filter(
      (p) => !isProductInStock(p) || isProductLowStock(p, settings.lowStockThreshold),
    ).length;
    return {
      total: products.length,
      published,
      draft,
      lowOrOut,
    };
  }, [products, settings.lowStockThreshold]);

  const updateFilters = (patch: Partial<AdminProductFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_ADMIN_PRODUCT_FILTERS);
    setSortBy('updated-desc');
    setVisibleCount(PAGE_SIZE);
  };

  const handleToggleStatus = (product: Product) => {
    const nextStatus = product.status === 'published' ? 'draft' : 'published';
    setProductStatus(product.id, nextStatus);
    setStatusFeedback(
      `"${product.name}" moved to ${nextStatus === 'published' ? 'Published' : 'Draft'}.`,
    );
  };

  const handleDuplicate = (product: Product) => {
    const payload = createDuplicateProductPayload(product, products);
    const created = createProduct(payload);
    setStatusFeedback(
      `Duplicated "${product.name}" as "${created.name}" (Draft).`,
    );
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteProduct) return;
    const deletedName = confirmDeleteProduct.name;
    deleteProduct(confirmDeleteProduct.id);
    setConfirmDeleteProduct(null);
    setStatusFeedback(`Removed "${deletedName}" from the catalogue.`);
  };

  const renderStockBadge = (product: Product) => {
    const total = getTotalProductStock(product);
    if (!isProductInStock(product) || total <= 0) {
      return <Badge variant="burgundy">Out ({total})</Badge>;
    }
    if (isProductLowStock(product, settings.lowStockThreshold)) {
      return <Badge variant="gold">Low ({total})</Badge>;
    }
    return <Badge variant="emerald">{total} units</Badge>;
  };

  const renderMerchandisingBadges = (product: Product) => {
    const flags: string[] = [];
    if (product.featured) flags.push('Featured');
    if (product.bestseller) flags.push('Bestseller');
    if (product.newArrival) flags.push('New Arrival');

    if (flags.length === 0) {
      return <span className="font-sans text-xs text-ink-400">Standard</span>;
    }

    return (
      <div className="flex flex-wrap gap-1">
        {flags.map((flag) => (
          <Badge key={flag} variant="neutral">
            {flag}
          </Badge>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-sand-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Maison Catalogue
          </p>
          <h1 className="mt-1 font-display text-3xl font-light tracking-tight text-ink-950 sm:text-4xl">
            Fragrance Catalogue
          </h1>
          <p className="mt-1.5 font-sans text-xs text-ink-600">
            Manage formulations, bottle variants, INR pricing, and public storefront visibility.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/admin/products/new">
            <Button variant="primary" size="md">
              <Plus className="h-3.5 w-3.5" />
              Compose Fragrance
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Total Creations
          </p>
          <p className="mt-1 font-display text-2xl text-ink-950">{summaryCounts.total}</p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Published
          </p>
          <p className="mt-1 font-display text-2xl text-maison-emerald">
            {summaryCounts.published}
          </p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Drafts
          </p>
          <p className="mt-1 font-display text-2xl text-ink-700">{summaryCounts.draft}</p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Low / Out of Stock
          </p>
          <p className="mt-1 font-display text-2xl text-gold-600">{summaryCounts.lowOrOut}</p>
        </div>
      </div>

      {/* Status Toast / Feedback */}
      {statusFeedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-gold-400/50 bg-ivory-200/60 px-4 py-3"
        >
          <div className="flex items-center gap-2 font-sans text-xs text-ink-900">
            <Sparkles className="h-3.5 w-3.5 text-gold-600" />
            <span>{statusFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="font-sans text-[10px] uppercase tracking-editorial text-ink-600 underline hover:text-ink-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filters & Sort */}
      <div className="space-y-4 border border-sand-200 bg-alabaster p-5">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="md:col-span-2">
            <label
              htmlFor="admin-product-search"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Search Catalogue
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                id="admin-product-search"
                type="search"
                value={filters.search}
                onChange={(e) => updateFilters({ search: e.target.value })}
                placeholder="Name, SKU, or collection..."
                className="w-full border border-sand-200 bg-ivory-50 py-2.5 pl-9 pr-3.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
              />
            </div>
          </div>

          <Select
            id="admin-filter-status"
            label="Status"
            value={filters.status}
            onChange={(e) =>
              updateFilters({ status: e.target.value as AdminProductFilters['status'] })
            }
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </Select>

          <Select
            id="admin-filter-family"
            label="Family"
            value={filters.family}
            onChange={(e) =>
              updateFilters({ family: e.target.value as AdminProductFilters['family'] })
            }
          >
            <option value="all">All Families</option>
            {FRAGRANCE_FAMILIES.map((family) => (
              <option key={family} value={family}>
                {family}
              </option>
            ))}
          </Select>

          <Select
            id="admin-filter-concentration"
            label="Concentration"
            value={filters.concentration}
            onChange={(e) =>
              updateFilters({
                concentration: e.target.value as AdminProductFilters['concentration'],
              })
            }
          >
            <option value="all">All Concentrations</option>
            {FRAGRANCE_CONCENTRATIONS.map((conc) => (
              <option key={conc} value={conc}>
                {conc}
              </option>
            ))}
          </Select>

          <Select
            id="admin-filter-availability"
            label="Availability"
            value={filters.availability}
            onChange={(e) =>
              updateFilters({
                availability: e.target.value as AdminAvailabilityFilter,
              })
            }
          >
            <option value="all">All Stock Levels</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock</option>
            <option value="out-of-stock">Out of Stock</option>
          </Select>
        </div>

        <div className="flex flex-col gap-3 border-t border-sand-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-sans text-xs text-ink-600">
              Showing{' '}
              <span className="font-medium text-ink-950">{visibleProducts.length}</span> of{' '}
              <span className="font-medium text-ink-950">{filteredProducts.length}</span>{' '}
              {filteredProducts.length === 1 ? 'fragrance' : 'fragrances'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 border border-sand-200 bg-ivory-50 px-2.5 py-1 font-sans text-[10px] uppercase tracking-editorial text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
              >
                <FilterX className="h-3 w-3" />
                Clear Filters
              </button>
            )}
          </div>

          <div className="w-full sm:w-56">
            <Select
              id="admin-sort-products"
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AdminProductSortOption)}
            >
              <option value="updated-desc">Recently Updated</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="name-desc">Name: Z to A</option>
              <option value="price-asc">Starting Price: Low to High</option>
              <option value="price-desc">Starting Price: High to Low</option>
              <option value="stock-asc">Total Stock: Low to High</option>
              <option value="stock-desc">Total Stock: High to Low</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {products.length === 0 ? (
        <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
          <p className="font-display text-2xl font-light text-ink-950">
            No fragrances in the catalogue yet
          </p>
          <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
            Begin by composing your first fragrance creation with bottle variants, INR pricing, and olfactory notes.
          </p>
          <div className="mt-6">
            <Link to="/admin/products/new">
              <Button variant="primary" size="md">
                <Plus className="h-3.5 w-3.5" />
                Compose First Fragrance
              </Button>
            </Link>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="border border-sand-200 bg-alabaster px-6 py-14 text-center">
          <p className="font-display text-2xl font-light text-ink-950">
            No fragrances match these criteria
          </p>
          <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
            Adjust your search query or clear the active catalogue filters to view all creations.
          </p>
          <div className="mt-6">
            <Button variant="outline" size="sm" onClick={handleClearFilters}>
              <FilterX className="h-3.5 w-3.5" />
              Reset Filters
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto border border-sand-200 bg-alabaster lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-sand-200 bg-ivory-200/50 font-sans text-[10px] uppercase tracking-editorial text-ink-600">
                  <th className="px-3 py-3.5 font-medium">Creation</th>
                  <th className="px-3 py-3.5 font-medium">Family &amp; Extrait</th>
                  <th className="px-3 py-3.5 font-medium">From Price &amp; Sizes</th>
                  <th className="px-3 py-3.5 font-medium">Stock</th>
                  <th className="px-3 py-3.5 font-medium">Status &amp; Curation</th>
                  <th className="px-3 py-3.5 font-medium">Updated</th>
                  <th className="px-3 py-3.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 font-sans text-xs text-ink-800">
                {visibleProducts.map((product) => {
                  const startingPrice = getLowestProductPrice(product);
                  const variantCount = product.variants.length;

                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-ivory-200/35"
                    >
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-14 w-11 shrink-0 overflow-hidden border border-sand-200 bg-ivory-100">
                            {product.mainImage ? (
                              <img
                                src={product.mainImage}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-sans text-[9px] uppercase text-ink-400">
                                No Img
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 max-w-[190px]">
                            <Link
                              to={`/admin/products/${product.id}`}
                              className="block truncate font-display text-base font-medium text-ink-950 hover:text-gold-600"
                            >
                              {product.name}
                            </Link>
                            <p className="truncate text-[11px] text-ink-500">
                              {product.collectionName} · {product.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="text-ink-900">{product.fragranceFamily}</p>
                        <p className="text-[11px] text-ink-500">{product.concentration}</p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-ink-950">
                          {formatPrice(startingPrice, product.currency)}
                        </p>
                        <p className="text-[11px] text-ink-500">
                          {variantCount} {variantCount === 1 ? 'variant' : 'variants'}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{renderStockBadge(product)}</td>
                      <td className="px-3 py-3.5">
                        <div className="space-y-1.5">
                          <Badge variant={product.status === 'published' ? 'emerald' : 'neutral'}>
                            {product.status === 'published' ? 'Published' : 'Draft'}
                          </Badge>
                          <div>{renderMerchandisingBadges(product)}</div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-[11px] text-ink-500">
                        {formatDate(product.updatedAt)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/products/${product.id}`}
                            title={`Preview ${product.name}`}
                            aria-label={`Preview ${product.name}`}
                            className="border border-sand-200 p-1.5 text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            title={`Edit ${product.name}`}
                            aria-label={`Edit ${product.name}`}
                            className="border border-sand-200 p-1.5 text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(product)}
                            title={`Duplicate ${product.name}`}
                            aria-label={`Duplicate ${product.name}`}
                            className="border border-sand-200 p-1.5 text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(product)}
                            className="border border-sand-200 px-2 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800 transition-colors hover:border-ink-950 hover:bg-ink-950 hover:text-ivory-50"
                          >
                            {product.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProduct(product)}
                            title={`Delete ${product.name}`}
                            aria-label={`Delete ${product.name}`}
                            className="border border-sand-200 p-1.5 text-maison-burgundy transition-colors hover:border-maison-burgundy hover:bg-maison-burgundy hover:text-ivory-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile & Tablet Card View */}
          <div className="space-y-4 lg:hidden">
            {visibleProducts.map((product) => {
              const startingPrice = getLowestProductPrice(product);
              const variantCount = product.variants.length;

              return (
                <article
                  key={product.id}
                  className="border border-sand-200 bg-alabaster p-4"
                >
                  <div className="flex gap-3.5">
                    <div className="h-20 w-16 shrink-0 overflow-hidden border border-sand-200 bg-ivory-100">
                      {product.mainImage ? (
                        <img
                          src={product.mainImage}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-sans text-[9px] uppercase text-ink-400">
                          No Img
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/products/${product.id}`}
                            className="block truncate font-display text-lg font-medium text-ink-950"
                          >
                            {product.name}
                          </Link>
                          <p className="truncate font-sans text-[11px] text-ink-500">
                            {product.collectionName} · {product.sku}
                          </p>
                        </div>
                        <Badge variant={product.status === 'published' ? 'emerald' : 'neutral'}>
                          {product.status === 'published' ? 'Published' : 'Draft'}
                        </Badge>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-sand-200 pt-3 font-sans text-xs">
                        <div>
                          <span className="block text-[10px] uppercase tracking-editorial text-ink-500">
                            Starting Price
                          </span>
                          <span className="font-medium text-ink-950">
                            {formatPrice(startingPrice, product.currency)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase tracking-editorial text-ink-500">
                            Stock &amp; Sizes
                          </span>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {renderStockBadge(product)}
                            <span className="text-[11px] text-ink-500">
                              ({variantCount} {variantCount === 1 ? 'size' : 'sizes'})
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sand-200 pt-3">
                    <span className="font-sans text-[11px] text-ink-500">
                      Updated {formatDate(product.updatedAt)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/admin/products/${product.id}`}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        Preview
                      </Link>
                      <Link
                        to={`/admin/products/${product.id}/edit`}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(product)}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(product)}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        {product.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProduct(product)}
                        className="border border-maison-burgundy/40 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-maison-burgundy"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Load More Pagination */}
          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              >
                Load More Fragrances ({filteredProducts.length - visibleProducts.length} remaining)
              </Button>
            </div>
          )}
        </>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-fragrance-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 p-4"
        >
          <div className="w-full max-w-md border border-sand-200 bg-alabaster p-6">
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-maison-burgundy">
              Confirm Removal
            </p>
            <h2
              id="delete-fragrance-heading"
              className="mt-1 font-display text-2xl font-light text-ink-950"
            >
              Delete “{confirmDeleteProduct.name}”?
            </h2>
            <p className="mt-2 font-sans text-xs leading-relaxed text-ink-600">
              This removes the creation from the active local catalogue. Historical orders retain their recorded item snapshots, and wishlist entries will show an archive notice.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDeleteProduct(null)}
              >
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
                Delete Fragrance
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

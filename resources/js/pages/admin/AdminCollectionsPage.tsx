import {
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
import { useProductStore } from '@/stores/productStore';
import type { Collection } from '@/types';
import {
  countProductsInCollection,
  countPublishedProductsInCollection,
  filterAndSortAdminCollections,
  INITIAL_ADMIN_COLLECTION_FILTERS,
  type AdminCollectionFilters,
  type AdminCollectionSortOption,
} from '@/utils/adminCollections';
import { formatDate } from '@/utils/format';

const PAGE_SIZE = 3;

export function AdminCollectionsPage() {
  const { collections, products, setCollectionStatus, deleteCollection } = useProductStore();

  const [filters, setFilters] = useState<AdminCollectionFilters>(
    INITIAL_ADMIN_COLLECTION_FILTERS,
  );
  const [sortBy, setSortBy] = useState<AdminCollectionSortOption>('order-asc');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [confirmDeleteCollection, setConfirmDeleteCollection] = useState<Collection | null>(
    null,
  );
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const filteredCollections = useMemo(
    () => filterAndSortAdminCollections(collections, products, filters, sortBy),
    [collections, products, filters, sortBy],
  );

  const visibleCollections = useMemo(
    () => filteredCollections.slice(0, visibleCount),
    [filteredCollections, visibleCount],
  );

  const hasMore = visibleCollections.length < filteredCollections.length;
  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== 'all' ||
    filters.featured !== 'all';

  const summary = useMemo(() => {
    const published = collections.filter((c) => c.status === 'published').length;
    const draft = collections.filter((c) => c.status === 'draft').length;
    const featured = collections.filter((c) => c.featured).length;
    return {
      total: collections.length,
      published,
      draft,
      featured,
    };
  }, [collections]);

  const updateFilters = (patch: Partial<AdminCollectionFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_ADMIN_COLLECTION_FILTERS);
    setSortBy('order-asc');
    setVisibleCount(PAGE_SIZE);
  };

  const handleToggleStatus = (collection: Collection) => {
    const nextStatus = collection.status === 'published' ? 'draft' : 'published';
    setCollectionStatus(collection.id, nextStatus);
    setStatusFeedback(
      `"${collection.name}" is now ${nextStatus === 'published' ? 'Published on the storefront' : 'saved as Draft (hidden publicly)'}.`,
    );
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteCollection) return;
    const affectedCount = countProductsInCollection(products, confirmDeleteCollection.id);
    const deletedName = confirmDeleteCollection.name;
    deleteCollection(confirmDeleteCollection.id);
    setConfirmDeleteCollection(null);
    setStatusFeedback(
      affectedCount > 0
        ? `Deleted collection "${deletedName}". ${affectedCount} assigned ${affectedCount === 1 ? 'fragrance was' : 'fragrances were'} preserved cleanly under Atelier Archive.`
        : `Deleted collection "${deletedName}".`,
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-sand-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Maison Curations
          </p>
          <h1 className="mt-1 font-display text-3xl font-light tracking-tight text-ink-950 sm:text-4xl">
            Collections Directory
          </h1>
          <p className="mt-1.5 font-sans text-xs text-ink-600">
            Organize olfactory universes, editorial narratives, display order, and fragrance assignments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/admin/collections/new">
            <Button variant="primary" size="md">
              <Plus className="h-3.5 w-3.5" />
              New Collection
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Total Collections
          </p>
          <p className="mt-1 font-display text-2xl text-ink-950">{summary.total}</p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Published
          </p>
          <p className="mt-1 font-display text-2xl text-maison-emerald">{summary.published}</p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Drafts
          </p>
          <p className="mt-1 font-display text-2xl text-ink-700">{summary.draft}</p>
        </div>
        <div className="border border-sand-200 bg-alabaster p-4">
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
            Featured Spotlight
          </p>
          <p className="mt-1 font-display text-2xl text-gold-600">{summary.featured}</p>
        </div>
      </div>

      {/* Feedback Banner */}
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="md:col-span-2">
            <label
              htmlFor="admin-collection-search"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Search Collections
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                id="admin-collection-search"
                type="search"
                value={filters.search}
                onChange={(e) => updateFilters({ search: e.target.value })}
                placeholder="Collection name or slug..."
                className="w-full border border-sand-200 bg-ivory-50 py-2.5 pl-9 pr-3.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
              />
            </div>
          </div>

          <Select
            id="admin-collection-filter-status"
            label="Publication Status"
            value={filters.status}
            onChange={(e) =>
              updateFilters({ status: e.target.value as AdminCollectionFilters['status'] })
            }
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </Select>

          <Select
            id="admin-collection-filter-featured"
            label="Showcase Placement"
            value={filters.featured}
            onChange={(e) =>
              updateFilters({
                featured: e.target.value as AdminCollectionFilters['featured'],
              })
            }
          >
            <option value="all">All Placements</option>
            <option value="featured">Featured Only</option>
            <option value="standard">Standard Only</option>
          </Select>
        </div>

        <div className="flex flex-col gap-3 border-t border-sand-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-sans text-xs text-ink-600">
              Showing{' '}
              <span className="font-medium text-ink-950">{visibleCollections.length}</span> of{' '}
              <span className="font-medium text-ink-950">{filteredCollections.length}</span>{' '}
              {filteredCollections.length === 1 ? 'collection' : 'collections'}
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
              id="admin-collection-sort"
              aria-label="Sort collections"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AdminCollectionSortOption)}
            >
              <option value="order-asc">Display Order</option>
              <option value="updated-desc">Recently Updated</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="name-desc">Name: Z to A</option>
              <option value="products-desc">Products: Most Assigned</option>
              <option value="products-asc">Products: Least Assigned</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {collections.length === 0 ? (
        <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
          <p className="font-display text-2xl font-light text-ink-950">
            No collections defined yet
          </p>
          <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
            Create an editorial collection to organize your fragrances and showcase curated themes on the storefront.
          </p>
          <div className="mt-6">
            <Link to="/admin/collections/new">
              <Button variant="primary" size="md">
                <Plus className="h-3.5 w-3.5" />
                Create First Collection
              </Button>
            </Link>
          </div>
        </div>
      ) : filteredCollections.length === 0 ? (
        <div className="border border-sand-200 bg-alabaster px-6 py-14 text-center">
          <p className="font-display text-2xl font-light text-ink-950">
            No collections match these filters
          </p>
          <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
            Clear your active filters or adjust the search term to inspect all house collections.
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
                  <th className="px-3 py-3.5 font-medium">Collection</th>
                  <th className="px-3 py-3.5 font-medium">Description</th>
                  <th className="px-3 py-3.5 font-medium">Assigned Scents</th>
                  <th className="px-3 py-3.5 font-medium">Order</th>
                  <th className="px-3 py-3.5 font-medium">Status</th>
                  <th className="px-3 py-3.5 font-medium">Updated</th>
                  <th className="px-3 py-3.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 font-sans text-xs text-ink-800">
                {visibleCollections.map((collection) => {
                  const totalAssigned = countProductsInCollection(products, collection.id);
                  const publishedAssigned = countPublishedProductsInCollection(
                    products,
                    collection.id,
                  );

                  return (
                    <tr
                      key={collection.id}
                      className="transition-colors hover:bg-ivory-200/35"
                    >
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-14 w-20 shrink-0 overflow-hidden border border-sand-200 bg-ivory-100">
                            {collection.heroImage ? (
                              <img
                                src={collection.heroImage}
                                alt={collection.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-sans text-[9px] uppercase text-ink-400">
                                No Cover
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 max-w-[190px]">
                            <Link
                              to={`/admin/collections/${collection.id}`}
                              className="block truncate font-display text-base font-medium text-ink-950 hover:text-gold-600"
                            >
                              {collection.name}
                            </Link>
                            <p className="truncate text-[11px] text-ink-500">
                              /{collection.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 max-w-[230px]">
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-ink-600">
                          {collection.description || 'No description provided yet.'}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-ink-950">
                          {totalAssigned} {totalAssigned === 1 ? 'fragrance' : 'fragrances'}
                        </p>
                        <p className="text-[11px] text-ink-500">
                          {publishedAssigned} published
                        </p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="font-medium text-ink-900">#{collection.sortOrder}</span>
                        {collection.featured && (
                          <span className="ml-2 font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                            Featured
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <Badge variant={collection.status === 'published' ? 'emerald' : 'neutral'}>
                          {collection.status === 'published' ? 'Published' : 'Draft'}
                        </Badge>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-[11px] text-ink-500">
                        {collection.updatedAt ? formatDate(collection.updatedAt) : '—'}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/admin/collections/${collection.id}`}
                            title={`Preview ${collection.name}`}
                            aria-label={`Preview ${collection.name}`}
                            className="border border-sand-200 p-1.5 text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/admin/collections/${collection.id}/edit`}
                            title={`Edit ${collection.name}`}
                            aria-label={`Edit ${collection.name}`}
                            className="border border-sand-200 p-1.5 text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(collection)}
                            className="border border-sand-200 px-2 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800 transition-colors hover:border-ink-950 hover:bg-ink-950 hover:text-ivory-50"
                          >
                            {collection.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCollection(collection)}
                            title={`Delete ${collection.name}`}
                            aria-label={`Delete ${collection.name}`}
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
            {visibleCollections.map((collection) => {
              const totalAssigned = countProductsInCollection(products, collection.id);
              const publishedAssigned = countPublishedProductsInCollection(
                products,
                collection.id,
              );

              return (
                <article
                  key={collection.id}
                  className="border border-sand-200 bg-alabaster p-4"
                >
                  <div className="flex gap-3.5">
                    <div className="h-16 w-24 shrink-0 overflow-hidden border border-sand-200 bg-ivory-100">
                      {collection.heroImage ? (
                        <img
                          src={collection.heroImage}
                          alt={collection.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-sans text-[9px] uppercase text-ink-400">
                          No Cover
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/collections/${collection.id}`}
                            className="block truncate font-display text-lg font-medium text-ink-950"
                          >
                            {collection.name}
                          </Link>
                          <p className="truncate font-sans text-[11px] text-ink-500">
                            /{collection.slug} · Order #{collection.sortOrder}
                          </p>
                        </div>
                        <Badge variant={collection.status === 'published' ? 'emerald' : 'neutral'}>
                          {collection.status === 'published' ? 'Published' : 'Draft'}
                        </Badge>
                      </div>
                      <p className="mt-2 line-clamp-2 font-sans text-xs text-ink-600">
                        {collection.description || 'No description provided yet.'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sand-200 pt-3">
                    <span className="font-sans text-[11px] text-ink-600">
                      {totalAssigned} {totalAssigned === 1 ? 'fragrance' : 'fragrances'} ({publishedAssigned} live)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/admin/collections/${collection.id}`}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        Preview
                      </Link>
                      <Link
                        to={`/admin/collections/${collection.id}/edit`}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(collection)}
                        className="border border-sand-200 px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-800"
                      >
                        {collection.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCollection(collection)}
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

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              >
                Load More Collections ({filteredCollections.length - visibleCollections.length} remaining)
              </Button>
            </div>
          )}
        </>
      )}

      {/* Delete Safety Confirmation Dialog */}
      {confirmDeleteCollection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-collection-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/60 p-4"
        >
          <div className="w-full max-w-md border border-sand-200 bg-alabaster p-6">
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-maison-burgundy">
              Confirm Collection Deletion
            </p>
            <h2
              id="delete-collection-heading"
              className="mt-1 font-display text-2xl font-light text-ink-950"
            >
              Delete “{confirmDeleteCollection.name}”?
            </h2>
            <p className="mt-2 font-sans text-xs leading-relaxed text-ink-600">
              {(() => {
                const count = countProductsInCollection(products, confirmDeleteCollection.id);
                return count > 0
                  ? `${count} assigned ${count === 1 ? 'fragrance will NOT be deleted' : 'fragrances will NOT be deleted'}—only their reference to this collection will be cleared (Atelier Archive). Historical orders remain untouched.`
                  : 'This collection has no assigned fragrances. Removing it will delete only the collection record and leave historical orders untouched.';
              })()}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmDeleteCollection(null)}
              >
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
                Delete Collection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

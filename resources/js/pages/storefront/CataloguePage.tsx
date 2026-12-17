import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import { Select } from '@/components/common/Select';
import { CatalogueFilterDrawer } from '@/components/storefront/CatalogueFilterDrawer';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { useProductStore } from '@/stores/productStore';
import type { FragranceAudience, FragranceFamily, Product } from '@/types';
import {
  buildActiveFilterChips,
  filterAndSortCatalogue,
  FRAGRANCE_AUDIENCES,
  FRAGRANCE_CONCENTRATIONS,
  FRAGRANCE_FAMILIES,
  INITIAL_CATALOGUE_FILTERS,
  PRICE_RANGE_OPTIONS,
  type AvailabilityFilter,
  type CatalogueFilterState,
  type CatalogueSortOption,
  type PriceRangeKey,
} from '@/utils/catalogue';

const PAGE_BATCH_SIZE = 4;

function parseFiltersFromSearchParams(params: URLSearchParams): CatalogueFilterState {
  const familyParam = params.get('family') as FragranceFamily | null;
  const audienceParam = params.get('audience') as FragranceAudience | null;
  const newArrivalParam = params.get('newArrival') === 'true';
  const bestsellerParam = params.get('bestseller') === 'true';
  const queryParam = params.get('q') ?? '';

  return {
    ...INITIAL_CATALOGUE_FILTERS,
    search: queryParam,
    families:
      familyParam && FRAGRANCE_FAMILIES.includes(familyParam) ? [familyParam] : [],
    audience:
      audienceParam && FRAGRANCE_AUDIENCES.includes(audienceParam) ? audienceParam : 'all',
    onlyNewArrival: newArrivalParam,
    onlyBestseller: bestsellerParam,
  };
}

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const allProducts = useProductStore((s) => s.products);

  const [filters, setFilters] = useState<CatalogueFilterState>(() =>
    parseFiltersFromSearchParams(searchParams),
  );
  const [sortBy, setSortBy] = useState<CatalogueSortOption>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Sync incoming query param changes (e.g. header mega-menu links)
  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    setFilters(parseFiltersFromSearchParams(new URLSearchParams(searchParamsKey)));
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [searchParamsKey]);

  const publishedProducts = useMemo(
    () => allProducts.filter((product) => product.status === 'published'),
    [allProducts],
  );

  const filteredProducts = useMemo(
    () => filterAndSortCatalogue(publishedProducts, filters, sortBy),
    [publishedProducts, filters, sortBy],
  );

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount],
  );

  const activeChips = useMemo(() => buildActiveFilterChips(filters), [filters]);
  const hasMore = visibleCount < filteredProducts.length;

  const updateFilters = (next: CatalogueFilterState) => {
    setFilters(next);
    setVisibleCount(PAGE_BATCH_SIZE);
  };

  const handleClearAll = () => {
    setFilters(INITIAL_CATALOGUE_FILTERS);
    setSortBy('featured');
    setVisibleCount(PAGE_BATCH_SIZE);
    if (searchParamsKey) {
      setSearchParams({}, { replace: true });
    }
  };

  const toggleSingleFamilyTab = (family: FragranceFamily | 'all') => {
    if (family === 'all') {
      updateFilters({ ...filters, families: [] });
      return;
    }
    const isSoleActive = filters.families.length === 1 && filters.families[0] === family;
    updateFilters({
      ...filters,
      families: isSoleActive ? [] : [family],
    });
  };

  return (
    <>
      <div>
        {/* Editorial Header */}
        <section className="border-b border-sand-200 bg-ivory-100 py-16 lg:py-24">
          <div className="editorial-container">
            <EditorialHeading
              eyebrow="Haute Parfumerie · Le Répertoire"
              title="The Fragrance Catalogue"
              description="Composed in small macerated batches in Grasse. Explore our complete repertoire by olfactory family, concentration, and availability."
            />
          </div>
        </section>

        {/* Refined Toolbar & Filter Controls */}
        <section className="border-b border-sand-200 bg-ivory-50">
          <div className="editorial-container py-6">
            {/* Primary Row: Search + Inline Desktop Facets + Sort */}
            <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12">
              {/* Search Input */}
              <div className="lg:col-span-4">
                <label
                  htmlFor="catalogue-search"
                  className="mb-1.5 block font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-700"
                >
                  Search Creations & Notes
                </label>
                <div className="relative flex items-center border border-sand-200 bg-ivory-100 focus-within:border-ink-950">
                  <Search className="ml-3.5 h-4 w-4 shrink-0 stroke-[1.35] text-ink-500" />
                  <input
                    id="catalogue-search"
                    type="search"
                    value={filters.search}
                    onChange={(e) =>
                      updateFilters({ ...filters, search: e.target.value })
                    }
                    placeholder="Iris, oud, vanilla, collection…"
                    className="w-full bg-transparent px-3 py-2.5 font-sans text-xs text-ink-950 placeholder:text-ink-400 focus:outline-none sm:text-sm"
                  />
                  {filters.search && (
                    <button
                      type="button"
                      onClick={() => updateFilters({ ...filters, search: '' })}
                      aria-label="Clear search"
                      className="mr-2.5 p-1 text-ink-400 hover:text-ink-950"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Desktop Filter Selectors */}
              <div className="hidden gap-3 lg:col-span-6 lg:grid lg:grid-cols-3">
                <Select
                  label="Concentration"
                  aria-label="Filter by concentration"
                  value={filters.concentrations[0] ?? 'all'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilters({
                      ...filters,
                      concentrations:
                        val === 'all'
                          ? []
                          : [val as CatalogueFilterState['concentrations'][number]],
                    });
                  }}
                >
                  <option value="all">All Concentrations</option>
                  {FRAGRANCE_CONCENTRATIONS.map((conc) => (
                    <option key={conc} value={conc}>
                      {conc}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Price Range"
                  aria-label="Filter by price range"
                  value={filters.priceRange}
                  onChange={(e) =>
                    updateFilters({
                      ...filters,
                      priceRange: e.target.value as PriceRangeKey,
                    })
                  }
                >
                  {PRICE_RANGE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Availability"
                  aria-label="Filter by availability"
                  value={filters.availability}
                  onChange={(e) =>
                    updateFilters({
                      ...filters,
                      availability: e.target.value as AvailabilityFilter,
                    })
                  }
                >
                  <option value="all">All Creations</option>
                  <option value="in-stock">In Stock Only</option>
                  <option value="low-stock">Limited Last Flacons</option>
                </Select>
              </div>

              {/* Sort & Mobile Filter Trigger */}
              <div className="grid grid-cols-12 items-end gap-2.5 lg:col-span-2 lg:block">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="col-span-5 inline-flex h-[42px] items-center justify-center gap-1.5 border border-sand-200 bg-ivory-100 px-3 font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-950 transition-colors hover:border-ink-950 lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.4]" />
                  Refine{activeChips.length > 0 ? ` (${activeChips.length})` : ''}
                </button>

                <div className="col-span-7 lg:w-full">
                  <Select
                    label="Sort By"
                    aria-label="Sort fragrances"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as CatalogueSortOption)}
                  >
                    <option value="featured">Featured</option>
                    <option value="newest">Newest</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </Select>
                </div>
              </div>
            </div>

            {/* Olfactory Family Editorial Tabs + Refine All Button */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-4">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter by fragrance family"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filters.families.length === 0}
                  onClick={() => toggleSingleFamilyTab('all')}
                  className={`px-3.5 py-1.5 font-sans text-[11px] uppercase tracking-editorial transition-colors ${
                    filters.families.length === 0
                      ? 'bg-ink-950 text-ivory-50'
                      : 'text-ink-700 hover:bg-ivory-200 hover:text-ink-950'
                  }`}
                >
                  All Families
                </button>
                {FRAGRANCE_FAMILIES.map((family) => {
                  const isActive = filters.families.includes(family);
                  return (
                    <button
                      key={family}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => toggleSingleFamilyTab(family)}
                      className={`px-3.5 py-1.5 font-sans text-[11px] uppercase tracking-editorial transition-colors ${
                        isActive
                          ? 'bg-ink-950 text-ivory-50'
                          : 'text-ink-700 hover:bg-ivory-200 hover:text-ink-950'
                      }`}
                    >
                      {family}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="hidden items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-700 transition-colors hover:text-gold-600 lg:inline-flex"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.4]" />
                  All Filters
                </button>
                <span className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'Creation' : 'Creations'}
                </span>
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeChips.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sand-200 pt-4">
                <span className="mr-1 font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                  Active Filters:
                </span>
                {activeChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => updateFilters(chip.onRemove())}
                    className="inline-flex items-center gap-2 border border-sand-300 bg-ivory-100 px-3 py-1 font-sans text-[11px] text-ink-900 transition-colors hover:border-ink-950"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3 text-ink-500" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="ml-2 font-sans text-[11px] uppercase tracking-editorial text-gold-600 underline underline-offset-4 hover:text-ink-950"
                >
                  Clear All
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Product Grid */}
        <section className="bg-ivory-100 py-16 lg:py-24">
          <div className="editorial-container">
            {filteredProducts.length === 0 ? (
              <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-10 text-center">
                <p className="editorial-eyebrow">No Matching Compositions</p>
                <h2 className="mt-2 font-serif text-3xl text-ink-950">
                  Refine Your Olfactory Search
                </h2>
                <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                  No published fragrances matched your current selection of family, concentration, price, or search criteria.
                </p>
                <div className="mt-7">
                  <Button type="button" variant="primary" onClick={handleClearAll}>
                    Clear All Filters
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                  {visibleProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onQuickView={setQuickViewProduct}
                    />
                  ))}
                </div>

                {/* Editorial Pagination / Load More */}
                <div className="mt-16 flex flex-col items-center border-t border-sand-200 pt-10 text-center">
                  <p className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                    Showing {visibleProducts.length} of {filteredProducts.length}{' '}
                    {filteredProducts.length === 1 ? 'creation' : 'creations'}
                  </p>
                  {hasMore && (
                    <div className="mt-5">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                      >
                        Load More Fragrances
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      <CatalogueFilterDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        filters={filters}
        onChange={updateFilters}
        onClearAll={handleClearAll}
        resultCount={filteredProducts.length}
      />

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}

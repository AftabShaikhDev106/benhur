import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import { Select } from '@/components/common/Select';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { useProductStore } from '@/stores/productStore';
import type { Product } from '@/types';
import { sortCatalogueProducts, type CatalogueSortOption } from '@/utils/catalogue';
import { getSuggestedFragrances, searchPublishedFragrances } from '@/utils/search';

const VALID_SORTS: CatalogueSortOption[] = ['featured', 'newest', 'price-asc', 'price-desc'];
const SUGGESTED_TERMS = ['Amber', 'Iris', 'Oud', 'Vanilla', 'Neroli', 'Vetiver'];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const products = useProductStore((s) => s.products);

  const urlQuery = searchParams.get('q') ?? '';
  const urlSortParam = searchParams.get('sort') as CatalogueSortOption | null;
  const activeSort: CatalogueSortOption =
    urlSortParam && VALID_SORTS.includes(urlSortParam) ? urlSortParam : 'featured';

  const [inputValue, setInputValue] = useState(urlQuery);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    setInputValue(urlQuery);
  }, [urlQuery]);

  const trimmedQuery = urlQuery.trim();
  const hasQuery = trimmedQuery.length > 0;

  const matchingProducts = useMemo(() => {
    if (!hasQuery) return [];
    const matched = searchPublishedFragrances(products, trimmedQuery);
    return sortCatalogueProducts(matched, activeSort);
  }, [products, trimmedQuery, hasQuery, activeSort]);

  const suggestedProducts = useMemo(
    () => getSuggestedFragrances(products, 4),
    [products],
  );

  const commitSearch = (nextQuery: string, nextSort: CatalogueSortOption = activeSort) => {
    const trimmed = nextQuery.trim();
    const params = new URLSearchParams();
    if (trimmed) {
      params.set('q', trimmed);
    }
    if (nextSort !== 'featured') {
      params.set('sort', nextSort);
    }
    setSearchParams(params);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    commitSearch(inputValue, activeSort);
  };

  const handleSortChange = (nextSort: CatalogueSortOption) => {
    commitSearch(urlQuery, nextSort);
  };

  const handleClearSearch = () => {
    setInputValue('');
    setSearchParams({});
  };

  return (
    <>
      <div>
        {/* Search Header & Query Form */}
        <section className="border-b border-sand-200 bg-ivory-100 py-16 lg:py-24">
          <div className="editorial-container">
            <EditorialHeading
              eyebrow="L’Index Olfactif"
              title="Search the House"
              description="Search across fragrance titles, House collections, olfactory families, concentrations, and raw botanical notes."
            />

            <form
              onSubmit={handleSubmit}
              role="search"
              className="mx-auto mt-10 flex max-w-2xl flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex flex-1 items-center border border-sand-200 bg-ivory-50 focus-within:border-ink-950">
                <Search className="ml-4 h-4 w-4 shrink-0 stroke-[1.35] text-ink-500" />
                <input
                  type="search"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Search amber, iris, oud, vanilla, Grasse…"
                  aria-label="Search fragrances by name or note"
                  className="w-full bg-transparent px-3.5 py-3 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:outline-none"
                />
                {inputValue && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search query"
                    className="mr-3 p-1 text-ink-400 hover:text-ink-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Button type="submit" variant="primary" size="lg" className="sm:shrink-0">
                Search
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Popular Notes:
              </span>
              {SUGGESTED_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => commitSearch(term, activeSort)}
                  className="border border-sand-200 bg-ivory-50 px-3 py-1 font-sans text-[11px] text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Results Section */}
        <section className="bg-ivory-50 py-16 lg:py-24">
          <div className="editorial-container">
            {!hasQuery ? (
              <div>
                <div className="mx-auto max-w-xl border border-sand-200 bg-ivory-100 p-10 text-center">
                  <p className="editorial-eyebrow">Olfactory Inquiry</p>
                  <h2 className="mt-2 font-serif text-3xl text-ink-950">
                    Enter a Scent, Collection, or Note
                  </h2>
                  <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                    Type a keyword above or select an olfactory note to explore matching Maison Benhur compositions.
                  </p>
                  <div className="mt-7">
                    <Link to="/fragrances">
                      <Button variant="outline">
                        Browse Full Catalogue
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>

                {suggestedProducts.length > 0 && (
                  <div className="mt-16">
                    <div className="flex items-end justify-between border-b border-sand-200 pb-6">
                      <EditorialHeading
                        align="left"
                        eyebrow="Curated Selection"
                        title="Suggested Creations"
                      />
                      <Link to="/fragrances" className="editorial-link">
                        Full Catalogue
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                      {suggestedProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onQuickView={setQuickViewProduct}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {/* Summary & Sort Bar */}
                <div className="flex flex-col items-start justify-between gap-4 border-b border-sand-200 pb-6 sm:flex-row sm:items-end">
                  <div>
                    <p className="editorial-eyebrow">Search Results</p>
                    <h2 className="mt-1 font-serif text-3xl text-ink-950">
                      Results for “{trimmedQuery}”
                    </h2>
                    <p className="mt-1.5 font-sans text-xs text-ink-500">
                      {matchingProducts.length}{' '}
                      {matchingProducts.length === 1
                        ? 'matching fragrance'
                        : 'matching fragrances'}
                    </p>
                  </div>

                  <div className="w-full sm:w-56">
                    <Select
                      label="Sort By"
                      aria-label="Sort search results"
                      value={activeSort}
                      onChange={(e) =>
                        handleSortChange(e.target.value as CatalogueSortOption)
                      }
                    >
                      <option value="featured">Featured</option>
                      <option value="newest">Newest</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </Select>
                  </div>
                </div>

                {matchingProducts.length === 0 ? (
                  <div className="mx-auto mt-12 max-w-xl border border-sand-200 bg-ivory-100 p-10 text-center">
                    <p className="editorial-eyebrow">No Matching Creations</p>
                    <h3 className="mt-2 font-serif text-3xl text-ink-950">
                      Nothing Matched “{trimmedQuery}”
                    </h3>
                    <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                      Try another olfactory note, collection name, or step into our full fragrance catalogue.
                    </p>
                    <div className="mt-7 flex flex-wrap justify-center gap-3">
                      <Button type="button" variant="secondary" onClick={handleClearSearch}>
                        Clear Search
                      </Button>
                      <Link to="/fragrances">
                        <Button variant="primary">
                          Explore Full Catalogue
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="mt-12 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                    {matchingProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onQuickView={setQuickViewProduct}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from '@/lib/navigation';
import { useProductStore } from '@/stores/productStore';
import { getLowestProductPrice } from '@/utils/catalogue';
import { formatPrice } from '@/utils/currency';
import { getSuggestedFragrances, searchPublishedFragrances } from '@/utils/search';
import { responsiveImage } from '@/utils/responsiveImage';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

const QUICK_NOTES = ['Amber', 'Iris', 'Oud', 'Neroli', 'Vetiver', 'Rose'];
const OVERLAY_RESULT_LIMIT = 6;

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const navigate = useNavigate();
  const products = useProductStore((s) => s.products);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const matchingProducts = useMemo(
    () => (isSearching ? searchPublishedFragrances(products, trimmedQuery) : []),
    [products, trimmedQuery, isSearching],
  );

  const suggestedProducts = useMemo(
    () => getSuggestedFragrances(products, 4),
    [products],
  );

  const displayedItems = isSearching
    ? matchingProducts.slice(0, OVERLAY_RESULT_LIMIT)
    : suggestedProducts;

  // Autofocus input whenever overlay opens & reset keyboard index
  useEffect(() => {
    if (!open) return;
    setActiveIndex(-1);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  // Reset active highlight when query changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmedQuery]);

  // Global keyboard handler (Escape, ArrowDown, ArrowUp, Enter) while overlay is open
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (displayedItems.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % displayedItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? displayedItems.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && activeIndex >= 0 && displayedItems[activeIndex]) {
        e.preventDefault();
        onClose();
        navigate(`/fragrances/${displayedItems[activeIndex].slug}`);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, displayedItems, activeIndex, navigate]);

  const navigateToResult = (slug: string) => {
    onClose();
    navigate(`/fragrances/${slug}`);
  };

  const navigateToAllResults = () => {
    if (!trimmedQuery) return;
    onClose();
    navigate(`/search?q=${encodeURIComponent(trimmedQuery)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && displayedItems[activeIndex]) {
      navigateToResult(displayedItems[activeIndex].slug);
      return;
    }
    if (trimmedQuery) {
      navigateToAllResults();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Search Maison Benhur fragrances"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink-950/45 backdrop-blur-[2px]"
          />

          {/* Top Editorial Panel */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 max-h-[88vh] w-full overflow-y-auto border-b border-sand-200 bg-ivory-50 shadow-drawer"
          >
            <div className="editorial-container py-6 sm:py-8">
              {/* Search Form Row */}
              <div className="flex items-center justify-between gap-4 border-b border-sand-200 pb-4">
                <form
                  onSubmit={handleSubmit}
                  className="flex flex-1 items-center gap-3"
                  role="search"
                >
                  <Search className="h-5 w-5 shrink-0 stroke-[1.35] text-gold-600" />
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search fragrances, collections, or olfactory notes (e.g. iris, oud, vanilla)…"
                    aria-label="Search fragrances"
                    aria-autocomplete="list"
                    aria-activedescendant={
                      activeIndex >= 0 && displayedItems[activeIndex]
                        ? `search-overlay-item-${displayedItems[activeIndex].id}`
                        : undefined
                    }
                    className="w-full bg-transparent font-serif text-xl text-ink-950 placeholder:text-ink-400 focus:outline-none sm:text-2xl"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      className="font-sans text-[10px] uppercase tracking-editorial text-ink-500 hover:text-ink-950"
                    >
                      Clear
                    </button>
                  )}
                </form>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="flex h-9 w-9 shrink-0 items-center justify-center border border-sand-200 bg-ivory-100 text-ink-900 transition-colors hover:bg-ink-950 hover:text-ivory-50"
                >
                  <X className="h-4 w-4 stroke-[1.4]" />
                </button>
              </div>

              {/* Quick Olfactory Note Suggestions */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                  Explore Notes:
                </span>
                {QUICK_NOTES.map((note) => (
                  <button
                    key={note}
                    type="button"
                    onClick={() => {
                      setQuery(note);
                      inputRef.current?.focus();
                    }}
                    className="border border-sand-200 bg-ivory-100 px-3 py-1 font-sans text-[11px] text-ink-700 transition-colors hover:border-ink-950 hover:text-ink-950"
                  >
                    {note}
                  </button>
                ))}
              </div>

              {/* Results / Suggested Grid */}
              <div className="mt-8">
                {isSearching ? (
                  matchingProducts.length === 0 ? (
                    <div className="border border-sand-200 bg-ivory-100 p-8 text-center">
                      <p className="editorial-eyebrow">No Matching Creations</p>
                      <p className="mt-2 font-serif text-2xl text-ink-950">
                        No fragrances matched “{trimmedQuery}”
                      </p>
                      <p className="mt-2 font-sans text-xs text-ink-500">
                        Try searching an olfactory family, botanical ingredient, or browse our full repertoire.
                      </p>
                      <div className="mt-6 flex flex-wrap justify-center gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            setQuery('');
                            inputRef.current?.focus();
                          }}
                          className="editorial-link"
                        >
                          Clear Search
                        </button>
                        <Link
                          to="/fragrances"
                          onClick={onClose}
                          className="editorial-link"
                        >
                          Explore Full Catalogue
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="editorial-eyebrow">
                          {matchingProducts.length}{' '}
                          {matchingProducts.length === 1 ? 'Matching Creation' : 'Matching Creations'}
                        </p>
                        <Link
                          to={`/search?q=${encodeURIComponent(trimmedQuery)}`}
                          onClick={onClose}
                          className="editorial-link"
                        >
                          View All Matching Results ({matchingProducts.length})
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      <div
                        role="listbox"
                        aria-label="Matching fragrances"
                        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        {displayedItems.map((product, index) => {
                          const isHighlighted = index === activeIndex;
                          const startingPrice = getLowestProductPrice(product);
                          return (
                            <button
                              key={product.id}
                              id={`search-overlay-item-${product.id}`}
                              role="option"
                              aria-selected={isHighlighted}
                              type="button"
                              onClick={() => navigateToResult(product.slug)}
                              className={`group flex items-center gap-4 border p-3 text-left transition-colors ${
                                isHighlighted
                                  ? 'border-ink-950 bg-ivory-200'
                                  : 'border-sand-200 bg-ivory-100 hover:border-ink-950'
                              }`}
                            >
                              <div className="h-20 w-16 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                                <img
                                  {...responsiveImage(product.mainImage, '64px')}
                                  alt={product.name}
                                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                                  {product.collectionName}
                                </p>
                                <p className="mt-0.5 truncate font-serif text-lg text-ink-950">
                                  {product.name}
                                </p>
                                <p className="mt-1 font-sans text-xs text-ink-700">
                                  From {formatPrice(startingPrice, product.currency)}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )
                ) : (
                  <>
                    <div className="mb-4 flex items-center justify-between">
                      <p className="editorial-eyebrow">Suggested Fragrances</p>
                      <Link
                        to="/fragrances"
                        onClick={onClose}
                        className="editorial-link"
                      >
                        View Full Catalogue
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    <div
                      role="listbox"
                      aria-label="Suggested fragrances"
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                      {displayedItems.map((product, index) => {
                        const isHighlighted = index === activeIndex;
                        const startingPrice = getLowestProductPrice(product);
                        return (
                          <button
                            key={product.id}
                            id={`search-overlay-item-${product.id}`}
                            role="option"
                            aria-selected={isHighlighted}
                            type="button"
                            onClick={() => navigateToResult(product.slug)}
                            className={`group flex items-center gap-3.5 border p-3 text-left transition-colors ${
                              isHighlighted
                                ? 'border-ink-950 bg-ivory-200'
                                : 'border-sand-200 bg-ivory-100 hover:border-ink-950'
                            }`}
                          >
                            <div className="h-20 w-16 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                              <img
                                {...responsiveImage(product.mainImage, '64px')}
                                alt={product.name}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                                {product.collectionName}
                              </p>
                              <p className="mt-0.5 truncate font-serif text-lg text-ink-950">
                                {product.name}
                              </p>
                              <p className="mt-1 font-sans text-xs text-ink-700">
                                From {formatPrice(startingPrice, product.currency)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

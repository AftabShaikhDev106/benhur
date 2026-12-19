import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { responsiveImage } from '@/utils/responsiveImage';

interface ProductGalleryProps {
  productName: string;
  mainImage: string;
  additionalImages: string[];
  badgeText?: string;
}

export function ProductGallery({
  productName,
  mainImage,
  additionalImages,
  badgeText,
}: ProductGalleryProps) {
  const images = useMemo(() => {
    const raw = [mainImage, ...additionalImages].filter((src) => Boolean(src && src.trim()));
    return Array.from(new Set(raw));
  }, [mainImage, additionalImages]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
  }, [mainImage, productName]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIndex((prev) => (prev + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, images.length]);

  const currentSrc = images[activeIndex] ?? mainImage;
  const isCurrentBroken = !currentSrc || Boolean(failedUrls[currentSrc]);

  const markBroken = (src: string) => {
    setFailedUrls((prev) => ({ ...prev, [src]: true }));
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Main Editorial Frame */}
        <div className="group relative aspect-[3/4] w-full overflow-hidden border border-sand-200 bg-ivory-200">
          {isCurrentBroken ? (
            <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
              <span className="font-serif text-3xl uppercase tracking-[0.25em] text-ink-950">
                MB
              </span>
              <p className="mt-3 font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                {productName} · Visual Archive Unavailable
              </p>
            </div>
          ) : (
            <img
              {...responsiveImage(currentSrc, '(min-width: 1024px) 50vw, 100vw')}
              alt={`${productName} — view ${activeIndex + 1}`}
              onError={() => markBroken(currentSrc)}
              onClick={() => setLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in object-cover object-center transition-transform duration-700 ease-luxury group-hover:scale-[1.03]"
            />
          )}

          {badgeText && (
            <span className="absolute left-4 top-4 bg-ivory-50/90 px-3 py-1 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-950 backdrop-blur-sm">
              {badgeText}
            </span>
          )}

          {!isCurrentBroken && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Enlarge fragrance photograph"
              className="absolute bottom-4 right-4 flex items-center gap-1.5 border border-sand-200 bg-ivory-50/90 px-3 py-2 font-sans text-[10px] uppercase tracking-editorial text-ink-950 backdrop-blur-sm transition-colors hover:bg-ink-950 hover:text-ivory-50"
            >
              <Maximize2 className="h-3.5 w-3.5 stroke-[1.4]" />
              Enlarge
            </button>
          )}
        </div>

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div
            className="grid grid-cols-4 gap-3 sm:grid-cols-5"
            role="tablist"
            aria-label="Fragrance gallery thumbnails"
          >
            {images.map((src, idx) => {
              const isSelected = idx === activeIndex;
              const thumbBroken = Boolean(failedUrls[src]);
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`View image ${idx + 1} of ${productName}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`aspect-[3/4] overflow-hidden border bg-ivory-200 transition-all ${
                    isSelected
                      ? 'border-ink-950 ring-1 ring-ink-950'
                      : 'border-sand-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  {thumbBroken ? (
                    <div className="flex h-full w-full items-center justify-center font-serif text-xs text-ink-500">
                      MB
                    </div>
                  ) : (
                    <img
                      {...responsiveImage(src, '96px')}
                      alt={`${productName} thumbnail ${idx + 1}`}
                      onError={() => markBroken(src)}
                      className="h-full w-full object-cover object-center"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox / Enlarged View */}
      <AnimatePresence>
        {lightboxOpen && !isCurrentBroken && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={`${productName} enlarged photograph`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setLightboxOpen(false)}
              className="fixed inset-0 bg-ink-950/85 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex max-h-[90vh] max-w-4xl flex-col border border-ink-800 bg-ivory-100"
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close enlarged view"
                className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center border border-sand-200 bg-ivory-50 text-ink-950 transition-colors hover:bg-ink-950 hover:text-ivory-50"
              >
                <X className="h-4 w-4 stroke-[1.4]" />
              </button>

              <div className="relative flex max-h-[82vh] items-center justify-center overflow-hidden bg-ivory-200">
                <img
                  src={currentSrc}
                  alt={`${productName} enlarged view ${activeIndex + 1}`}
                  className="max-h-[82vh] w-auto object-contain"
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                      }
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 border border-sand-200 bg-ivory-50/90 p-2 text-ink-950 hover:bg-ink-950 hover:text-ivory-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 border border-sand-200 bg-ivory-50/90 p-2 text-ink-950 hover:bg-ink-950 hover:text-ivory-50"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-sand-200 bg-ivory-50 px-5 py-3">
                <span className="font-serif text-lg text-ink-950">{productName}</span>
                <span className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                  {activeIndex + 1} / {images.length}
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

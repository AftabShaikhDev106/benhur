import { Heart, ShoppingBag } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { useCartStore } from '@/stores/cartStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import type { Product } from '@/types';
import { getLowestProductPrice } from '@/utils/catalogue';
import { formatPrice } from '@/utils/format';
import { responsiveImage } from '@/utils/responsiveImage';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const wishlisted = useWishlistStore((s) => s.productIds.includes(product.id));

  const lowestPrice = getLowestProductPrice(product);

  const secondaryImage = product.additionalImages[0] ?? product.mainImage;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const defaultVariant = product.variants[1] ?? product.variants[0];
    addItem(product, defaultVariant, 1);
    openDrawer();
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <article className="group flex flex-col">
      {/* Image area: the image link and the action buttons are siblings — buttons
          must not sit inside a link. The product-name link below is the one
          keyboard/screen-reader link; this image link duplicates it for pointers. */}
      <div className="relative block aspect-[3/4] w-full overflow-hidden bg-ivory-200 border border-sand-200/70">
      <Link to={`/fragrances/${product.slug}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0 block">
        <img
          {...responsiveImage(product.mainImage, '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw')}
          alt={product.name}
          className="h-full w-full object-cover object-center transition-all duration-700 ease-luxury group-hover:scale-[1.03]"
          loading="lazy"
        />
        {secondaryImage !== product.mainImage && (
          <img
            {...responsiveImage(secondaryImage, '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw')}
            alt={`${product.name} alternate view`}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-0 transition-opacity duration-700 ease-luxury group-hover:opacity-100"
            loading="lazy"
          />
        )}

        {/* Discrete editorial badge */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.newArrival && (
            <span className="bg-ivory-50/90 px-2.5 py-1 font-sans text-[9px] font-medium uppercase tracking-editorial text-ink-950 backdrop-blur-sm">
              New
            </span>
          )}
          {!product.newArrival && product.bestseller && (
            <span className="bg-ivory-50/90 px-2.5 py-1 font-sans text-[9px] font-medium uppercase tracking-editorial text-gold-600 backdrop-blur-sm">
              Bestseller
            </span>
          )}
        </div>
      </Link>

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center bg-ivory-50/85 text-ink-900 backdrop-blur-sm transition-colors hover:bg-ivory-50 hover:text-gold-600"
        >
          <Heart className={`h-3.5 w-3.5 stroke-[1.4] ${wishlisted ? 'fill-gold-500 text-gold-600' : ''}`} />
        </button>

        {/* Subtle bottom hover action bar */}
        {/* Also revealed when a button inside receives keyboard focus. */}
        <div className="absolute inset-x-0 bottom-0 flex translate-y-full items-center border-t border-sand-200 bg-ivory-50/95 backdrop-blur-sm transition-transform duration-300 ease-luxury group-hover:translate-y-0 group-focus-within:translate-y-0">
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(product);
              }}
              className="flex-1 border-r border-sand-200 py-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-900 transition-colors hover:bg-ivory-200"
            >
              Quick View
            </button>
          )}
          <button
            type="button"
            onClick={handleQuickAdd}
            className="flex flex-1 items-center justify-center gap-1.5 py-3 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-950 transition-colors hover:bg-ink-950 hover:text-ivory-50"
          >
            <ShoppingBag className="h-3.5 w-3.5 stroke-[1.4]" />
            Add to Bag
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center text-center">
        <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
          {product.collectionName}
        </p>
        <Link
          to={`/fragrances/${product.slug}`}
          className="mt-1 font-serif text-xl font-normal text-ink-950 transition-colors hover:text-gold-600"
        >
          {product.name}
        </Link>
        <p className="mt-0.5 font-sans text-xs text-ink-500">
          {product.concentration} · {product.fragranceFamily}
        </p>
        <p className="mt-2 font-sans text-xs font-medium tracking-wide text-ink-900">
          From {formatPrice(lowestPrice, product.currency)}
        </p>
      </div>
    </article>
  );
}

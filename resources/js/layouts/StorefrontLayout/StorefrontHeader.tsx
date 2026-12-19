import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from '@/lib/navigation';
import { BrandMark } from '@/components/common/BrandMark';
import { Drawer } from '@/components/common/Drawer';
import { SearchOverlay } from '@/components/storefront/SearchOverlay';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useHomepageStore } from '@/stores/homepageStore';
import { useProductStore } from '@/stores/productStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { responsiveImage } from '@/utils/responsiveImage';

export function StorefrontHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const announcement = useHomepageStore((s) => s.config.announcementBar);
  const collections = useProductStore((s) => s.collections);
  const cartCount = useCartStore((s) => s.getItemCount());
  const openDrawer = useCartStore((s) => s.openDrawer);
  const wishlistCount = useWishlistStore((s) => s.productIds.length);
  const session = useAuthStore((s) => s.session);

  const accountHref = session
    ? session.role === 'admin'
      ? '/admin/dashboard'
      : '/account'
    : '/account/login';

  return (
    <header className="sticky top-0 z-40 bg-ivory-100/95 backdrop-blur-md">
      {/* Announcement Bar */}
      {announcement.enabled && (
        <div className="border-b border-sand-200/70 bg-ink-950 px-4 py-2 text-center text-ivory-100">
          <p className="font-sans text-[11px] tracking-wide">
            {announcement.text}{' '}
            {announcement.linkLabel && (
              <Link
                to={announcement.linkHref || '/fragrances'}
                className="relative ml-2 underline decoration-gold-400 underline-offset-4 transition-colors hover:text-gold-300 hit-area [--hit-x:0px] [--hit-y:5px]"
              >
                {announcement.linkLabel}
              </Link>
            )}
          </p>
        </div>
      )}

      {/* Main Header */}
      <div
        className="relative border-b border-sand-200"
        onMouseLeave={() => setMegaMenuOpen(false)}
      >
        <div className="editorial-container flex h-16 sm:h-20 items-center justify-between gap-2 sm:gap-4">
          {/* Left Navigation / Mobile Toggle */}
          <div className="flex items-center gap-4 lg:gap-7">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-1 text-ink-950 lg:hidden"
            >
              <Menu className="h-5 w-5 stroke-[1.35]" />
            </button>

            <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
              <div
                onMouseEnter={() => setMegaMenuOpen(true)}
                className="py-6"
              >
                <NavLink
                  to="/fragrances"
                  className={({ isActive }) =>
                    `font-sans text-[11px] font-medium uppercase tracking-editorial transition-colors ${
                      isActive ? 'text-gold-600' : 'text-ink-900 hover:text-gold-600'
                    }`
                  }
                >
                  Fragrances
                </NavLink>
              </div>
              <NavLink
                to="/collections"
                className={({ isActive }) =>
                  `font-sans text-[11px] font-medium uppercase tracking-editorial transition-colors ${
                    isActive ? 'text-gold-600' : 'text-ink-900 hover:text-gold-600'
                  }`
                }
              >
                Collections
              </NavLink>
              <NavLink
                to="/fragrances?newArrival=true"
                className="font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-900 transition-colors hover:text-gold-600"
              >
                New Creations
              </NavLink>
            </nav>
          </div>

          {/* Center Brand Wordmark */}
          <Link to="/" className="shrink-0">
            <BrandMark />
          </Link>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="relative hit-area [--hit-x:4px] flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-900 transition-colors hover:text-gold-600"
            >
              <Search className="h-4 w-4 sm:h-[18px] sm:w-[18px] stroke-[1.35]" />
              <span className="hidden xl:inline">Search</span>
            </button>

            <Link
              to={accountHref}
              aria-label={session ? `${session.role === 'admin' ? 'Admin' : session.firstName} — account` : 'Account'}
              className="hidden sm:flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-900 transition-colors hover:text-gold-600"
            >
              <User className="h-[18px] w-[18px] stroke-[1.35]" />
              <span className="hidden xl:inline">
                {session ? (session.role === 'admin' ? 'Admin' : session.firstName) : 'Account'}
              </span>
            </Link>

            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="hit-area [--hit-x:4px] relative flex items-center text-ink-900 transition-colors hover:text-gold-600"
            >
              <Heart className="h-4 w-4 sm:h-[18px] sm:w-[18px] stroke-[1.35]" />
              {wishlistCount > 0 && (
                <span className="ml-1 font-sans text-[10px] font-medium text-gold-600">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open shopping bag, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
              className="relative hit-area [--hit-x:4px] flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-950 transition-colors hover:text-gold-600"
            >
              <ShoppingBag className="h-4 w-4 sm:h-[18px] sm:w-[18px] stroke-[1.35]" />
              <span className="inline-flex h-4 min-w-[1rem] items-center justify-center bg-ink-950 px-1 font-sans text-[10px] text-ivory-50">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Mega Menu */}
        <AnimatePresence>
          {megaMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 top-full hidden border-b border-sand-200 bg-ivory-50 shadow-subtle lg:block"
            >
              <div className="editorial-container grid grid-cols-12 gap-8 py-10">
                <div className="col-span-3 border-r border-sand-200 pr-6">
                  <p className="editorial-eyebrow mb-4">Collections</p>
                  <ul className="space-y-3">
                    {collections
                      .filter((col) => col.status === 'published')
                      .map((col) => (
                      <li key={col.id}>
                        <Link
                          to={`/collections/${col.slug}`}
                          onClick={() => setMegaMenuOpen(false)}
                          className="font-serif text-lg text-ink-950 transition-colors hover:text-gold-600"
                        >
                          {col.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="col-span-3 border-r border-sand-200 pr-6">
                  <p className="editorial-eyebrow mb-4">Olfactory Families</p>
                  <ul className="space-y-2.5 font-sans text-xs text-ink-700">
                    {['Amber & Oriental', 'Floral', 'Woody', 'Citrus & Fresh', 'Leather & Oud', 'Aromatic Chypre'].map(
                      (family) => (
                        <li key={family}>
                          <Link
                            to={`/fragrances?family=${encodeURIComponent(family)}`}
                            onClick={() => setMegaMenuOpen(false)}
                            className="transition-colors hover:text-ink-950 hover:underline underline-offset-4"
                          >
                            {family}
                          </Link>
                        </li>
                      ),
                    )}
                  </ul>
                </div>

                <div className="col-span-2">
                  <p className="editorial-eyebrow mb-4">Curation</p>
                  <ul className="space-y-2.5 font-sans text-xs text-ink-700">
                    <li>
                      <Link
                        to="/fragrances"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-ink-950"
                      >
                        All Fragrances
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/fragrances?bestseller=true"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-ink-950"
                      >
                        Maison Bestsellers
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/fragrances?audience=Feminine"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-ink-950"
                      >
                        Women’s Fragrances
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/fragrances?audience=Masculine"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-ink-950"
                      >
                        Men’s Fragrances
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/fragrances?audience=Unisex"
                        onClick={() => setMegaMenuOpen(false)}
                        className="hover:text-ink-950"
                      >
                        Genderless Extraits
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="col-span-4">
                  <Link
                    to="/collections/l-art-botanique"
                    onClick={() => setMegaMenuOpen(false)}
                    className="group relative block aspect-[16/10] overflow-hidden border border-sand-200 bg-ivory-200"
                  >
                    <img
                      {...responsiveImage('/images/hero-atelier.jpg', '320px')}
                      alt="L'Art Botanique High Perfumery"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950/75 via-ink-950/20 to-transparent p-5 flex flex-col justify-end">
                      <span className="font-sans text-[10px] uppercase tracking-editorial text-gold-300">
                        Haute Parfumerie
                      </span>
                      <span className="mt-1 font-serif text-xl text-ivory-50">
                        L’Art Botanique Extraits
                      </span>
                    </div>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile Navigation Drawer */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Maison Benhur"
        side="left"
      >
        <div className="flex flex-col divide-y divide-sand-200 p-6">
          <nav className="flex flex-col gap-4 pb-6">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="font-serif text-2xl text-ink-950"
            >
              Home
            </Link>
            <Link
              to="/fragrances"
              onClick={() => setMobileMenuOpen(false)}
              className="font-serif text-2xl text-ink-950"
            >
              All Fragrances
            </Link>
            <Link
              to="/collections"
              onClick={() => setMobileMenuOpen(false)}
              className="font-serif text-2xl text-ink-950"
            >
              Collections
            </Link>
            <Link
              to="/search"
              onClick={() => setMobileMenuOpen(false)}
              className="font-serif text-2xl text-ink-950"
            >
              Search the House
            </Link>
          </nav>

          <div className="flex flex-col gap-3 py-6 font-sans text-xs uppercase tracking-editorial text-ink-700">
            <Link to="/wishlist" onClick={() => setMobileMenuOpen(false)}>
              Wishlist ({wishlistCount})
            </Link>
            <Link to="/cart" onClick={() => setMobileMenuOpen(false)}>
              Shopping Bag ({cartCount})
            </Link>
            <Link to={accountHref} onClick={() => setMobileMenuOpen(false)}>
              {session ? 'My Account' : 'Sign In / Register'}
            </Link>
            {/* Only for signed-in administrators; the atelier is also reachable at /admin. */}
            {session?.role === 'admin' && (
              <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="text-gold-600">
                Admin Atelier
              </Link>
            )}
          </div>
        </div>
      </Drawer>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, useParams } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useProductStore } from '@/stores/productStore';
import { useWishlistStore } from '@/stores/wishlistStore';

interface MilestoneViewProps {
  eyebrow: string;
  title: string;
  description: string;
  milestone: string;
}

export function MilestoneView({ eyebrow, title, description, milestone }: MilestoneViewProps) {
  const params = useParams();
  const products = useProductStore((s) => s.products);
  const collections = useProductStore((s) => s.collections);
  const cartCount = useCartStore((s) => s.getItemCount());
  const wishlistCount = useWishlistStore((s) => s.productIds.length);
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const resolvedTitle = params.slug
    ? `${title} · ${params.slug.replace(/-/g, ' ')}`
    : title;

  return (
    <section className="py-20 lg:py-28">
      <div className="editorial-container">
        <div className="mx-auto max-w-3xl border border-sand-200 bg-ivory-50 p-8 sm:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 pb-6">
            <Badge variant="gold">{milestone}</Badge>
            <span className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              Route Active & Verified
            </span>
          </div>

          <div className="mt-8">
            <EditorialHeading
              align="left"
              eyebrow={eyebrow}
              title={resolvedTitle}
              description={description}
            />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 border-y border-sand-200 py-6 sm:grid-cols-4">
            <div>
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Catalog
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">{products.length} Scents</p>
            </div>
            <div>
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Collections
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">{collections.length} Houses</p>
            </div>
            <div>
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Bag Items
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">{cartCount}</p>
            </div>
            <div>
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Wishlist
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">{wishlistCount}</p>
            </div>
          </div>

          {session && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 bg-ivory-200/70 p-4 border border-sand-200">
              <div>
                <p className="font-sans text-xs font-medium text-ink-950">
                  Signed in as {session.firstName} {session.lastName} ({session.role})
                </p>
                <p className="font-sans text-[11px] text-ink-500">{session.email}</p>
              </div>
              <div className="flex gap-2">
                {session.role === 'customer' && (
                  <>
                    <Link to="/account/profile">
                      <Button variant="outline" size="sm">
                        Profile
                      </Button>
                    </Link>
                    <Link to="/account/orders">
                      <Button variant="outline" size="sm">
                        Orders
                      </Button>
                    </Link>
                  </>
                )}
                <Button variant="secondary" size="sm" onClick={logout}>
                  Sign Out
                </Button>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/">
              <Button variant="primary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Return Home
              </Button>
            </Link>
            <Link to="/fragrances">
              <Button variant="outline">
                Fragrance Catalogue
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

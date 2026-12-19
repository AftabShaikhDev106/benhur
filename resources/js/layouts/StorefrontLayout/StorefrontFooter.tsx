import { router, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from '@/lib/navigation';
import { BrandMark } from '@/components/common/BrandMark';
import { settingsService } from '@/services/settingsService';
import type { SharedProps } from '@/types/inertia';
import { getCurrencyConfig } from '@/utils/currency';

export function StorefrontFooter() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const settings = settingsService.get();
  const currencyConfig = getCurrencyConfig(settings.currency);
  const policies = usePage<SharedProps>().props.policies ?? [];

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    setSubmitting(true);
    router.post(
      '/newsletter',
      { email: value, source: 'footer' },
      {
        preserveScroll: true,
        preserveState: true,
        errorBag: 'newsletterFooter',
        onSuccess: () => {
          setSubscribed(true);
          setEmail('');
        },
        onError: (errors) => setError(errors.email ?? Object.values(errors)[0] ?? 'Please try again.'),
        onFinish: () => setSubmitting(false),
      },
    );
  };

  return (
    <footer className="bg-ink-950 text-ivory-200">
      <div className="editorial-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-5">
            <BrandMark inverted size="md" />
            <p className="mt-6 max-w-md font-sans text-xs leading-relaxed text-sand-300">
              Join the Maison Benhur Private Salon to receive early invitations to limited Grasse harvests, archival re-editions, and olfactory essays.
            </p>
            <form onSubmit={handleSubscribe} className="mt-6 max-w-sm" noValidate>
              <div className="flex border-b border-sand-400/50 pb-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Newsletter email address"
                  className="-my-2 w-full bg-transparent py-2 font-sans text-xs text-ivory-50 placeholder:text-sand-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Subscribe to newsletter"
                  className="relative ml-3 text-gold-300 transition-transform hit-area hover:translate-x-1"
                >
                  <ArrowRight className="h-4 w-4 stroke-[1.4]" />
                </button>
              </div>
              {error && <p role="alert" className="mt-2 font-sans text-[11px] text-sand-200">{error}</p>}
              {subscribed && !error && (
                <p className="mt-2 font-sans text-[11px] text-gold-300">
                  Almost there — please confirm through the link we have emailed you.
                </p>
              )}
            </form>
          </div>

          {/* Navigation Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-300">
                Haute Parfumerie
              </p>
              <ul className="mt-4 space-y-2.5 font-sans text-xs text-sand-200">
                <li>
                  <Link to="/fragrances" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    All Fragrances
                  </Link>
                </li>
                <li>
                  <Link to="/collections/l-art-botanique" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    L’Art Botanique
                  </Link>
                </li>
                <li>
                  <Link to="/collections/jardin-de-grasse" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Jardin de Grasse
                  </Link>
                </li>
                <li>
                  <Link to="/collections/oud-souverain" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Oud Souverain
                  </Link>
                </li>
                <li>
                  <Link to="/collections/archives-1924" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Archives 1924
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-300">
                Client Concierge
              </p>
              <ul className="mt-4 space-y-2.5 font-sans text-xs text-sand-200">
                <li>
                  <Link to="/account" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Private Account
                  </Link>
                </li>
                <li>
                  <Link to="/account/orders" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Orders & Tracking
                  </Link>
                </li>
                <li>
                  <Link to="/wishlist" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Saved Wishlist
                  </Link>
                </li>
                <li>
                  <Link to="/cart" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Shopping Bag
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-300">
                The House
              </p>
              <ul className="mt-4 space-y-2.5 font-sans text-xs text-sand-200">
                <li>
                  <Link to="/collections" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Heritage Since 1924
                  </Link>
                </li>
                <li>
                  <Link to="/search" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Olfactory Search
                  </Link>
                </li>
                <li>
                  <Link to="/account/login" className="relative hit-area [--hit-x:0px] [--hit-y:5px] hover:text-ivory-50">
                    Client Sign In
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-ink-800 pt-8 text-[11px] text-sand-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Maison Benhur Parfums. All rights reserved.</p>
          {policies.length > 0 && (
            <nav aria-label="Policies" className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {policies.map((p) => (
                <Link key={p.slug} to={`/policies/${p.slug}`} className="relative hit-area [--hit-x:0px] [--hit-y:6px] hover:text-ivory-50">
                  {p.title}
                </Link>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-6">
            <span>Grasse · Paris · Mumbai</span>
            <span>Currency: {currencyConfig.label}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

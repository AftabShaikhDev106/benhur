import type { ReactNode } from 'react';
import { Heart, LogOut, MapPin, Package, User, LayoutGrid } from 'lucide-react';
import { Link, NavLink, useNavigate } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { useAuthStore } from '@/stores/authStore';

const ACCOUNT_NAV_ITEMS = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/account/profile', label: 'Personal Profile', icon: User, end: false },
  { to: '/account/orders', label: 'Orders', icon: Package, end: false },
  { to: '/account/addresses', label: 'Saved Addresses', icon: MapPin, end: false },
];

export function AccountLayout({ children }: { children?: ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleSignOut = () => {
    logout();
    navigate('/account/login', { replace: true });
  };

  return (
    <div>
      {/* Private Client Banner */}
      <section className="border-b border-sand-200 bg-ivory-100 py-12 lg:py-16">
        <div className="editorial-container flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="editorial-eyebrow">Private Client Salon</p>
              <Badge variant="gold">{session?.tier ?? 'Private Client'}</Badge>
              <Badge variant="neutral">Phase 1 Demo Session</Badge>
            </div>
            <h1 className="mt-3 font-serif text-4xl font-normal text-ink-950 sm:text-5xl">
              {session ? `${session.firstName} ${session.lastName}` : 'Client Account'}
            </h1>
            {session?.email && (
              <p className="mt-1.5 font-sans text-xs text-ink-500">{session.email}</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 border border-sand-200 bg-ivory-50 px-4 py-2.5 font-sans text-[11px] uppercase tracking-editorial text-ink-900 transition-colors hover:border-ink-950"
          >
            <LogOut className="h-3.5 w-3.5 stroke-[1.4]" />
            Sign Out (Demo)
          </button>
        </div>

        {/* Mobile / Tablet Account Navigation */}
        <div className="editorial-container mt-8 lg:hidden">
          <nav
            aria-label="Account sections"
            className="flex flex-wrap gap-2 border-t border-sand-200 pt-5"
          >
            {ACCOUNT_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-2 font-sans text-[11px] uppercase tracking-editorial transition-colors ${
                    isActive
                      ? 'bg-ink-950 text-ivory-50'
                      : 'border border-sand-200 bg-ivory-50 text-ink-800 hover:border-ink-950'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </section>

      {/* Main Account Workspace */}
      <section className="bg-ivory-50 py-12 lg:py-16">
        <div className="editorial-container grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden lg:col-span-3 lg:block">
            <nav
              aria-label="Account navigation"
              className="border border-sand-200 bg-ivory-100 divide-y divide-sand-200"
            >
              {ACCOUNT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-5 py-4 font-sans text-xs uppercase tracking-editorial transition-colors ${
                        isActive
                          ? 'border-l-2 border-gold-500 bg-ivory-50 font-medium text-ink-950'
                          : 'text-ink-700 hover:bg-ivory-50 hover:text-ink-950'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 stroke-[1.4]" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              <Link
                to="/wishlist"
                className="flex items-center gap-3 px-5 py-4 font-sans text-xs uppercase tracking-editorial text-ink-700 transition-colors hover:bg-ivory-50 hover:text-ink-950"
              >
                <Heart className="h-4 w-4 stroke-[1.4]" />
                <span>Saved Fragrances</span>
              </Link>

              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 px-5 py-4 text-left font-sans text-xs uppercase tracking-editorial text-ink-500 transition-colors hover:bg-ivory-50 hover:text-maison-burgundy"
              >
                <LogOut className="h-4 w-4 stroke-[1.4]" />
                <span>Sign Out</span>
              </button>
            </nav>
          </aside>

          <div className="lg:col-span-9">
            {children}
          </div>
        </div>
      </section>
    </div>
  );
}

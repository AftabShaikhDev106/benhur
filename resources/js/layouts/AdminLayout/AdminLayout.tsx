import type { ReactNode } from 'react';
import { RequestErrorNotice } from '@/components/common/RequestErrorNotice';
import {
  Boxes,
  ExternalLink,
  FolderKanban,
  History,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from '@/lib/navigation';
import { BrandMark } from '@/components/common/BrandMark';
import { useAuthStore } from '@/stores/authStore';

interface AdminNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  upcoming?: boolean;
}

interface AdminNavGroup {
  heading: string;
  items: AdminNavItem[];
}

const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    heading: 'Overview',
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    heading: 'Catalogue',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/collections', label: 'Collections', icon: FolderKanban },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
    ],
  },
  {
    heading: 'Sales',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/admin/customers', label: 'Customers', icon: Users },
      { to: '/admin/newsletter', label: 'Private Salon', icon: Mail },
    ],
  },
  {
    heading: 'Configuration',
    items: [
      { to: '/admin/homepage', label: 'Homepage Studio', icon: LayoutTemplate },
      { to: '/admin/settings', label: 'Storefront Settings', icon: Settings },
      { to: '/admin/policies', label: 'Policies', icon: ScrollText },
      { to: '/admin/audit', label: 'Audit Trail', icon: History },
    ],
  },
];

function AdminNavContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.heading}>
          <p className="mb-2 px-3.5 font-sans text-[10px] font-medium uppercase tracking-widest-luxury text-sand-400">
            {group.heading}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 px-3.5 py-2.5 font-sans text-xs tracking-wide transition-colors ${
                      isActive
                        ? 'border-l-2 border-gold-400 bg-gold-500/20 text-gold-300'
                        : 'text-sand-300 hover:bg-ink-900 hover:text-ivory-50'
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 stroke-[1.4]" />
                    <span>{item.label}</span>
                  </span>
                  {item.upcoming && (
                    <span className="border border-ink-800 px-1.5 py-0.5 font-sans text-[9px] uppercase tracking-editorial text-sand-400">
                      Soon
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function AdminLayout({ children }: { children?: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="flex min-h-screen bg-ivory-100 text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink-950 focus:px-4 focus:py-2.5 focus:font-sans focus:text-[11px] focus:uppercase focus:tracking-editorial focus:text-ivory-50"
      >
        Skip to content
      </a>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sand-200 bg-ink-950 text-ivory-100 lg:flex">
        <div className="border-b border-ink-800 px-6 py-6">
          <Link to="/admin">
            <BrandMark inverted size="sm" />
          </Link>
          <p className="mt-3 font-sans text-[10px] uppercase tracking-editorial text-sand-400">
            Benhur Atelier Console
          </p>
        </div>

        <AdminNavContent />

        <div className="space-y-2 border-t border-ink-800 p-4">
          <Link
            to="/"
            className="flex items-center justify-between px-3 py-2 font-sans text-xs text-sand-200 transition-colors hover:bg-ink-900 hover:text-ivory-50"
          >
            <span>View Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 px-3 py-2 font-sans text-xs text-sand-400 transition-colors hover:bg-ink-900 hover:text-ivory-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-950/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-ink-950 text-ivory-100">
            <div className="flex items-center justify-between border-b border-ink-800 px-5 py-5">
              <BrandMark inverted size="sm" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin sidebar"
                className="text-sand-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <AdminNavContent onNavigate={() => setSidebarOpen(false)} />
            <div className="space-y-1 border-t border-ink-800 p-4">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 py-2 font-sans text-xs text-sand-200"
              >
                <span>View Storefront</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  handleLogout();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 font-sans text-xs text-sand-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-sand-200 bg-ivory-50 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin sidebar"
              className="shrink-0 p-1 text-ink-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              <span className="hidden sm:inline">Benhur Atelier Console</span>
              <span className="sm:hidden">Atelier Admin</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            <Link
              to="/"
              className="hidden items-center gap-1.5 border border-sand-200 bg-ivory-100 px-3 py-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-900 hover:border-ink-950 sm:inline-flex"
            >
              Storefront
              <ExternalLink className="h-3 w-3" />
            </Link>
            <div className="whitespace-nowrap text-right">
              <p className="font-sans text-xs font-medium text-ink-950">
                {session ? `${session.firstName} ${session.lastName}` : 'Atelier Admin'}
              </p>
              <p className="font-sans text-[10px] text-gold-600">{session?.email ?? "Atelier Admin"}</p>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-5 focus:outline-none sm:p-8 lg:p-10">
          {children}
        </main>
        <RequestErrorNotice />
      </div>
    </div>
  );
}

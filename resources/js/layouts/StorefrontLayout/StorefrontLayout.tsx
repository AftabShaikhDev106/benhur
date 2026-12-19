import type { ReactNode } from 'react';
import { RequestErrorNotice } from '@/components/common/RequestErrorNotice';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { StorefrontFooter } from './StorefrontFooter';
import { StorefrontHeader } from './StorefrontHeader';

export function StorefrontLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-ivory-100 text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink-950 focus:px-4 focus:py-2.5 focus:font-sans focus:text-[11px] focus:uppercase focus:tracking-editorial focus:text-ivory-50"
      >
        Skip to content
      </a>
      <StorefrontHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <StorefrontFooter />
      <CartDrawer />
      <RequestErrorNotice />
    </div>
  );
}

import type { ReactNode } from 'react';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { StorefrontFooter } from './StorefrontFooter';
import { StorefrontHeader } from './StorefrontHeader';

export function StorefrontLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-ivory-100 text-ink-900">
      <StorefrontHeader />
      <main className="flex-1">
        {children}
      </main>
      <StorefrontFooter />
      <CartDrawer />
    </div>
  );
}

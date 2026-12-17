import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { StrictMode, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AccountLayout } from '@/components/customer/AccountLayout';
import { AdminLayout } from '@/layouts/AdminLayout/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout/StorefrontLayout';
import { RequireAdminAuth, RequireCustomerAuth } from '@/lib/ClientGuards';

type PageModule = Record<string, unknown>;
type PageComponent = ComponentType<Record<string, unknown>> & {
  layout?: (page: ReactNode) => ReactNode;
};

const pages = import.meta.glob<PageModule>('./pages/**/*.tsx');

/**
 * Persistent layouts are chosen by page namespace so that chrome (header, cart
 * drawer, admin sidebar) survives Inertia visits, as it did under React Router.
 */
function layoutFor(name: string): ((page: ReactNode) => ReactNode) | undefined {
  if (name.startsWith('admin/')) {
    return (page) => (
      <RequireAdminAuth>
        <AdminLayout>{page}</AdminLayout>
      </RequireAdminAuth>
    );
  }
  if (name.startsWith('customer/')) {
    return (page) => (
      <StorefrontLayout>
        <RequireCustomerAuth>
          <AccountLayout>{page}</AccountLayout>
        </RequireCustomerAuth>
      </StorefrontLayout>
    );
  }
  return (page) => <StorefrontLayout>{page}</StorefrontLayout>;
}

createInertiaApp({
  title: (title) => (title ? `${title} — MAISON BENHUR` : 'MAISON BENHUR — Haute Parfumerie · Paris & Grasse'),
  resolve: async (name) => {
    const importer = pages[`./pages/${name}.tsx`];
    if (!importer) {
      throw new Error(`Inertia page not found: ${name}`);
    }
    const module = await importer();
    const exportName = name.split('/').pop() as string;
    const component = (module.default ?? module[exportName]) as PageComponent | undefined;
    if (!component) {
      throw new Error(`Inertia page "${name}" has no default or "${exportName}" export.`);
    }
    component.layout ??= layoutFor(name);
    return component;
  },
  setup({ el, App, props }) {
    createRoot(el).render(
      <StrictMode>
        <App {...props} />
      </StrictMode>,
    );
  },
  progress: {
    color: '#9E7B4F',
    showSpinner: false,
  },
});

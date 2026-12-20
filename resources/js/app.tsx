// Self-hosted brand fonts (audit S9) — the weights the design uses; each file
// covers all subsets via unicode-range, so browsers fetch only what a page needs.
import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { z } from 'zod';
import { StrictMode, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AccountLayout } from '@/components/customer/AccountLayout';
import { AdminLayout } from '@/layouts/AdminLayout/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout/StorefrontLayout';
import { SeoHead } from '@/lib/SeoHead';
import { hydrateFromInitialPage, ServerStateSync } from '@/lib/ServerStateSync';
import type { SharedProps } from '@/types/inertia';

type PageModule = Record<string, unknown>;
type PageComponent = ComponentType<Record<string, unknown>> & {
  layout?: (page: ReactNode) => ReactNode;
};

// Zod's JIT probes `new Function`, which the Content-Security-Policy forbids (TD-057).
// Form schemas live in lazily loaded page chunks, so this runs before any is built.
z.config({ jitless: true });

const pages = import.meta.glob<PageModule>('./pages/**/*.tsx');

/**
 * Persistent layouts are chosen by page namespace so that chrome (header, cart
 * drawer, admin sidebar) survives Inertia visits, as it did under React Router.
 */
// Access control is enforced by Laravel middleware (`auth`, `admin`); layouts only render.
function layoutFor(name: string): ((page: ReactNode) => ReactNode) | undefined {
  const withSync = (node: ReactNode) => (
    <>
      <ServerStateSync />
      <SeoHead />
      {node}
    </>
  );
  if (name.startsWith('admin/')) {
    return (page) => withSync(<AdminLayout>{page}</AdminLayout>);
  }
  if (name.startsWith('customer/')) {
    return (page) =>
      withSync(
        <StorefrontLayout>
          <AccountLayout>{page}</AccountLayout>
        </StorefrontLayout>,
      );
  }
  return (page) => withSync(<StorefrontLayout>{page}</StorefrontLayout>);
}

createInertiaApp({
  // SeoHead passes the complete title from the server (App\Services\Seo).
  title: (title) => title || 'MAISON BENHUR — Haute Parfumerie · Paris & Grasse',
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
    hydrateFromInitialPage(props.initialPage.props as unknown as SharedProps);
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

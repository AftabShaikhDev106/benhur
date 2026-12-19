import type {
  CartSummary,
  Collection,
  HomepageConfig,
  Product,
  StoreSettings,
  UserSession,
} from '@/types';

export interface CatalogPayload {
  products: Product[];
  collections: Collection[];
}

/** The catalogue this page should use: the atelier copy when present, otherwise the storefront copy. */
export function catalogOf(props: Pick<SharedProps, 'catalog' | 'adminCatalog'>): CatalogPayload {
  return props.adminCatalog ?? props.catalog ?? { products: [], collections: [] };
}

/** Props shared on every Inertia response by App\Http\Middleware\HandleInertiaRequests. */
export interface SharedProps {
  [key: string]: unknown;
  auth: { user: UserSession | null };
  routeParams: Record<string, string>;
  flash: { success: string | null; error: string | null };
  /**
   * Published catalogue. A once-prop: the browser keeps it between visits and
   * Laravel resends it only when the catalogue changes (see HandleInertiaRequests).
   * Not sent inside the atelier.
   */
  catalog?: CatalogPayload;
  /** Full catalogue including drafts — only inside the atelier, only for administrators. */
  adminCatalog?: CatalogPayload;
  settings: StoreSettings;
  homepage: HomepageConfig;
  cart: CartSummary;
  /** Saved (published) product ids, most recent first. */
  wishlist: string[];
  /** CHECKOUT_ENABLED — false while online ordering is paused (enforced by Laravel). */
  checkoutEnabled: boolean;
  /** Published policy pages, for the footer and the registration terms (audit C2). */
  policies: { slug: string; title: string }[];
}

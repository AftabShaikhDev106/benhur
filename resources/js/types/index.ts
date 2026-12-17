export type FragranceFamily =
  | 'Amber & Oriental'
  | 'Floral'
  | 'Woody'
  | 'Citrus & Fresh'
  | 'Leather & Oud'
  | 'Aromatic Chypre';

export type FragranceAudience = 'Unisex' | 'Feminine' | 'Masculine';

export type FragranceConcentration =
  | 'Extrait de Parfum'
  | 'Eau de Parfum'
  | 'Eau de Toilette'
  | 'Eau de Cologne';

export type LongevityRating = 'Moderate (5–7 hrs)' | 'Long-Lasting (8–10 hrs)' | 'Eternal (12+ hrs)';

export type SillageRating = 'Intimate' | 'Moderate' | 'Enveloping' | 'Radiant';

export type ProductStatus = 'published' | 'draft';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface ProductVariant {
  id: string;
  volume: string; // e.g., "50 ml", "100 ml", "200 ml"
  sku: string;
  price: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  collectionId: string;
  collectionName: string;
  shortDescription: string;
  fullDescription: string;
  regularPrice: number;
  salePrice?: number;
  currency: CurrencyCode;
  stockQuantity: number;
  fragranceFamily: FragranceFamily;
  audience: FragranceAudience;
  concentration: FragranceConcentration;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: LongevityRating;
  sillage: SillageRating;
  variants: ProductVariant[];
  mainImage: string;
  additionalImages: string[];
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  editorialStory: string;
  heroImage: string;
  accentTone: string;
  featured: boolean;
  sortOrder: number;
  status: ProductStatus;
  updatedAt?: string;
}

export type HomepageSectionKey =
  | 'hero'
  | 'brandIntro'
  | 'featuredFragrances'
  | 'newArrivals'
  | 'bestsellers'
  | 'collectionShowcase'
  | 'editorialCampaign'
  | 'cataloguePreview'
  | 'brandPhilosophy'
  | 'newsletter';

export interface HomepageSectionConfig {
  id: HomepageSectionKey;
  label: string;
  enabled: boolean;
  order: number;
}

export interface HomepageConfig {
  announcementBar: {
    enabled: boolean;
    text: string;
    linkLabel: string;
    linkHref: string;
  };
  hero: {
    eyebrow: string;
    heading: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    desktopImage: string;
    mobileImage: string;
  };
  brandIntro: {
    eyebrow: string;
    heading: string;
    body: string;
  };
  editorialCampaign: {
    eyebrow: string;
    heading: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    image: string;
  };
  brandPhilosophy: {
    eyebrow: string;
    heading: string;
    pillars: {
      title: string;
      description: string;
    }[];
  };
  featuredProductIds: string[];
  bestsellerProductIds: string[];
  newArrivalProductIds: string[];
  sections: HomepageSectionConfig[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  collectionName: string;
  concentration: FragranceConcentration;
  volume: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  image: string;
}

/** A bag line as served by Laravel (`cart` shared prop), with live availability. */
export interface ServerCartItem extends CartItem {
  availableStock: number;
  isPublished: boolean;
  isAvailable: boolean;
  exceedsStock: boolean;
  unavailableReason: string | null;
}

/** Server-priced bag summary (App\\Services\\Cart::summary). */
export interface CartSummary {
  items: ServerCartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
  hasUnavailableItems: boolean;
}

export type OrderStatus = 'Pending' | 'Processing' | 'Dispatched' | 'Delivered' | 'Cancelled';

export interface OrderItem {
  productId: string;
  productName: string;
  variantVolume: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  image: string;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface SavedAddress extends ShippingAddress {
  id: string;
  isDefault: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
  status: OrderStatus;
  shippingAddress: ShippingAddress;
  giftNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  preferredLanguage?: 'English' | 'Français' | 'हिन्दी';
  tier: 'Private Client' | 'Connoisseur' | 'Collector';
  totalOrders: number;
  totalSpent: number;
  preferredFamily?: FragranceFamily;
  defaultAddress?: ShippingAddress;
  createdAt: string;
}

export type UserRole = 'customer' | 'admin';

export interface UserSession {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: UserRole;
  tier?: Customer['tier'];
  isAuthenticated: boolean;
}

export interface StoreSettings {
  brandName: string;
  tagline: string;
  contactEmail: string;
  conciergePhone: string;
  currency: CurrencyCode;
  complimentaryShippingThreshold: number;
  standardShippingFee: number;
  complimentarySamplesCount: number;
  lowStockThreshold: number;
  giftWrappingEnabled: boolean;
}

import type { HomepageConfig } from '@/types';

export const MOCK_HOMEPAGE_CONFIG: HomepageConfig = {
  announcementBar: {
    enabled: true,
    text: 'Complimentary 2 ml Olfactory Discovery Vial & Signature Gift Wrapping with Every Order',
    linkLabel: 'Explore the Atelier',
    linkHref: '/fragrances',
  },
  hero: {
    eyebrow: 'HAUTE PARFUMERIE · GRASSE & PARIS',
    heading: "L'Art Botanique & Rare Extraits",
    description:
      'Composed in small macerated batches from noble harvests—Florentine iris butter, aged Assam oud, and sun-cured Bourbon vanilla.',
    ctaLabel: 'Discover the Collection',
    ctaHref: '/fragrances',
    secondaryCtaLabel: 'Explore Collections',
    secondaryCtaHref: '/collections',
    desktopImage: '/images/hero-atelier.jpg',
    mobileImage: '/images/hero-atelier.jpg',
  },
  brandIntro: {
    eyebrow: 'LA MAISON BENHUR · DEPUIS 1924',
    heading: 'Perfumery as Quiet Architecture',
    body: 'For over a century, Maison Benhur has treated raw botanical essences as living sculpture. Every flacon is blended, rested in dark glass for twelve weeks, and hand-finished in our Grasse atelier.',
  },
  editorialCampaign: {
    eyebrow: 'NOCTURNAL EXTRAITS · WINTER EDITION',
    heading: 'Oud Souverain & Smoked Resins',
    description:
      'An intimate exploration of precious woods, warm myrrh, and saffron threads—crafted at 32% concentration for luminous depth after dusk.',
    ctaLabel: 'Step Into Oud Souverain',
    ctaHref: '/collections/oud-souverain',
    image: '/images/campaign-maceration.jpg',
  },
  brandPhilosophy: {
    eyebrow: 'SAVOIR-FAIRE & PROVENANCE',
    heading: 'Three Pillars of the House',
    pillars: [
      {
        title: 'Traceable Noble Harvests',
        description:
          'Direct partnerships with heritage growers from Calabria to Madagascar ensure single-origin clarity in every accord.',
      },
      {
        title: 'Twelve-Week Maceration',
        description:
          'Unrushed cold-resting allows top, heart, and resinous base notes to marry into a seamless, velvety skin trail.',
      },
      {
        title: 'Refillable Crystal Flacons',
        description:
          'Heavy French glass vessels engineered to be refilled endlessly at our boutiques or via bespoke refill coffrets.',
      },
    ],
  },
  featuredProductIds: ['prod-ambre-imperial', 'prod-iris-blanc', 'prod-oud-celeste', 'prod-vetiver-atelier'],
  bestsellerProductIds: ['prod-ambre-imperial', 'prod-oud-celeste', 'prod-neroli-solaire', 'prod-rose-centifolia'],
  newArrivalProductIds: ['prod-iris-blanc', 'prod-oud-celeste', 'prod-vetiver-atelier'],
  sections: [
    { id: 'hero', label: 'Editorial Hero Banner', enabled: true, order: 1 },
    { id: 'brandIntro', label: 'House Introduction', enabled: true, order: 2 },
    { id: 'featuredFragrances', label: 'Featured Fragrances', enabled: true, order: 3 },
    { id: 'newArrivals', label: 'New Arrivals', enabled: true, order: 4 },
    { id: 'bestsellers', label: 'Bestsellers', enabled: true, order: 5 },
    { id: 'collectionShowcase', label: 'Collection Showcase', enabled: true, order: 6 },
    { id: 'editorialCampaign', label: 'Editorial Campaign Banner', enabled: true, order: 7 },
    { id: 'cataloguePreview', label: 'Full Fragrance Catalogue Preview', enabled: true, order: 8 },
    { id: 'brandPhilosophy', label: 'Brand Philosophy', enabled: true, order: 9 },
    { id: 'newsletter', label: 'Private Salon Newsletter', enabled: true, order: 10 },
  ],
};

import type { Collection } from '@/types';

export const MOCK_COLLECTIONS: Collection[] = [
  {
    id: 'col-art-botanique',
    name: "L'Art Botanique",
    slug: 'l-art-botanique',
    subtitle: 'High Perfumery · Rare Extractions',
    description:
      'Architectural extraits composed around singular raw materials—Aged Calabrian Bergamot, Pallida Iris Butter, and Smoked Madagascar Vanilla.',
    editorialStory:
      'Conceived in our Grasse laboratory without commercial compromise, L’Art Botanique pairs ancient maceration rituals with crystal-clear modern structure.',
    heroImage: '/images/hero-atelier.jpg',
    accentTone: '#9E7B4F',
    featured: true,
    sortOrder: 1,
    status: 'published',
    updatedAt: '2026-11-10T10:00:00Z',
  },
  {
    id: 'col-jardin-de-grasse',
    name: 'Jardin de Grasse',
    slug: 'jardin-de-grasse',
    subtitle: 'Luminous Florals & Citrus Infusions',
    description:
      'Sunlit compositions capturing morning dew on bitter orange blossoms, centifolia rose harvests, and white tea leaves.',
    editorialStory:
      'Each harvest in the Alpes-Maritimes lasts barely three weeks. Jardin de Grasse bottles that fleeting radiance in translucent glass.',
    heroImage: '/images/collection-jardin-grasse.jpg',
    accentTone: '#23382F',
    featured: true,
    sortOrder: 2,
    status: 'published',
    updatedAt: '2026-11-12T10:00:00Z',
  },
  {
    id: 'col-oud-souverain',
    name: 'Oud Souverain',
    slug: 'oud-souverain',
    subtitle: 'Resins, Woods & Nocturnal Silks',
    description:
      'Deep, meditative elixirs balancing Assam agarwood, frankincense tears, burnt labdanum, and velvety saffron.',
    editorialStory:
      'Inspired by historic caravan routes between Damascus and Paris, these nocturnal extracts unfold slowly across twelve hours on warm skin.',
    heroImage: '/images/campaign-maceration.jpg',
    accentTone: '#7B4624',
    featured: true,
    sortOrder: 3,
    status: 'published',
    updatedAt: '2026-11-14T10:00:00Z',
  },
  {
    id: 'col-archives-1924',
    name: 'Archives 1924',
    slug: 'archives-1924',
    subtitle: 'Heritage Editions · Numbered Flacons',
    description:
      'Re-editions of Maison Benhur’s foundational formulas from our 1924 Rue Saint-Honoré apothecary.',
    editorialStory:
      'Preserved in leather-bound ledgers for a century, these chypres and powdery ambers remain the soul of the House.',
    heroImage: '/images/flacon-ambre-imperial.jpg',
    accentTone: '#4B1F24',
    featured: false,
    sortOrder: 4,
    status: 'published',
    updatedAt: '2026-11-15T10:00:00Z',
  },
];

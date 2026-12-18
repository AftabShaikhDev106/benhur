import { Head, usePage } from '@inertiajs/react';

export interface SeoMeta {
  title: string;
  fullTitle: string;
  description: string;
  canonical: string;
  image: string | null;
  type: string;
  robots: string;
}

/**
 * Mirrors the server-rendered head (resources/views/app.blade.php) on Inertia
 * visits. Values come from App\Services\Seo via the `seo` prop; head keys match
 * the `inertia="…"` attributes in the Blade shell so tags are replaced, not duplicated.
 */
export function SeoHead() {
  const seo = usePage<{ seo?: SeoMeta }>().props.seo;
  if (!seo) return null;

  return (
    <Head>
      <title>{seo.fullTitle}</title>
      <meta head-key="description" name="description" content={seo.description} />
      <meta head-key="robots" name="robots" content={seo.robots} />
      <link head-key="canonical" rel="canonical" href={seo.canonical} />
      <meta head-key="og:title" property="og:title" content={seo.fullTitle} />
      <meta head-key="og:description" property="og:description" content={seo.description} />
      <meta head-key="og:type" property="og:type" content={seo.type} />
      <meta head-key="og:url" property="og:url" content={seo.canonical} />
      {seo.image && <meta head-key="og:image" property="og:image" content={seo.image} />}
    </Head>
  );
}

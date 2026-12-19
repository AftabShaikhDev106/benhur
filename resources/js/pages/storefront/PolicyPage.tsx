import { EditorialHeading } from '@/components/common/EditorialHeading';
import { PolicyText } from '@/components/common/PolicyText';
import { Link } from '@/lib/navigation';
import { formatDate } from '@/utils/format';

interface PolicyPageProps {
  page: { slug: string; title: string; body: string; updatedAt: string | null } | null;
}

/** An owner-written policy page (terms, privacy, shipping, returns, contact). */
export function PolicyPage({ page }: PolicyPageProps) {
  if (!page) {
    return (
      <section className="py-24">
        <div className="editorial-container text-center">
          <EditorialHeading as="h1" align="center" eyebrow="Maison Benhur" title="Page Unavailable" description="This page is not available at the moment." />
          <div className="mt-8">
            <Link to="/" className="editorial-link">Return to the Maison</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-2xl">
          <EditorialHeading as="h1" align="left" eyebrow="Maison Benhur" title={page.title} />
          {page.updatedAt && (
            <p className="mt-4 font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              Last updated {formatDate(page.updatedAt)}
            </p>
          )}
          <div className="mt-10 border-t border-sand-200 pt-10">
            <PolicyText body={page.body} />
          </div>
        </div>
      </div>
    </section>
  );
}

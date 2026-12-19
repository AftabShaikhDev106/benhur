import { Badge } from '@/components/common/Badge';
import { Link } from '@/lib/navigation';
import { formatDate } from '@/utils/format';

interface PolicyRow {
  slug: string;
  title: string;
  published: boolean;
  hasContent: boolean;
  updatedAt: string | null;
}

/** The fixed set of client-facing policy pages; wording is written by the Maison. */
export function AdminPoliciesPage({ pages }: { pages: PolicyRow[] }) {
  const unpublished = pages.filter((p) => !p.published).length;

  return (
    <div className="space-y-8">
      <div>
        <p className="editorial-eyebrow">Configuration</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">Policies</h1>
        <p className="mt-2 max-w-2xl font-sans text-xs text-ink-500">
          Terms, privacy, shipping, returns and contact pages shown to clients. A page appears in the storefront footer and
          at registration only once it is published. The wording should be reviewed by the Maison&rsquo;s legal adviser.
        </p>
      </div>

      {unpublished > 0 && (
        <p className="border border-gold-400/40 bg-gold-300/20 px-4 py-3 font-sans text-xs text-ink-800">
          {unpublished} of {pages.length} pages are not published. Registration asks clients to accept the terms of sale and
          privacy policy, so those two should be published before launch.
        </p>
      )}

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[560px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Page</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Last change</th>
              <th className="px-5 py-3 font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {pages.map((p) => (
              <tr key={p.slug}>
                <td className="px-5 py-4">
                  <p className="text-ink-950">{p.title}</p>
                  <p className="mt-0.5 text-[11px] text-ink-500">/policies/{p.slug}</p>
                </td>
                <td className="px-5 py-4">
                  {p.published ? <Badge variant="emerald">Published</Badge> : <Badge variant="neutral">{p.hasContent ? 'Draft' : 'Not written'}</Badge>}
                </td>
                <td className="px-5 py-4 text-ink-600">{p.updatedAt ? formatDate(p.updatedAt) : '—'}</td>
                <td className="px-5 py-4 text-right">
                  <Link to={`/admin/policies/${p.slug}`} className="editorial-link">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

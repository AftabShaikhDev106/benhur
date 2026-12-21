import { router } from '@inertiajs/react';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { PolicyText } from '@/components/common/PolicyText';
import { Link } from '@/lib/navigation';
import { formatDate } from '@/utils/format';

interface PolicyEditorProps {
  page: { slug: string; title: string; body: string; published: boolean; publishedAt: string | null; updatedAt: string | null };
}

type Errors = Partial<Record<'title' | 'body' | 'published' | 'form', string>>;

/** Edits one policy page. Plain text only: blank line = new paragraph, "## " = heading, "- " = list item. */
export function AdminPolicyEditorPage({ page }: PolicyEditorProps) {
  const [title, setTitle] = useState(page.title);
  const [body, setBody] = useState(page.body);
  const [published, setPublished] = useState(page.published);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Re-sync only when the saved page itself changed (successful save or another
  // page) — not on the redirect after a refused save, which would wipe the text.
  useEffect(() => {
    setTitle(page.title);
    setBody(page.body);
    setPublished(page.published);
  }, [page.slug, page.updatedAt]);

  const dirty = title !== page.title || body !== page.body || published !== page.published;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setErrors({});
    if (published && body.trim() === '') {
      setErrors({ body: 'Write the page before publishing it.' });
      return;
    }
    setSaving(true);
    router.put(`/admin/policies/${page.slug}`, { title, body, published }, {
      preserveScroll: true,
      onSuccess: () => setSaved(true),
      onError: (serverErrors) => {
        const { title: t, body: b, published: p, ...rest } = serverErrors as Record<string, string>;
        setErrors({ title: t, body: b, published: p, form: Object.values(rest)[0] });
      },
      onFinish: () => setSaving(false),
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/policies" className="editorial-link">
          <ArrowLeft className="h-3.5 w-3.5" /> All Policies
        </Link>
        <h1 className="mt-4 font-serif text-4xl text-ink-950">{page.title}</h1>
        <p className="mt-2 font-sans text-xs text-ink-500">
          {page.published && page.publishedAt ? `Published ${formatDate(page.publishedAt)} · ` : 'Not published · '}
          /policies/{page.slug}
          {page.updatedAt ? ` · last change ${formatDate(page.updatedAt)}` : ''}
        </p>
      </div>

      {saved && !dirty && (
        <div role="status" className="flex items-center gap-2 border border-benhur-emerald/30 bg-benhur-emerald/10 px-4 py-3 font-sans text-xs text-benhur-emerald">
          <Check className="h-4 w-4" /> {page.published ? 'Page saved and published.' : 'Page saved as a draft (not shown to clients).'}
        </div>
      )}
      {errors.form && (
        <div role="alert" className="flex items-center gap-2 border border-benhur-burgundy/30 bg-benhur-burgundy/5 px-4 py-3 font-sans text-xs text-benhur-burgundy">
          <AlertCircle className="h-4 w-4" /> {errors.form}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <form onSubmit={save} noValidate className="space-y-5 border border-sand-200 bg-ivory-100 p-6 sm:p-8">
          <Input label="Title" name="title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} error={errors.title} />
          <div>
            <label htmlFor="policy-body" className="mb-2 block font-sans text-[11px] uppercase tracking-editorial text-ink-700">
              Text
            </label>
            <textarea
              id="policy-body"
              name="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={22}
              aria-invalid={errors.body ? true : undefined}
              aria-describedby="policy-body-help"
              className="w-full border border-sand-300 bg-ivory-50 px-4 py-3 font-sans text-sm leading-relaxed text-ink-900 focus:border-ink-900 focus:outline-none"
            />
            <p id="policy-body-help" className="mt-2 font-sans text-[11px] text-ink-500">
              Plain text. Leave a blank line between paragraphs; start a line with &ldquo;## &rdquo; for a heading or &ldquo;- &rdquo; for a list item.
            </p>
            {errors.body && <p className="mt-2 font-sans text-xs text-benhur-burgundy">{errors.body}</p>}
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 font-sans text-xs text-ink-800">
            <input type="checkbox" name="published" className="h-4 w-4 accent-ink-950" checked={published} onChange={(e) => setPublished(e.target.checked)} />
            <span>Published — shown to clients, in the footer and at registration</span>
          </label>
          <div className="flex gap-3">
            <Button type="submit" variant="primary" disabled={!dirty || saving}>
              {saving ? 'Saving…' : 'Save Page'}
            </Button>
            <Button type="button" variant="outline" disabled={!dirty || saving} onClick={() => { setTitle(page.title); setBody(page.body); setPublished(page.published); }}>
              Discard Changes
            </Button>
          </div>
        </form>

        <section aria-label="Preview" className="border border-sand-200 bg-ivory-50 p-6 sm:p-8">
          <p className="editorial-eyebrow">Preview</p>
          <h2 className="mt-2 font-serif text-3xl text-ink-950">{title || 'Untitled'}</h2>
          <div className="mt-6 border-t border-sand-200 pt-6">
            {body.trim() ? <PolicyText body={body} /> : <p className="font-sans text-xs text-ink-500">Nothing written yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

import { router, usePage } from '@inertiajs/react';
import { AlertCircle, ArrowDown, ArrowUp, Check, ExternalLink, Eye, EyeOff, ImageUp, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/common/Button';
import { uploadImage } from '@/lib/uploadImage';
import { useProductStore } from '@/stores/productStore';
import type { HomepageConfig, HomepageSectionKey } from '@/types';
import { formatDateTime } from '@/utils/format';

type PanelKey = HomepageSectionKey | 'announcementBar';
type Errors = Record<string, string>;

const SECTION_HINTS: Record<HomepageSectionKey, string> = {
  hero: 'Full-bleed opening image, headline and two calls to action.',
  brandIntro: 'A short house statement beneath the hero.',
  featuredFragrances: 'Curated shelf — falls back to fragrances flagged Featured.',
  newArrivals: 'Curated shelf — falls back to fragrances flagged New Arrival.',
  bestsellers: 'Curated shelf — falls back to fragrances flagged Bestseller.',
  collectionShowcase: 'Published collections, in collection order (managed under Collections).',
  editorialCampaign: 'Seasonal campaign banner with image and call to action.',
  cataloguePreview: 'A preview of the full fragrance catalogue (automatic).',
  brandPhilosophy: 'The pillars of the house.',
  newsletter: 'Private Salon newsletter invitation (automatic).',
};

const SHELF_KEYS: Partial<Record<HomepageSectionKey, 'featuredProductIds' | 'newArrivalProductIds' | 'bestsellerProductIds'>> = {
  featuredFragrances: 'featuredProductIds',
  newArrivals: 'newArrivalProductIds',
  bestsellers: 'bestsellerProductIds',
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

interface Revision {
  id: string;
  publishedAt: string | null;
  publishedBy: string | null;
  label: string | null;
}

/** Homepage Editorial Studio — edits the `settings.homepage` document rendered by the storefront. */
export function AdminHomepageStudioPage({ homepageDocument, revisions = [] }: { homepageDocument: HomepageConfig; revisions?: Revision[] }) {
  const loadedRevision = usePage().props.loadedRevision as { id: string; document: HomepageConfig } | null | undefined;
  const [loadedFrom, setLoadedFrom] = useState<string | null>(null);
  const products = useProductStore((s) => s.products);
  const published = useMemo(() => products.filter((p) => p.status === 'published'), [products]);

  const [doc, setDoc] = useState<HomepageConfig>(() => clone(homepageDocument));
  const [active, setActive] = useState<PanelKey>('hero');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Re-sync only when the published document's content changes — not on the
  // redirect after a refused publish, which would wipe the edits in progress.
  const serverJson = JSON.stringify(homepageDocument);
  useEffect(() => {
    setDoc(clone(homepageDocument));
    setLoadedFrom(null);
  }, [serverJson]);

  // An older version requested from the history panel: put it in the editor (not yet published).
  useEffect(() => {
    if (!loadedRevision) return;
    setDoc(clone(loadedRevision.document));
    setErrors({});
    setLoadedFrom(loadedRevision.id);
    setNotice({ tone: 'success', text: 'An earlier version is in the editor. Review it, then Publish to restore it — or Discard.' });
  }, [loadedRevision?.id]);

  const loadRevision = (id: string) =>
    router.reload({ only: ['loadedRevision'], data: { revision: id } });

  const dirty = JSON.stringify(doc) !== JSON.stringify(homepageDocument);
  const sections = [...doc.sections].sort((a, b) => a.order - b.order);

  const patch = <K extends keyof HomepageConfig>(key: K, value: Partial<HomepageConfig[K]>) =>
    setDoc((d) => ({ ...d, [key]: { ...(d[key] as object), ...(value as object) } }) as HomepageConfig);

  const move = (id: HomepageSectionKey, dir: -1 | 1) => {
    const ordered = [...sections];
    const i = ordered.findIndex((s) => s.id === id);
    const j = i + dir;
    if (j < 0 || j >= ordered.length) return;
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    setDoc((d) => ({ ...d, sections: ordered.map((s, idx) => ({ ...s, order: idx + 1 })) }));
  };

  const toggle = (id: HomepageSectionKey) =>
    setDoc((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)) }));

  const publish = () => {
    setSaving(true);
    setNotice(null);
    setErrors({});
    router.put('/admin/homepage', doc as unknown as Record<string, never>, {
      preserveScroll: true,
      onSuccess: () => setNotice({ tone: 'success', text: 'Homepage published. The storefront now shows these changes.' }),
      onError: (e) => {
        setErrors(e);
        setNotice({ tone: 'error', text: `Please review ${Object.keys(e).length} field${Object.keys(e).length === 1 ? '' : 's'} before publishing.` });
        const first = Object.keys(e)[0] ?? '';
        const panel = first.split('.')[0];
        if (panel === 'sections') return;
        const shelf = Object.entries(SHELF_KEYS).find(([, v]) => v === panel)?.[0];
        setActive((shelf ?? panel) as PanelKey);
      },
      onFinish: () => setSaving(false),
    });
  };

  const sectionHasError = (key: PanelKey) => {
    const prefix = SHELF_KEYS[key as HomepageSectionKey] ?? key;
    return Object.keys(errors).some((e) => e.startsWith(`${prefix}.`) || e === prefix);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand-200 pb-6">
        <div>
          <p className="editorial-eyebrow">Configuration</p>
          <h1 className="mt-1 font-serif text-4xl text-ink-950">Homepage Editorial Studio</h1>
          <p className="mt-2 max-w-2xl font-sans text-xs text-ink-500">
            Compose the Maison’s front window: reorder and hide sections, refine copy and imagery, and curate the fragrance shelves. Nothing changes on the storefront until you publish.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/" target="_blank" rel="noreferrer">
            <Button type="button" variant="ghost" size="sm"><ExternalLink className="h-3.5 w-3.5" /> View Storefront</Button>
          </a>
          <Button type="button" variant="outline" size="sm" disabled={!dirty || saving} onClick={() => { setDoc(clone(homepageDocument)); setErrors({}); setNotice(null); setLoadedFrom(null); }}>
            Discard
          </Button>
          <Button type="button" variant="primary" size="sm" disabled={!dirty || saving} onClick={publish}>
            {saving ? 'Publishing…' : 'Publish Homepage'}
          </Button>
        </div>
      </div>

      {notice && (
        <div className={`flex items-center gap-2 border px-4 py-3 font-sans text-xs ${notice.tone === 'error' ? 'border-maison-burgundy/30 bg-maison-burgundy/5 text-maison-burgundy' : 'border-maison-emerald/30 bg-maison-emerald/10 text-maison-emerald'}`}>
          {notice.tone === 'error' ? <AlertCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          <span>{notice.text}</span>
        </div>
      )}
      {errors.sections && <p className="font-sans text-xs text-maison-burgundy">{errors.sections}</p>}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Section rail */}
        <aside className="lg:col-span-4">
          <p className="editorial-eyebrow">Page Composition</p>
          <button type="button" onClick={() => setActive('announcementBar')}
            className={`mt-3 flex w-full items-center justify-between border px-4 py-3 text-left transition-colors ${active === 'announcementBar' ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100 hover:border-ink-400'}`}>
            <span className="font-sans text-xs text-ink-950">Announcement Bar{sectionHasError('announcementBar') && <span className="ml-2 text-maison-burgundy">•</span>}</span>
            <span className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">{doc.announcementBar.enabled ? 'Shown' : 'Hidden'}</span>
          </button>
          <ol className="mt-3 space-y-2">
            {sections.map((s, i) => (
              <li key={s.id} className={`flex items-center gap-2 border px-3 py-2.5 transition-colors ${active === s.id ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100'} ${s.enabled ? '' : 'opacity-60'}`}>
                <span className="w-5 font-serif text-lg text-gold-600">{i + 1}</span>
                <button type="button" onClick={() => setActive(s.id)} className="flex-1 text-left font-sans text-xs text-ink-950">
                  {s.label}{sectionHasError(s.id) && <span className="ml-2 text-maison-burgundy">•</span>}
                </button>
                <IconButton label={`Move ${s.label} up`} disabled={i === 0} onClick={() => move(s.id, -1)}><ArrowUp className="h-3.5 w-3.5" /></IconButton>
                <IconButton label={`Move ${s.label} down`} disabled={i === sections.length - 1} onClick={() => move(s.id, 1)}><ArrowDown className="h-3.5 w-3.5" /></IconButton>
                <IconButton label={s.enabled ? `Hide ${s.label}` : `Show ${s.label}`} onClick={() => toggle(s.id)}>
                  {s.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </IconButton>
              </li>
            ))}
          </ol>

          <div className="mt-8">
            <p className="editorial-eyebrow">Revision History</p>
            {revisions.length === 0 ? (
              <p className="mt-3 font-sans text-[11px] text-ink-500">Each publish is kept here (last 50), so it can be undone.</p>
            ) : (
              <ol aria-label="Published versions" className="mt-3 divide-y divide-sand-200 border border-sand-200 bg-ivory-100">
                {revisions.map((r, i) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5 font-sans text-xs">
                    <span>
                      <span className="text-ink-950">{r.publishedAt ? formatDateTime(r.publishedAt) : '—'}</span>
                      <span className="block text-[11px] text-ink-500">
                        {i === 0 ? 'Live · ' : ''}{r.label ?? (r.publishedBy ? `by ${r.publishedBy}` : '')}
                        {loadedFrom === r.id ? ' · in the editor' : ''}
                      </span>
                    </span>
                    {i > 0 && (
                      <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => loadRevision(r.id)}>
                        Load into editor
                      </Button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>

        {/* Editor */}
        <section className="border border-sand-200 bg-ivory-100 p-6 sm:p-8 lg:col-span-8">
          {active === 'announcementBar' ? (
            <Panel title="Announcement Bar" hint="The slim band above the navigation.">
              <Check2 label="Show the announcement bar" checked={doc.announcementBar.enabled} onChange={(v) => patch('announcementBar', { enabled: v })} />
              <Field label="Message" name="announcementBar.text" value={doc.announcementBar.text} max={160} errors={errors} onChange={(v) => patch('announcementBar', { text: v })} />
              <Pair>
                <Field label="Link label" name="announcementBar.linkLabel" value={doc.announcementBar.linkLabel} max={40} errors={errors} onChange={(v) => patch('announcementBar', { linkLabel: v })} />
                <Field label="Link" name="announcementBar.linkHref" value={doc.announcementBar.linkHref} errors={errors} placeholder="/fragrances" onChange={(v) => patch('announcementBar', { linkHref: v })} />
              </Pair>
            </Panel>
          ) : (
            <SectionEditor
              id={active}
              doc={doc}
              errors={errors}
              published={published}
              patch={patch}
              setDoc={setDoc}
              onLabel={(label) => setDoc((d) => ({ ...d, sections: d.sections.map((s) => (s.id === active ? { ...s, label } : s)) }))}
            />
          )}
        </section>
      </div>
    </div>
  );
}

interface SectionEditorProps {
  id: HomepageSectionKey;
  doc: HomepageConfig;
  errors: Errors;
  published: { id: string; name: string; mainImage: string; collectionName: string }[];
  patch: <K extends keyof HomepageConfig>(key: K, value: Partial<HomepageConfig[K]>) => void;
  setDoc: React.Dispatch<React.SetStateAction<HomepageConfig>>;
  onLabel: (label: string) => void;
}

function SectionEditor({ id, doc, errors, published, patch, setDoc, onLabel }: SectionEditorProps) {
  const section = doc.sections.find((s) => s.id === id)!;
  const index = doc.sections.findIndex((s) => s.id === id);
  const shelfKey = SHELF_KEYS[id];

  return (
    <Panel title={section.label} hint={SECTION_HINTS[id]}>
      <Field label="Section name (atelier only)" name={`sections.${index}.label`} value={section.label} max={80} errors={errors} onChange={onLabel} />

      {id === 'hero' && (
        <>
          <Field label="Eyebrow" name="hero.eyebrow" value={doc.hero.eyebrow} max={80} errors={errors} onChange={(v) => patch('hero', { eyebrow: v })} />
          <Field label="Headline" name="hero.heading" value={doc.hero.heading} max={120} errors={errors} onChange={(v) => patch('hero', { heading: v })} />
          <Field label="Description" name="hero.description" value={doc.hero.description} max={400} multiline errors={errors} onChange={(v) => patch('hero', { description: v })} />
          <Pair>
            <Field label="Primary call to action" name="hero.ctaLabel" value={doc.hero.ctaLabel} max={40} errors={errors} onChange={(v) => patch('hero', { ctaLabel: v })} />
            <Field label="Primary link" name="hero.ctaHref" value={doc.hero.ctaHref} errors={errors} placeholder="/fragrances" onChange={(v) => patch('hero', { ctaHref: v })} />
            <Field label="Secondary call to action" name="hero.secondaryCtaLabel" value={doc.hero.secondaryCtaLabel} max={40} errors={errors} onChange={(v) => patch('hero', { secondaryCtaLabel: v })} />
            <Field label="Secondary link" name="hero.secondaryCtaHref" value={doc.hero.secondaryCtaHref} errors={errors} placeholder="/collections" onChange={(v) => patch('hero', { secondaryCtaHref: v })} />
          </Pair>
          <Pair>
            <ImageField label="Desktop image" name="hero.desktopImage" value={doc.hero.desktopImage} errors={errors} onChange={(v) => patch('hero', { desktopImage: v })} />
            <ImageField label="Mobile image" name="hero.mobileImage" value={doc.hero.mobileImage} errors={errors} onChange={(v) => patch('hero', { mobileImage: v })} />
          </Pair>
        </>
      )}

      {id === 'brandIntro' && (
        <>
          <Field label="Eyebrow" name="brandIntro.eyebrow" value={doc.brandIntro.eyebrow} max={80} errors={errors} onChange={(v) => patch('brandIntro', { eyebrow: v })} />
          <Field label="Heading" name="brandIntro.heading" value={doc.brandIntro.heading} max={120} errors={errors} onChange={(v) => patch('brandIntro', { heading: v })} />
          <Field label="Statement" name="brandIntro.body" value={doc.brandIntro.body} max={1200} multiline errors={errors} onChange={(v) => patch('brandIntro', { body: v })} />
        </>
      )}

      {id === 'editorialCampaign' && (
        <>
          <Field label="Eyebrow" name="editorialCampaign.eyebrow" value={doc.editorialCampaign.eyebrow} max={80} errors={errors} onChange={(v) => patch('editorialCampaign', { eyebrow: v })} />
          <Field label="Heading" name="editorialCampaign.heading" value={doc.editorialCampaign.heading} max={120} errors={errors} onChange={(v) => patch('editorialCampaign', { heading: v })} />
          <Field label="Description" name="editorialCampaign.description" value={doc.editorialCampaign.description} max={400} multiline errors={errors} onChange={(v) => patch('editorialCampaign', { description: v })} />
          <Pair>
            <Field label="Call to action" name="editorialCampaign.ctaLabel" value={doc.editorialCampaign.ctaLabel} max={40} errors={errors} onChange={(v) => patch('editorialCampaign', { ctaLabel: v })} />
            <Field label="Link" name="editorialCampaign.ctaHref" value={doc.editorialCampaign.ctaHref} errors={errors} placeholder="/collections/oud-souverain" onChange={(v) => patch('editorialCampaign', { ctaHref: v })} />
          </Pair>
          <ImageField label="Campaign image" name="editorialCampaign.image" value={doc.editorialCampaign.image} errors={errors} onChange={(v) => patch('editorialCampaign', { image: v })} />
        </>
      )}

      {id === 'brandPhilosophy' && (
        <>
          <Field label="Eyebrow" name="brandPhilosophy.eyebrow" value={doc.brandPhilosophy.eyebrow} max={80} errors={errors} onChange={(v) => patch('brandPhilosophy', { eyebrow: v })} />
          <Field label="Heading" name="brandPhilosophy.heading" value={doc.brandPhilosophy.heading} max={120} errors={errors} onChange={(v) => patch('brandPhilosophy', { heading: v })} />
          {errors['brandPhilosophy.pillars'] && <p className="font-sans text-xs text-maison-burgundy">{errors['brandPhilosophy.pillars']}</p>}
          {doc.brandPhilosophy.pillars.map((pillar, i) => (
            <div key={i} className="space-y-3 border border-sand-200 bg-ivory-50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">Pillar {i + 1}</span>
                <IconButton label={`Remove pillar ${i + 1}`} disabled={doc.brandPhilosophy.pillars.length <= 1}
                  onClick={() => patch('brandPhilosophy', { pillars: doc.brandPhilosophy.pillars.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </div>
              <Field label="Title" name={`brandPhilosophy.pillars.${i}.title`} value={pillar.title} max={80} errors={errors}
                onChange={(v) => patch('brandPhilosophy', { pillars: doc.brandPhilosophy.pillars.map((p, j) => (j === i ? { ...p, title: v } : p)) })} />
              <Field label="Description" name={`brandPhilosophy.pillars.${i}.description`} value={pillar.description} max={400} multiline errors={errors}
                onChange={(v) => patch('brandPhilosophy', { pillars: doc.brandPhilosophy.pillars.map((p, j) => (j === i ? { ...p, description: v } : p)) })} />
            </div>
          ))}
          {doc.brandPhilosophy.pillars.length < 6 && (
            <Button type="button" variant="outline" size="sm" onClick={() => patch('brandPhilosophy', { pillars: [...doc.brandPhilosophy.pillars, { title: '', description: '' }] })}>
              <Plus className="h-3.5 w-3.5" /> Add Pillar
            </Button>
          )}
        </>
      )}

      {shelfKey && (
        <ShelfEditor
          ids={doc[shelfKey]}
          published={published}
          errors={errors}
          errorPrefix={shelfKey}
          onChange={(ids) => setDoc((d) => ({ ...d, [shelfKey]: ids }))}
        />
      )}

      {(id === 'collectionShowcase' || id === 'cataloguePreview' || id === 'newsletter') && (
        <p className="border border-sand-200 bg-ivory-50 p-4 font-sans text-xs text-ink-600">
          This section is composed automatically from live catalogue data. You can rename, reorder or hide it here.
        </p>
      )}
    </Panel>
  );
}

function ShelfEditor({ ids, published, errors, errorPrefix, onChange }: {
  ids: string[];
  published: SectionEditorProps['published'];
  errors: Errors;
  errorPrefix: string;
  onChange: (ids: string[]) => void;
}) {
  const byId = new Map(published.map((p) => [p.id, p]));
  const available = published.filter((p) => !ids.includes(p.id));
  const shelfErrors = Object.entries(errors).filter(([k]) => k.startsWith(errorPrefix)).map(([, v]) => v);
  return (
    <div className="space-y-3">
      <p className="font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">Curated fragrances ({ids.length}/12)</p>
      {shelfErrors.length > 0 && <p className="font-sans text-xs text-maison-burgundy">{shelfErrors[0]}</p>}
      {ids.length === 0 && <p className="font-sans text-xs text-ink-500">No curation — the shelf shows up to four fragrances carrying the matching flag.</p>}
      <ol className="space-y-2">
        {ids.map((id, i) => {
          const p = byId.get(id);
          return (
            <li key={id} className="flex items-center gap-3 border border-sand-200 bg-ivory-50 px-3 py-2">
              <div className="h-12 w-10 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">{p?.mainImage && <img src={p.mainImage} alt="" className="h-full w-full object-cover" />}</div>
              <div className="flex-1 font-sans text-xs">
                <p className="text-ink-950">{p?.name ?? `Unavailable fragrance #${id}`}</p>
                <p className="text-ink-500">{p ? p.collectionName : 'No longer published — remove before publishing'}</p>
              </div>
              <IconButton label="Move up" disabled={i === 0} onClick={() => { const n = [...ids]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}><ArrowUp className="h-3.5 w-3.5" /></IconButton>
              <IconButton label="Move down" disabled={i === ids.length - 1} onClick={() => { const n = [...ids]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; onChange(n); }}><ArrowDown className="h-3.5 w-3.5" /></IconButton>
              <IconButton label="Remove from shelf" onClick={() => onChange(ids.filter((x) => x !== id))}><X className="h-3.5 w-3.5" /></IconButton>
            </li>
          );
        })}
      </ol>
      {available.length > 0 && ids.length < 12 && (
        <select aria-label="Add a fragrance to this shelf" value="" onChange={(e) => e.target.value && onChange([...ids, e.target.value])}
          className="w-full border border-sand-200 bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 focus:border-ink-950 focus:outline-none">
          <option value="">Add a fragrance…</option>
          {available.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.collectionName}</option>)}
        </select>
      )}
    </div>
  );
}

function Panel({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="border-b border-sand-200 pb-4">
        <h2 className="font-serif text-3xl text-ink-950">{title}</h2>
        <p className="mt-1 font-sans text-xs text-ink-500">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function Pair({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>;
}

function Field({ label, name, value, onChange, errors, max, multiline, placeholder }: {
  label: string; name: string; value: string; onChange: (v: string) => void; errors: Errors; max?: number; multiline?: boolean; placeholder?: string;
}) {
  const error = errors[name];
  const cls = `w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${error ? 'border-maison-burgundy' : 'border-sand-200'}`;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 flex justify-between font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
        <span>{label}</span>
        {max && <span className="font-normal normal-case tracking-normal text-ink-500">{(value ?? '').length}/{max}</span>}
      </label>
      {multiline ? (
        <textarea id={name} name={name} rows={3} maxLength={max} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cls} />
      ) : (
        <input id={name} name={name} maxLength={max} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cls} />
      )}
      {error && <p className="mt-1 font-sans text-xs text-maison-burgundy">{error}</p>}
    </div>
  );
}

function ImageField({ label, name, value, onChange, errors }: { label: string; name: string; value: string; onChange: (v: string) => void; errors: Errors }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const error = errors[name] ?? uploadError;
  return (
    <div>
      <p className="mb-1.5 font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">{label}</p>
      <div className="aspect-[4/3] overflow-hidden border border-sand-200 bg-ivory-200">
        {value ? <img src={value} alt={label} className="h-full w-full object-cover" /> : null}
      </div>
      <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-800 hover:text-gold-600">
        <ImageUp className="h-3.5 w-3.5" />
        {uploading ? 'Uploading…' : 'Replace image'}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading}
          aria-label={`Upload ${label}`}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setUploading(true);
            setUploadError(null);
            try {
              onChange(await uploadImage(file, 'homepage'));
            } catch (err) {
              setUploadError(err instanceof Error ? err.message : 'Upload failed.');
            } finally {
              setUploading(false);
            }
          }} />
      </label>
      <p className="mt-1 font-sans text-[11px] text-ink-500">JPEG, PNG or WebP · up to 8 MB · stored as WebP</p>
      {error && <p className="mt-1 font-sans text-xs text-maison-burgundy">{error}</p>}
    </div>
  );
}

function Check2({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 font-sans text-xs text-ink-800">
      <input type="checkbox" className="h-4 w-4 accent-ink-950" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className="p-1.5 text-ink-600 transition-colors hover:text-ink-950 disabled:opacity-30">
      {children}
    </button>
  );
}

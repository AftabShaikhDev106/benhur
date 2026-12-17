import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Check,
  Eye,
  ImagePlus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { router } from '@inertiajs/react';
import { applyServerErrors } from '@/lib/forms';
import { useNavigate } from '@/lib/navigation';
import { uploadImage } from '@/lib/uploadImage';
import { useFlashFeedback } from '@/lib/useFlashFeedback';
import { z } from 'zod';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/Select';
import { useProductStore } from '@/stores/productStore';
import type { Collection, ProductStatus } from '@/types';
import {
  ACCENT_TONE_PRESETS,
  getNextCollectionSortOrder,
  isCollectionSlugUnique,
} from '@/utils/adminCollections';
import {
  STUDIO_IMAGE_PRESETS,
  validateImageFile,
} from '@/utils/adminProducts';
import { getLowestProductPrice } from '@/utils/catalogue';
import { formatPrice, slugify } from '@/utils/format';

const collectionFormSchema = z.object({
  name: z.string().trim().min(2, 'Collection name is required (min 2 characters).'),
  slug: z
    .string()
    .trim()
    .min(2, 'URL slug is required.')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.'),
  subtitle: z.string().trim(),
  description: z.string().trim(),
  editorialStory: z.string().trim(),
  heroImage: z.string().trim(),
  accentTone: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Enter a valid 6-digit hex color (e.g. #9E7B4F).'),
  featured: z.boolean(),
  sortOrder: z.coerce
    .number({ invalid_type_error: 'Display order must be a number.' })
    .int('Display order must be a whole number.')
    .min(1, 'Display order must be 1 or greater.'),
});

type CollectionFormValues = z.infer<typeof collectionFormSchema>;

interface CollectionEditorFormProps {
  mode: 'create' | 'edit';
  initialCollection?: Collection;
}

export function CollectionEditorForm({ mode, initialCollection }: CollectionEditorFormProps) {
  const navigate = useNavigate();
  const { collections, products } = useProductStore();
  const flash = useFlashFeedback();
  const [isSaving, setIsSaving] = useState(false);

  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === 'edit');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [selectedPresetPath, setSelectedPresetPath] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  // Laravel reports the outcome of the last save as a flash message.
  const shownFeedback = saveFeedback ?? (flash.tone === 'success' ? flash.message : null);

  // Product assignment state
  const initialAssignedIds = useMemo(() => {
    if (!initialCollection) return [] as string[];
    return products
      .filter((p) => p.collectionId === initialCollection.id)
      .map((p) => p.id);
  }, [initialCollection?.id, products]);

  const [assignedIds, setAssignedIds] = useState<string[]>(initialAssignedIds);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<'all' | ProductStatus>('all');
  const [assignmentsDirty, setAssignmentsDirty] = useState(false);

  const submitStatusRef = useRef<ProductStatus>(initialCollection?.status ?? 'draft');

  useEffect(() => {
    setAssignedIds(initialAssignedIds);
    setAssignmentsDirty(false);
  }, [initialCollection?.id]);

  const schemaWithValidation = useMemo(() => {
    return collectionFormSchema.superRefine((data, ctx) => {
      if (!isCollectionSlugUnique(collections, data.slug, initialCollection?.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['slug'],
          message: 'This collection slug is already in use.',
        });
      }

      if (submitStatusRef.current === 'published') {
        if (data.subtitle.trim().length < 3) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['subtitle'],
            message: 'Editorial subtitle is required to publish.',
          });
        }
        if (data.description.trim().length < 15) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['description'],
            message: 'Collection description (min 15 characters) is required to publish.',
          });
        }
        if (data.editorialStory.trim().length < 20) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['editorialStory'],
            message: 'Editorial story (min 20 characters) is required to publish.',
          });
        }
        if (!data.heroImage.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['heroImage'],
            message: 'Cover image is required before publishing to storefront.',
          });
        }
      }
    });
  }, [collections, initialCollection?.id]);

  const defaultValues: CollectionFormValues = useMemo(
    () => ({
      name: initialCollection?.name ?? '',
      slug: initialCollection?.slug ?? '',
      subtitle: initialCollection?.subtitle ?? '',
      description: initialCollection?.description ?? '',
      editorialStory: initialCollection?.editorialStory ?? '',
      heroImage: initialCollection?.heroImage ?? '',
      accentTone: initialCollection?.accentTone ?? '#9E7B4F',
      featured: initialCollection?.featured ?? false,
      sortOrder: initialCollection?.sortOrder ?? getNextCollectionSortOrder(collections),
    }),
    [initialCollection, collections],
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<CollectionFormValues>({
    resolver: zodResolver(schemaWithValidation),
    defaultValues,
    mode: 'onBlur',
  });

  const watchedName = watch('name');
  const watchedHeroImage = watch('heroImage');
  const watchedAccentTone = watch('accentTone');
  const hasUnsavedChanges = isDirty || assignmentsDirty;

  useEffect(() => {
    if (!slugManuallyEdited) {
      setValue('slug', slugify(watchedName || ''), { shouldValidate: false });
    }
  }, [watchedName, slugManuallyEdited, setValue]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const assignedSet = useMemo(() => new Set(assignedIds), [assignedIds]);

  const assignedProducts = useMemo(
    () => products.filter((p) => assignedSet.has(p.id)),
    [products, assignedSet],
  );

  const filteredCandidateProducts = useMemo(() => {
    const query = assignmentSearch.trim().toLowerCase();
    return products.filter((product) => {
      if (assignmentStatusFilter !== 'all' && product.status !== assignmentStatusFilter) {
        return false;
      }
      if (query) {
        const text = `${product.name} ${product.sku} ${product.collectionName}`.toLowerCase();
        if (!text.includes(query)) return false;
      }
      return true;
    });
  }, [products, assignmentSearch, assignmentStatusFilter]);

  const toggleProductAssignment = (productId: string) => {
    setAssignmentsDirty(true);
    setAssignedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleCoverUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageError(null);
    setIsProcessingImage(true);
    try {
      const file = files[0];
      const check = validateImageFile(file);
      if (!check.valid) {
        setImageError(check.error ?? 'Invalid image file.');
        return;
      }
      const uploadedUrl = await uploadImage(file, 'collections');
      setValue('heroImage', uploadedUrl, { shouldDirty: true, shouldValidate: true });
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Unable to process cover image.',
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleApplyUrl = () => {
    setImageError(null);
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    const valid =
      trimmed.startsWith('/images/') ||
      trimmed.startsWith('/storage/') ||
      trimmed.startsWith('https://');
    if (!valid) {
      setImageError('Enter a valid /images/… or /storage/… path, or an https:// URL.');
      return;
    }
    setValue('heroImage', trimmed, { shouldDirty: true, shouldValidate: true });
    setImageUrlInput('');
  };

  const handleApplyPreset = () => {
    if (!selectedPresetPath) return;
    setImageError(null);
    setValue('heroImage', selectedPresetPath, { shouldDirty: true, shouldValidate: true });
    setSelectedPresetPath('');
  };

  const handleCancelNavigation = (path: string) => {
    if (
      hasUnsavedChanges &&
      !window.confirm(
        'You have unsaved collection changes. Leave without saving?',
      )
    ) {
      return;
    }
    navigate(path);
  };

  const persistCollection = (values: CollectionFormValues, targetStatus: ProductStatus) => {
    const uniqueAssignedIds = Array.from(new Set(assignedIds));
    const payload: Omit<Collection, 'id' | 'updatedAt'> = {
      name: values.name.trim(),
      slug: values.slug.trim().toLowerCase(),
      subtitle: values.subtitle.trim(),
      description: values.description.trim(),
      editorialStory: values.editorialStory.trim(),
      heroImage: values.heroImage.trim(),
      accentTone: values.accentTone.trim(),
      featured: values.featured,
      sortOrder: Number(values.sortOrder),
      status: targetStatus,
    };

    setSaveFeedback(null);
    setImageError(null);
    const body = { ...payload, assignedProductIds: uniqueAssignedIds };
    const options = {
      preserveScroll: true,
      onStart: () => setIsSaving(true),
      onFinish: () => setIsSaving(false),
      onSuccess: () => {
        if (mode === 'edit') {
          reset(values);
          setAssignmentsDirty(false);
        }
      },
      onError: (serverErrors: Record<string, string>) => {
        const rest = applyServerErrors(serverErrors, setError, [
          'name',
          'slug',
          'subtitle',
          'description',
          'editorialStory',
          'heroImage',
          'accentTone',
          'featured',
          'sortOrder',
        ]);
        setImageError(rest[0] ?? 'Please review the highlighted fields — the atelier could not save this collection.');
      },
    };

    if (mode === 'create') {
      router.post('/admin/collections', body, options);
    } else if (initialCollection) {
      router.put(`/admin/collections/${initialCollection.id}`, body, options);
    }
  };

  const handleActionSubmit = (status: ProductStatus) => {
    submitStatusRef.current = status;
    void handleSubmit((values) => persistCollection(values, status))();
  };

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-8" noValidate>
      {/* Top Action Strip */}
      <div className="flex flex-col gap-4 border-b border-sand-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              {mode === 'create' ? 'New Olfactory Universe' : 'Edit Collection'}
            </p>
            {initialCollection && (
              <Badge variant={initialCollection.status === 'published' ? 'emerald' : 'neutral'}>
                {initialCollection.status === 'published' ? 'Published' : 'Draft'}
              </Badge>
            )}
            {hasUnsavedChanges && <Badge variant="gold">Unsaved Changes</Badge>}
          </div>
          <h1 className="mt-1 font-display text-3xl font-light tracking-tight text-ink-950 sm:text-4xl">
            {mode === 'create'
              ? 'Compose Collection'
              : initialCollection?.name || 'Edit Collection'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleCancelNavigation('/admin/collections')}
          >
            Back to Collections
          </Button>
          {mode === 'edit' && initialCollection && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleCancelNavigation(`/admin/collections/${initialCollection.id}`)}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isSaving}
              onClick={() => handleActionSubmit('draft')}
          >
            Save Draft
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isSaving}
              onClick={() => handleActionSubmit('published')}
          >
            <Check className="h-3.5 w-3.5" />
            Publish Collection
          </Button>
        </div>
      </div>

      {/* Save Feedback */}
      {shownFeedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-maison-emerald/35 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-ink-950"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-maison-emerald" />
            <span>{shownFeedback}</span>
          </div>
          {initialCollection && (
            <button
              type="button"
              onClick={() => handleCancelNavigation(`/admin/collections/${initialCollection.id}`)}
              className="font-sans text-[10px] uppercase tracking-editorial text-ink-950 underline"
            >
              Open Admin Preview
            </button>
          )}
        </div>
      )}

      {Object.keys(errors).length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-maison-burgundy/40 bg-maison-burgundy/10 px-4 py-3 font-sans text-xs text-maison-burgundy"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="font-medium">
            Please resolve the highlighted collection fields before saving.
          </p>
        </div>
      )}

      {/* SECTION I: BASIC INFORMATION */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section I
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Basic Information &amp; Narrative
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Input
            label="Collection Name *"
            placeholder="e.g. Nuit de Velours"
            error={errors.name?.message}
            {...register('name')}
          />

          <div>
            <Input
              label="Unique URL Slug *"
              placeholder="e.g. nuit-de-velours"
              error={errors.slug?.message}
              helperText="Storefront URL: /collections/:slug"
              {...register('slug', {
                onChange: () => setSlugManuallyEdited(true),
              })}
            />
            {slugManuallyEdited && (
              <button
                type="button"
                onClick={() => {
                  setSlugManuallyEdited(false);
                  setValue('slug', slugify(watchedName || ''), { shouldDirty: true });
                }}
                className="mt-1 font-sans text-[10px] uppercase tracking-editorial text-gold-600 underline"
              >
                Auto-sync from collection name
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-5">
          <Input
            label="Editorial Subtitle *"
            placeholder="e.g. High Perfumery · Rare Woods & Resins"
            error={errors.subtitle?.message}
            {...register('subtitle')}
          />

          <div>
            <label
              htmlFor="collection-description"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Short Description *
            </label>
            <textarea
              id="collection-description"
              rows={3}
              placeholder="Summary shown on collection directory cards and showcase banners..."
              className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${
                errors.description ? 'border-maison-burgundy' : 'border-sand-200'
              }`}
              {...register('description')}
            />
            {errors.description && (
              <p className="mt-1 font-sans text-xs text-maison-burgundy">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="collection-story"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Perfumer’s Editorial Story *
            </label>
            <textarea
              id="collection-story"
              rows={4}
              placeholder="Long-form inspiration and craftsmanship notes for the collection page..."
              className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${
                errors.editorialStory ? 'border-maison-burgundy' : 'border-sand-200'
              }`}
              {...register('editorialStory')}
            />
            {errors.editorialStory && (
              <p className="mt-1 font-sans text-xs text-maison-burgundy">
                {errors.editorialStory.message}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* SECTION II: COVER IMAGE & ACCENT */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section II
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Cover Visual &amp; House Accent
          </h2>
        </div>

        <div className="mb-5 border border-sand-200 bg-ivory-200/50 px-4 py-3 font-sans text-[11px] leading-relaxed text-ink-700">
          <span className="font-medium uppercase tracking-editorial text-ink-950">
            Cover uploads:
          </span>{' '}
          JPG, PNG or WebP up to 8 MB (min. 200 px). Files are stored by the atelier server, resized to at most 2400 px and converted to WebP with metadata removed.
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            {watchedHeroImage ? (
              <div className="space-y-3">
                <div className="relative aspect-[16/10] w-full overflow-hidden border border-sand-200 bg-ivory-200">
                  <img
                    src={watchedHeroImage}
                    alt={`${watchedName || 'Collection'} cover preview`}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setValue('heroImage', '', { shouldDirty: true, shouldValidate: true })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Cover Image
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[16/10] flex-col items-center justify-center border border-dashed border-sand-300 bg-ivory-50 p-6 text-center">
                <p className="font-display text-lg text-ink-900">No cover image selected</p>
                <p className="mt-1 font-sans text-xs text-ink-500">
                  Upload a local photograph, select a studio asset, or paste a path.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <label
                htmlFor="collection-cover-upload"
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-sand-300 bg-ivory-50 p-4 text-center"
              >
                <Upload className="h-5 w-5 text-gold-600" />
                <span className="font-sans text-xs font-medium text-ink-900">
                  {isProcessingImage ? 'Compressing image...' : 'Upload Local Cover'}
                </span>
                <span className="font-sans text-[11px] text-ink-500">
                  JPG, PNG, WebP, AVIF · Max 2 MB
                </span>
                <input
                  id="collection-cover-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isProcessingImage}
                  onChange={(e) => {
                    void handleCoverUpload(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>

              <div className="flex flex-col justify-between border border-sand-200 bg-ivory-50 p-4">
                <Select
                  id="collection-studio-preset"
                  label="Studio Preset Visual"
                  value={selectedPresetPath}
                  onChange={(e) => setSelectedPresetPath(e.target.value)}
                >
                  <option value="">Choose maison asset...</option>
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.path} value={preset.path}>
                      {preset.label}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  disabled={!selectedPresetPath}
                  onClick={handleApplyPreset}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Apply Preset
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  id="collection-image-url"
                  label="Or Image Path / URL"
                  placeholder="/images/collection-jardin-grasse.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={!imageUrlInput.trim()}
                onClick={handleApplyUrl}
              >
                Use URL
              </Button>
            </div>

            {(imageError || errors.heroImage?.message) && (
              <p className="font-sans text-xs text-maison-burgundy">
                {imageError || errors.heroImage?.message}
              </p>
            )}

            {/* Accent Tone */}
            <div className="border-t border-sand-200 pt-4">
              <div className="flex flex-wrap items-end gap-4">
                <div className="w-40">
                  <Input
                    label="Accent Tone (Hex)"
                    placeholder="#9E7B4F"
                    error={errors.accentTone?.message}
                    {...register('accentTone')}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  {ACCENT_TONE_PRESETS.map((tone) => (
                    <button
                      key={tone.hex}
                      type="button"
                      onClick={() =>
                        setValue('accentTone', tone.hex, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      title={tone.label}
                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-sans text-[10px] uppercase tracking-editorial transition-colors ${
                        watchedAccentTone?.toUpperCase() === tone.hex
                          ? 'border-ink-950 bg-ivory-200 text-ink-950'
                          : 'border-sand-200 bg-ivory-50 text-ink-700 hover:border-ink-950'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 border border-ink-950/20"
                        style={{ backgroundColor: tone.hex }}
                      />
                      {tone.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION III: PRODUCT ASSIGNMENT */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 flex flex-col gap-2 border-b border-sand-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              Section III
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
              Fragrance Assignment
            </h2>
            <p className="mt-1 font-sans text-xs text-ink-600">
              Select creations belonging to this collection. Existing fragrances are linked via collection ID without duplicating product records.
            </p>
          </div>
          <Badge variant="gold">{assignedProducts.length} Assigned</Badge>
        </div>

        {/* Selected Chips Summary */}
        {assignedProducts.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2 border border-sand-200 bg-ivory-200/40 p-3.5">
            {assignedProducts.map((prod) => (
              <span
                key={prod.id}
                className="inline-flex items-center gap-2 border border-sand-300 bg-ivory-50 px-3 py-1 font-sans text-xs text-ink-950"
              >
                <span>{prod.name}</span>
                {prod.status === 'draft' && (
                  <span className="font-sans text-[9px] uppercase tracking-editorial text-ink-500">
                    (Draft)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleProductAssignment(prod.id)}
                  aria-label={`Remove ${prod.name} from collection`}
                  className="text-ink-500 hover:text-maison-burgundy"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Filter Candidates */}
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="collection-product-search"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Filter Catalogue Fragrances
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                id="collection-product-search"
                type="search"
                value={assignmentSearch}
                onChange={(e) => setAssignmentSearch(e.target.value)}
                placeholder="Search fragrance name or SKU..."
                className="w-full border border-sand-200 bg-ivory-50 py-2.5 pl-9 pr-3.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
              />
            </div>
          </div>

          <Select
            id="collection-product-status-filter"
            label="Product Status"
            value={assignmentStatusFilter}
            onChange={(e) =>
              setAssignmentStatusFilter(e.target.value as 'all' | ProductStatus)
            }
          >
            <option value="all">All Statuses</option>
            <option value="published">Published Only</option>
            <option value="draft">Draft Only</option>
          </Select>
        </div>

        {/* Product Selection List */}
        {filteredCandidateProducts.length === 0 ? (
          <div className="border border-sand-200 bg-ivory-50 px-6 py-8 text-center font-sans text-xs text-ink-500">
            No fragrances match this filter.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredCandidateProducts.map((product) => {
              const isSelected = assignedSet.has(product.id);
              const belongsElsewhere =
                Boolean(product.collectionId) &&
                product.collectionId !== initialCollection?.id;
              const startingPrice = getLowestProductPrice(product);

              return (
                <label
                  key={product.id}
                  className={`flex cursor-pointer items-center gap-3 border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-ink-950 bg-ivory-200/70'
                      : 'border-sand-200 bg-ivory-50 hover:border-sand-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleProductAssignment(product.id)}
                    className="h-4 w-4 shrink-0 accent-ink-950"
                  />
                  <div className="h-12 w-10 shrink-0 overflow-hidden border border-sand-200 bg-ivory-100">
                    {product.mainImage ? (
                      <img
                        src={product.mainImage}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-display text-base font-medium text-ink-950">
                        {product.name}
                      </span>
                      <Badge variant={product.status === 'published' ? 'emerald' : 'neutral'}>
                        {product.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </div>
                    <p className="truncate font-sans text-[11px] text-ink-500">
                      {formatPrice(startingPrice, product.currency)} · {product.variants.length}{' '}
                      {product.variants.length === 1 ? 'size' : 'sizes'}
                      {belongsElsewhere && !isSelected
                        ? ` · Currently: ${product.collectionName}`
                        : isSelected && belongsElsewhere
                          ? ` · Reassigning from ${product.collectionName}`
                          : ''}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION IV: MERCHANDISING & PUBLICATION */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section IV
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Merchandising &amp; Hierarchy
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Display Order *"
            type="number"
            min={1}
            step="1"
            error={errors.sortOrder?.message}
            helperText="Lower numbers appear first on /collections and homepage showcase."
            {...register('sortOrder')}
          />

          <label className="flex cursor-pointer items-start gap-3 border border-sand-200 bg-ivory-50 p-4">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink-950"
              {...register('featured')}
            />
            <div>
              <span className="block font-sans text-xs font-medium text-ink-950">
                Feature on Collection Spotlight
              </span>
              <span className="block font-sans text-[11px] text-ink-500">
                Eligible for the lead editorial spotlight on /collections when published.
              </span>
            </div>
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-sand-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans text-xs text-ink-500">
            Draft collections remain hidden from /collections, mega-menu, homepage showcase, and /collections/:slug.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSaving}
              onClick={() => handleActionSubmit('draft')}
            >
              Save Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isSaving}
              onClick={() => handleActionSubmit('published')}
            >
              <Check className="h-3.5 w-3.5" />
              Publish Collection
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}

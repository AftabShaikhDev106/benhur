import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  ImagePlus,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { router } from '@inertiajs/react';
import type { Path } from 'react-hook-form';
import { useNavigate } from '@/lib/navigation';
import { uploadImage } from '@/lib/uploadImage';
import { useFlashFeedback } from '@/lib/useFlashFeedback';
import type { SharedProps } from '@/types/inertia';
import { z } from 'zod';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/Select';
import { settingsService } from '@/services/settingsService';
import { useProductStore } from '@/stores/productStore';
import type {
  Collection,
  FragranceAudience,
  FragranceConcentration,
  FragranceFamily,
  LongevityRating,
  Product,
  ProductStatus,
  SillageRating,
} from '@/types';
import {
  collectExternalSkus,
  isProductSlugUnique,
  LONGEVITY_OPTIONS,
  normalizeVolumeKey,
  SILLAGE_OPTIONS,
  STUDIO_IMAGE_PRESETS,
  validateImageFile,
} from '@/utils/adminProducts';
import {
  FRAGRANCE_AUDIENCES,
  FRAGRANCE_CONCENTRATIONS,
  FRAGRANCE_FAMILIES,
} from '@/utils/catalogue';
import { DEFAULT_CURRENCY, formatPrice, slugify } from '@/utils/format';

interface NoteTagsFieldProps {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  error?: string;
  testIdPrefix: string;
}

function NoteTagsField({
  label,
  values,
  onChange,
  placeholder,
  error,
  testIdPrefix,
}: NoteTagsFieldProps) {
  const [draftNote, setDraftNote] = useState('');

  const commitNote = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingLower = new Set(values.map((v) => v.toLowerCase()));
    const next = [...values];
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        next.push(part);
      }
    }
    onChange(next);
    setDraftNote('');
  };

  return (
    <div className="space-y-2">
      <label
        htmlFor={`${testIdPrefix}-input`}
        className="block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
      >
        {label}
      </label>

      <div className="flex gap-2">
        <input
          id={`${testIdPrefix}-input`}
          type="text"
          value={draftNote}
          onChange={(e) => setDraftNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commitNote(e.currentTarget.value);
            }
          }}
          onBlur={(e) => {
            if (e.currentTarget.value.trim()) commitNote(e.currentTarget.value);
          }}
          placeholder={placeholder}
          className={`w-full border bg-ivory-50 px-3.5 py-2 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${
            error ? 'border-maison-burgundy' : 'border-sand-200'
          }`}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => commitNote(draftNote)}
        >
          Add
        </Button>
      </div>

      {values.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {values.map((note) => (
            <span
              key={note}
              className="inline-flex items-center gap-1.5 border border-sand-200 bg-ivory-200/70 px-2.5 py-1 font-sans text-xs text-ink-900"
            >
              <span>{note}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== note))}
                aria-label={`Remove ${note}`}
                className="text-ink-500 hover:text-maison-burgundy"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="font-sans text-[11px] text-ink-400">No notes added yet.</p>
      )}

      {error && <p className="font-sans text-xs text-maison-burgundy">{error}</p>}
    </div>
  );
}

const variantSchema = z.object({
  id: z.string(),
  volume: z.string().trim().min(1, 'Volume is required (e.g. 50 ml).'),
  sku: z.string().trim().min(2, 'Variant SKU is required.'),
  price: z.coerce
    .number({ invalid_type_error: 'Enter a valid INR price.' })
    .positive('Price must be greater than ₹0.'),
  stock: z.coerce
    .number({ invalid_type_error: 'Enter a valid stock quantity.' })
    .int('Stock must be a whole number.')
    .min(0, 'Stock cannot be negative.'),
});

const baseFormSchema = z.object({
  name: z.string().trim().min(2, 'Fragrance name is required (min 2 characters).'),
  slug: z
    .string()
    .trim()
    .min(2, 'URL slug is required.')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.'),
  sku: z.string().trim().min(2, 'Parent SKU is required.'),
  brand: z.string().trim().min(2, 'Brand name is required.'),
  collectionId: z.string(),
  shortDescription: z.string().trim(),
  fullDescription: z.string().trim(),
  salePrice: z
    .union([
      z.literal(''),
      z.coerce
        .number({ invalid_type_error: 'Sale price must be numeric.' })
        .nonnegative('Sale price cannot be negative.'),
    ])
    .optional(),
  fragranceFamily: z.enum(FRAGRANCE_FAMILIES as [FragranceFamily, ...FragranceFamily[]]),
  audience: z.enum(FRAGRANCE_AUDIENCES as [FragranceAudience, ...FragranceAudience[]]),
  concentration: z.enum(
    FRAGRANCE_CONCENTRATIONS as [FragranceConcentration, ...FragranceConcentration[]],
  ),
  topNotes: z.array(z.string()),
  heartNotes: z.array(z.string()),
  baseNotes: z.array(z.string()),
  longevity: z.enum(LONGEVITY_OPTIONS as [LongevityRating, ...LongevityRating[]]),
  sillage: z.enum(SILLAGE_OPTIONS as [SillageRating, ...SillageRating[]]),
  variants: z.array(variantSchema),
  images: z.array(z.string().trim().min(1)),
  featured: z.boolean(),
  bestseller: z.boolean(),
  newArrival: z.boolean(),
});

type EditorFormValues = z.infer<typeof baseFormSchema>;

interface ProductEditorFormProps {
  mode: 'create' | 'edit';
  initialProduct?: Product;
}

/** Form values for a product as last returned by the server (or blank for a new fragrance). */
function buildEditorValues(
  initialProduct: Product | undefined,
  collections: Collection[],
): EditorFormValues {
  const defaultCollectionId = initialProduct?.collectionId ?? collections[0]?.id ?? '';
  const initialImages = initialProduct
    ? Array.from(
        new Set(
          [initialProduct.mainImage, ...initialProduct.additionalImages].filter((s) =>
            Boolean(s && s.trim()),
          ),
        ),
      )
    : [];

  return {
    name: initialProduct?.name ?? '',
    slug: initialProduct?.slug ?? '',
    sku: initialProduct?.sku ?? '',
    brand: initialProduct?.brand ?? 'MAISON BENHUR',
    collectionId: defaultCollectionId,
    shortDescription: initialProduct?.shortDescription ?? '',
    fullDescription: initialProduct?.fullDescription ?? '',
    salePrice: initialProduct?.salePrice ?? '',
    fragranceFamily: initialProduct?.fragranceFamily ?? FRAGRANCE_FAMILIES[0],
    audience: initialProduct?.audience ?? 'Unisex',
    concentration: initialProduct?.concentration ?? 'Eau de Parfum',
    topNotes: initialProduct?.topNotes ?? [],
    heartNotes: initialProduct?.heartNotes ?? [],
    baseNotes: initialProduct?.baseNotes ?? [],
    longevity: initialProduct?.longevity ?? 'Long-Lasting (8–10 hrs)',
    sillage: initialProduct?.sillage ?? 'Enveloping',
    variants:
      initialProduct?.variants && initialProduct.variants.length > 0
        ? initialProduct.variants.map((v) => ({ ...v }))
        : [
            {
              id: `var-${Date.now()}-0`,
              volume: '50 ml',
              sku: '',
              price: 12500,
              stock: 15,
            },
          ],
    images: initialImages,
    featured: initialProduct?.featured ?? false,
    bestseller: initialProduct?.bestseller ?? false,
    newArrival: initialProduct?.newArrival ?? false,
  };
}

export function ProductEditorForm({ mode, initialProduct }: ProductEditorFormProps) {
  const navigate = useNavigate();
  const { products, collections } = useProductStore();
  const flash = useFlashFeedback();
  const settings = useMemo(() => settingsService.get(), []);

  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === 'edit');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [selectedPresetPath, setSelectedPresetPath] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  // Laravel reports the outcome of the last save as a flash message.
  const shownFeedback = saveFeedback ?? (flash.tone === 'success' ? flash.message : null);

  const submitStatusRef = useRef<ProductStatus>(initialProduct?.status ?? 'draft');
  const [isSaving, setIsSaving] = useState(false);
  // Stock as last loaded from the server, per variant id: edits are sent as deltas
  // so units sold while this editor is open are not overwritten.
  const loadedStockRef = useRef<Map<string, number>>(
    new Map((initialProduct?.variants ?? []).map((v) => [v.id, v.stock])),
  );

  const externalSkus = useMemo(
    () => collectExternalSkus(products, initialProduct?.id),
    [products, initialProduct?.id],
  );

  const buildSchemaWithIntegrity = useMemo(() => {
    return baseFormSchema.superRefine((data, ctx) => {
      const targetStatus = submitStatusRef.current;

      if (!isProductSlugUnique(products, data.slug, initialProduct?.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['slug'],
          message: 'This slug is already used by another fragrance.',
        });
      }

      const normalizedParentSku = data.sku.trim().toUpperCase();
      if (externalSkus.has(normalizedParentSku)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sku'],
          message: `SKU "${normalizedParentSku}" is already assigned in the catalogue.`,
        });
      }

      const seenVariantVolumes = new Map<string, number>();
      const seenVariantSkus = new Map<string, number>();

      data.variants.forEach((variant, index) => {
        const volKey = normalizeVolumeKey(variant.volume);
        if (volKey) {
          if (seenVariantVolumes.has(volKey)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['variants', index, 'volume'],
              message: `Duplicate volume "${variant.volume}". Each bottle size must be unique.`,
            });
          } else {
            seenVariantVolumes.set(volKey, index);
          }
        }

        const skuKey = variant.sku.trim().toUpperCase();
        if (skuKey) {
          if (externalSkus.has(skuKey)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['variants', index, 'sku'],
              message: `SKU "${skuKey}" already exists on another fragrance.`,
            });
          } else if (seenVariantSkus.has(skuKey)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['variants', index, 'sku'],
              message: `Duplicate variant SKU "${skuKey}" within this fragrance.`,
            });
          } else {
            seenVariantSkus.set(skuKey, index);
          }
        }
      });

      const highestPrice =
        data.variants.length > 0
          ? Math.max(...data.variants.map((v) => Number(v.price) || 0))
          : 0;
      if (
        typeof data.salePrice === 'number' &&
        data.salePrice > 0 &&
        highestPrice > 0 &&
        data.salePrice > highestPrice
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['salePrice'],
          message: `Promotional price must not exceed the highest variant price (${formatPrice(highestPrice, DEFAULT_CURRENCY)}).`,
        });
      }

      if (targetStatus === 'published') {
        if (data.shortDescription.trim().length < 10) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['shortDescription'],
            message: 'Short description (min 10 characters) is required to publish.',
          });
        }
        if (data.fullDescription.trim().length < 25) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['fullDescription'],
            message: 'Full fragrance story (min 25 characters) is required to publish.',
          });
        }
        if (data.topNotes.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['topNotes'],
            message: 'Add at least one top note before publishing.',
          });
        }
        if (data.heartNotes.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['heartNotes'],
            message: 'Add at least one heart note before publishing.',
          });
        }
        if (data.baseNotes.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['baseNotes'],
            message: 'Add at least one base note before publishing.',
          });
        }
        if (data.variants.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['variants'],
            message: 'At least one bottle variant is required to publish.',
          });
        }
        if (data.images.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['images'],
            message: 'Add at least a primary product image before publishing.',
          });
        }
      }
    });
  }, [externalSkus, initialProduct?.id, products]);

  const initialValues: EditorFormValues = useMemo(
    () => buildEditorValues(initialProduct, collections),
    [collections, initialProduct],
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<EditorFormValues>({
    resolver: zodResolver(buildSchemaWithIntegrity),
    defaultValues: initialValues,
    mode: 'onBlur',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'variants',
  });

  const watchedName = watch('name');
  const watchedVariants = watch('variants');
  const watchedImages = watch('images');

  // Auto-generate slug when composing unless manually edited
  useEffect(() => {
    if (!slugManuallyEdited) {
      setValue('slug', slugify(watchedName || ''), { shouldValidate: false });
    }
  }, [watchedName, slugManuallyEdited, setValue]);

  // Warn browser tab close when unsaved edits exist
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const variantStats = useMemo(() => {
    const validPrices = (watchedVariants ?? [])
      .map((v) => Number(v.price))
      .filter((n) => Number.isFinite(n) && n > 0);
    const totalStock = (watchedVariants ?? []).reduce(
      (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
      0,
    );
    return {
      count: watchedVariants?.length ?? 0,
      lowestPrice: validPrices.length > 0 ? Math.min(...validPrices) : 0,
      totalStock,
    };
  }, [watchedVariants]);

  const handleAddVariant = () => {
    append({
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      volume: '',
      sku: '',
      price: 15000,
      stock: 10,
    });
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImageError(null);
    setIsProcessingImage(true);
    try {
      const nextImages = [...(watchedImages ?? [])];
      for (const file of Array.from(files)) {
        const validation = validateImageFile(file);
        if (!validation.valid) {
          setImageError(validation.error ?? 'Invalid image file.');
          continue;
        }
        const uploadedUrl = await uploadImage(file, 'products');
        nextImages.push(uploadedUrl);
      }
      setValue('images', nextImages, { shouldDirty: true, shouldValidate: true });
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Unable to process the selected image.',
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleAddUrlImage = () => {
    setImageError(null);
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    const looksValid =
      trimmed.startsWith('/images/') ||
      trimmed.startsWith('/storage/') ||
      trimmed.startsWith('https://');
    if (!looksValid) {
      setImageError('Enter a valid /images/… or /storage/… path, or an https:// URL.');
      return;
    }
    const current = watchedImages ?? [];
    if (current.includes(trimmed)) {
      setImageError('This image is already attached to the gallery.');
      return;
    }
    setValue('images', [...current, trimmed], { shouldDirty: true, shouldValidate: true });
    setImageUrlInput('');
  };

  const handleAddPreset = () => {
    if (!selectedPresetPath) return;
    setImageError(null);
    const current = watchedImages ?? [];
    if (current.includes(selectedPresetPath)) {
      setImageError('Selected studio visual is already in the gallery.');
      return;
    }
    setValue('images', [...current, selectedPresetPath], {
      shouldDirty: true,
      shouldValidate: true,
    });
    setSelectedPresetPath('');
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const current = [...(watchedImages ?? [])];
    const target = index + direction;
    if (target < 0 || target >= current.length) return;
    const temp = current[index];
    current[index] = current[target];
    current[target] = temp;
    setValue('images', current, { shouldDirty: true });
  };

  const setAsPrimaryImage = (index: number) => {
    if (index === 0) return;
    const current = [...(watchedImages ?? [])];
    const [chosen] = current.splice(index, 1);
    current.unshift(chosen);
    setValue('images', current, { shouldDirty: true });
  };

  const removeImage = (index: number) => {
    const current = [...(watchedImages ?? [])];
    current.splice(index, 1);
    setValue('images', current, { shouldDirty: true, shouldValidate: true });
  };

  const handleCancelNavigation = (targetPath: string) => {
    if (
      isDirty &&
      !window.confirm(
        'You have unsaved changes to this fragrance. Leave the editor without saving?',
      )
    ) {
      return;
    }
    navigate(targetPath);
  };

  const persistProduct = (values: EditorFormValues, targetStatus: ProductStatus) => {
    const [mainImage = '', ...additionalImages] = values.images;
    const payload = {
      name: values.name.trim(),
      slug: values.slug.trim().toLowerCase(),
      sku: values.sku.trim().toUpperCase(),
      brand: values.brand.trim(),
      collectionId: values.collectionId || null,
      shortDescription: values.shortDescription.trim(),
      fullDescription: values.fullDescription.trim(),
      salePrice:
        typeof values.salePrice === 'number' && values.salePrice > 0 ? values.salePrice : null,
      fragranceFamily: values.fragranceFamily,
      audience: values.audience,
      concentration: values.concentration,
      topNotes: values.topNotes,
      heartNotes: values.heartNotes,
      baseNotes: values.baseNotes,
      longevity: values.longevity,
      sillage: values.sillage,
      variants: values.variants.map((v) => ({
        id: v.id,
        volume: v.volume.trim(),
        sku: v.sku.trim().toUpperCase(),
        price: Number(v.price),
        stock: Number(v.stock),
        originalStock: loadedStockRef.current.get(v.id) ?? null,
      })),
      mainImage,
      additionalImages,
      featured: values.featured,
      bestseller: values.bestseller,
      newArrival: values.newArrival,
      status: targetStatus,
    };

    setSaveFeedback(null);
    setImageError(null);
    const options = {
      preserveScroll: true,
      onStart: () => setIsSaving(true),
      onFinish: () => setIsSaving(false),
      onSuccess: (page: { props: Record<string, unknown> }) => {
        if (mode !== 'edit' || !initialProduct) return; // create redirects to the new editor
        // Reset from the server's copy: new variants now have database ids and stock baselines.
        const catalog = (page.props as unknown as SharedProps).catalog;
        const saved = catalog.products.find((p) => p.id === initialProduct.id);
        if (saved) {
          loadedStockRef.current = new Map(saved.variants.map((v) => [v.id, v.stock]));
          reset(buildEditorValues(saved, catalog.collections));
        }
      },
      onError: (serverErrors: Record<string, string>) => {
        const mapped: Record<string, string> = {};
        for (const [key, message] of Object.entries(serverErrors)) {
          if (key === 'mainImage' || key.startsWith('additionalImages')) mapped.images = message;
          else if (key === 'collectionId') mapped.collectionId = message;
          else mapped[key] = message;
        }
        for (const [key, message] of Object.entries(mapped)) {
          setError(key as Path<EditorFormValues>, { type: 'server', message });
        }
        setImageError('Please review the highlighted fields — the atelier could not save this fragrance.');
      },
    };

    if (mode === 'create') {
      router.post('/admin/products', payload, options);
    } else if (initialProduct) {
      router.put(`/admin/products/${initialProduct.id}`, payload, options);
    }
  };

  const handleActionSubmit = (status: ProductStatus) => {
    submitStatusRef.current = status;
    void handleSubmit((values) => persistProduct(values, status))();
  };

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="space-y-8"
      noValidate
    >
      {/* Top Action Strip */}
      <div className="flex flex-col gap-4 border-b border-sand-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              {mode === 'create' ? 'New Creation' : 'Edit Formulation'}
            </p>
            {initialProduct && (
              <Badge variant={initialProduct.status === 'published' ? 'emerald' : 'neutral'}>
                {initialProduct.status === 'published' ? 'Published' : 'Draft'}
              </Badge>
            )}
            {isDirty && <Badge variant="gold">Unsaved Changes</Badge>}
          </div>
          <h1 className="mt-1 font-display text-3xl font-light tracking-tight text-ink-950 sm:text-4xl">
            {mode === 'create'
              ? 'Compose Fragrance'
              : initialProduct?.name || 'Edit Fragrance'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleCancelNavigation('/admin/products')}
          >
            Back to Catalogue
          </Button>
          {mode === 'edit' && initialProduct && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleCancelNavigation(`/admin/products/${initialProduct.id}`)}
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
            Publish Fragrance
          </Button>
        </div>
      </div>

      {/* Feedback & Top Validation Notice */}
      {shownFeedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border border-maison-emerald/35 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-ink-950"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-maison-emerald" />
            <span>{shownFeedback}</span>
          </div>
          {initialProduct && (
            <button
              type="button"
              onClick={() => handleCancelNavigation(`/admin/products/${initialProduct.id}`)}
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
          <div>
            <p className="font-medium">
              Please review the highlighted validation errors before saving.
            </p>
          </div>
        </div>
      )}

      {/* SECTION A: BASIC INFORMATION */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section I
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Basic Information &amp; Classification
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Input
            label="Fragrance Name *"
            placeholder="e.g. Santal d'Or"
            error={errors.name?.message}
            {...register('name')}
          />

          <div>
            <Input
              label="URL Slug *"
              placeholder="e.g. santal-dor"
              error={errors.slug?.message}
              helperText="Used in /fragrances/:slug"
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
                Auto-sync from fragrance name
              </button>
            )}
          </div>

          <Input
            label="Parent Reference SKU *"
            placeholder="e.g. MB-SD-001"
            error={errors.sku?.message}
            {...register('sku')}
          />

          <Input
            label="Maison / Brand *"
            error={errors.brand?.message}
            {...register('brand')}
          />

          <Select
            label="Collection"
            error={errors.collectionId?.message}
            {...register('collectionId')}
          >
            <option value="">Atelier Archive (Unassigned)</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </Select>

          <Select
            label="Fragrance Family *"
            error={errors.fragranceFamily?.message}
            {...register('fragranceFamily')}
          >
            {FRAGRANCE_FAMILIES.map((family) => (
              <option key={family} value={family}>
                {family}
              </option>
            ))}
          </Select>

          <Select
            label="Concentration *"
            error={errors.concentration?.message}
            {...register('concentration')}
          >
            {FRAGRANCE_CONCENTRATIONS.map((conc) => (
              <option key={conc} value={conc}>
                {conc}
              </option>
            ))}
          </Select>

          <Select
            label="Intended Audience *"
            error={errors.audience?.message}
            {...register('audience')}
          >
            {FRAGRANCE_AUDIENCES.map((aud) => (
              <option key={aud} value={aud}>
                {aud}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="shortDescription"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Short Editorial Summary *
            </label>
            <input
              id="shortDescription"
              type="text"
              placeholder="A concise sensory summary for cards and previews..."
              className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${
                errors.shortDescription ? 'border-maison-burgundy' : 'border-sand-200'
              }`}
              {...register('shortDescription')}
            />
            {errors.shortDescription && (
              <p className="mt-1 font-sans text-xs text-maison-burgundy">
                {errors.shortDescription.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="fullDescription"
              className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
            >
              Full Olfactory Story &amp; Composition *
            </label>
            <textarea
              id="fullDescription"
              rows={4}
              placeholder="Describe the inspiration, accord architecture, and drydown..."
              className={`w-full border bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none ${
                errors.fullDescription ? 'border-maison-burgundy' : 'border-sand-200'
              }`}
              {...register('fullDescription')}
            />
            {errors.fullDescription && (
              <p className="mt-1 font-sans text-xs text-maison-burgundy">
                {errors.fullDescription.message}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* SECTION B: FRAGRANCE DETAILS */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section II
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Olfactory Architecture &amp; Performance
          </h2>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Controller
            control={control}
            name="topNotes"
            render={({ field }) => (
              <NoteTagsField
                label="Top Notes *"
                values={field.value}
                onChange={field.onChange}
                placeholder="e.g. Calabrian Bergamot"
                error={errors.topNotes?.message}
                testIdPrefix="top-notes"
              />
            )}
          />

          <Controller
            control={control}
            name="heartNotes"
            render={({ field }) => (
              <NoteTagsField
                label="Heart Notes *"
                values={field.value}
                onChange={field.onChange}
                placeholder="e.g. Iris Pallida"
                error={errors.heartNotes?.message}
                testIdPrefix="heart-notes"
              />
            )}
          />

          <Controller
            control={control}
            name="baseNotes"
            render={({ field }) => (
              <NoteTagsField
                label="Base Notes *"
                values={field.value}
                onChange={field.onChange}
                placeholder="e.g. Mysore Sandalwood"
                error={errors.baseNotes?.message}
                testIdPrefix="base-notes"
              />
            )}
          />
        </div>

        <div className="mt-6 grid gap-5 border-t border-sand-200 pt-5 sm:grid-cols-2">
          <Select
            label="Longevity Rating *"
            error={errors.longevity?.message}
            {...register('longevity')}
          >
            {LONGEVITY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>

          <Select
            label="Sillage Projection *"
            error={errors.sillage?.message}
            {...register('sillage')}
          >
            {SILLAGE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </div>
      </section>

      {/* SECTION C: PRODUCT IMAGERY */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section III
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Flacon &amp; Editorial Imagery
          </h2>
          <p className="mt-1 font-sans text-xs text-ink-600">
            The first image serves as the primary packshot. Remaining frames populate the product gallery.
          </p>
        </div>

        <div className="mb-5 border border-sand-200 bg-ivory-200/50 px-4 py-3 font-sans text-[11px] leading-relaxed text-ink-700">
          <span className="font-medium uppercase tracking-editorial text-ink-950">
            Image uploads:
          </span>{' '}
          JPG, PNG or WebP up to 8 MB (min. 200 px). Files are stored by the atelier server, resized to at most 2400 px and converted to WebP with metadata removed.
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Upload Local File */}
          <div className="border border-dashed border-sand-300 bg-ivory-50 p-4">
            <label
              htmlFor="product-image-upload"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 py-2 text-center"
            >
              <Upload className="h-5 w-5 text-gold-600" />
              <span className="font-sans text-xs font-medium text-ink-900">
                {isProcessingImage ? 'Processing image...' : 'Upload Local Image'}
              </span>
              <span className="font-sans text-[11px] text-ink-500">
                JPG, PNG or WebP · Max 8 MB
              </span>
              <input
                id="product-image-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={isProcessingImage}
                onChange={(e) => {
                  void handleFileUpload(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
          </div>

          {/* Studio Asset Preset */}
          <div className="flex flex-col justify-between border border-sand-200 bg-ivory-50 p-4">
            <Select
              id="studio-image-preset"
              label="Or Select Studio Visual"
              value={selectedPresetPath}
              onChange={(e) => setSelectedPresetPath(e.target.value)}
            >
              <option value="">Choose an existing maison photo...</option>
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
              onClick={handleAddPreset}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Attach Studio Visual
            </Button>
          </div>

          {/* Custom Path / URL */}
          <div className="flex flex-col justify-between border border-sand-200 bg-ivory-50 p-4">
            <Input
              id="image-url-input"
              label="Or Enter Asset Path / URL"
              placeholder="/images/flacon-ambre-imperial.jpg"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-3"
              disabled={!imageUrlInput.trim()}
              onClick={handleAddUrlImage}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Image Path
            </Button>
          </div>
        </div>

        {(imageError || errors.images?.message) && (
          <p className="mt-3 font-sans text-xs text-maison-burgundy">
            {imageError || errors.images?.message}
          </p>
        )}

        {/* Attached Images Grid */}
        {!watchedImages || watchedImages.length === 0 ? (
          <div className="mt-5 border border-sand-200 bg-ivory-50 px-6 py-10 text-center">
            <p className="font-display text-lg text-ink-900">No imagery attached yet</p>
            <p className="mt-1 font-sans text-xs text-ink-500">
              Upload a local image, select a studio flacon asset, or specify a path above.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {watchedImages.map((src, index) => (
              <div
                key={`${src.slice(0, 48)}-${index}`}
                className="flex flex-col border border-sand-200 bg-ivory-50"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-ivory-200">
                  <img
                    src={src}
                    alt={`${watchedName || 'Fragrance'} visual ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {index === 0 && (
                    <span className="absolute left-2.5 top-2.5 border border-ink-950 bg-ink-950 px-2 py-0.5 font-sans text-[9px] uppercase tracking-editorial text-ivory-50">
                      Primary
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-sand-200 p-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveImage(index, -1)}
                      aria-label={`Move image ${index + 1} earlier`}
                      className="border border-sand-200 p-1.5 text-ink-700 disabled:opacity-35 hover:border-ink-950"
                    >
                      <ArrowUp className="h-3 w-3 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      disabled={index === watchedImages.length - 1}
                      onClick={() => moveImage(index, 1)}
                      aria-label={`Move image ${index + 1} later`}
                      className="border border-sand-200 p-1.5 text-ink-700 disabled:opacity-35 hover:border-ink-950"
                    >
                      <ArrowDown className="h-3 w-3 -rotate-90" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {index !== 0 && (
                      <button
                        type="button"
                        onClick={() => setAsPrimaryImage(index)}
                        className="border border-sand-200 px-2 py-1 font-sans text-[10px] uppercase tracking-editorial text-ink-700 hover:border-ink-950"
                      >
                        Set Primary
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Remove image ${index + 1}`}
                      className="border border-sand-200 p-1.5 text-maison-burgundy hover:border-maison-burgundy"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION D: PRODUCT VARIANTS & PRICING */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 flex flex-col gap-3 border-b border-sand-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              Section IV
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
              Bottle Variants &amp; INR Pricing
            </h2>
            <p className="mt-1 font-sans text-xs text-ink-600">
              Define exact bottle volumes, SKUs, numeric INR pricing, and unit inventory.
            </p>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={handleAddVariant}>
            <Plus className="h-3.5 w-3.5" />
            Add Bottle Variant
          </Button>
        </div>

        {/* Live Pricing & Stock Summary */}
        <div className="mb-5 grid grid-cols-1 gap-3 border border-sand-200 bg-ivory-200/40 p-4 sm:grid-cols-3">
          <div>
            <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Configured Variants
            </span>
            <span className="font-display text-xl text-ink-950">
              {variantStats.count} {variantStats.count === 1 ? 'bottle size' : 'bottle sizes'}
            </span>
          </div>
          <div>
            <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Starting Price (Lowest Variant)
            </span>
            <span className="font-display text-xl text-ink-950">
              {variantStats.lowestPrice > 0
                ? formatPrice(variantStats.lowestPrice, DEFAULT_CURRENCY)
                : '—'}
            </span>
          </div>
          <div>
            <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Combined Stock
            </span>
            <span className="font-display text-xl text-ink-950">
              {variantStats.totalStock} units
            </span>
          </div>
        </div>

        {errors.variants?.message && (
          <p className="mb-3 font-sans text-xs text-maison-burgundy">
            {errors.variants.message}
          </p>
        )}

        {fields.length === 0 ? (
          <div className="border border-sand-200 bg-ivory-50 px-6 py-8 text-center">
            <p className="font-display text-lg text-ink-900">No variants configured</p>
            <p className="mt-1 font-sans text-xs text-ink-500">
              Add at least one bottle size before publishing this fragrance.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {fields.map((field, index) => {
              const rowErrors = errors.variants?.[index];
              const currentStock = Number(watchedVariants?.[index]?.stock ?? 0);
              const availabilityBadge =
                currentStock <= 0 ? (
                  <Badge variant="burgundy">Out of Stock</Badge>
                ) : currentStock <= settings.lowStockThreshold ? (
                  <Badge variant="gold">Low Stock</Badge>
                ) : (
                  <Badge variant="emerald">Available</Badge>
                );

              return (
                <div
                  key={field.id}
                  className="border border-sand-200 bg-ivory-50 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-700">
                        Variant #{index + 1}
                      </span>
                      {availabilityBadge}
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      aria-label={`Remove variant ${index + 1}`}
                      className="inline-flex items-center gap-1 font-sans text-[10px] uppercase tracking-editorial text-maison-burgundy hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Input
                      label="Bottle Volume *"
                      placeholder="e.g. 50 ml"
                      error={rowErrors?.volume?.message}
                      {...register(`variants.${index}.volume`)}
                    />
                    <Input
                      label="Variant SKU *"
                      placeholder="e.g. MB-SD-050"
                      error={rowErrors?.sku?.message}
                      {...register(`variants.${index}.sku`)}
                    />
                    <Input
                      label="Price (INR ₹) *"
                      type="number"
                      min={1}
                      step="1"
                      error={rowErrors?.price?.message}
                      {...register(`variants.${index}.price`)}
                    />
                    <Input
                      label="Stock Quantity *"
                      type="number"
                      min={0}
                      step="1"
                      error={rowErrors?.stock?.message}
                      {...register(`variants.${index}.stock`)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Optional Promotional / Sale Price */}
        <div className="mt-5 max-w-sm border-t border-sand-200 pt-5">
          <Input
            label="Optional Promotional / Sale Price (INR ₹)"
            type="number"
            min={0}
            step="1"
            placeholder="Leave empty for standard pricing"
            error={errors.salePrice?.message}
            helperText="If set, must not exceed the highest bottle price."
            {...register('salePrice')}
          />
        </div>
      </section>

      {/* SECTION E: MERCHANDISING & PUBLICATION */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 border-b border-sand-200 pb-4">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            Section V
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-light text-ink-950">
            Merchandising &amp; Storefront Placement
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex cursor-pointer items-start gap-3 border border-sand-200 bg-ivory-50 p-4">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink-950"
              {...register('featured')}
            />
            <div>
              <span className="block font-sans text-xs font-medium text-ink-950">
                Featured Creation
              </span>
              <span className="block font-sans text-[11px] text-ink-500">
                Include in homepage Featured Fragrances showcase.
              </span>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 border border-sand-200 bg-ivory-50 p-4">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink-950"
              {...register('bestseller')}
            />
            <div>
              <span className="block font-sans text-xs font-medium text-ink-950">
                Signature Bestseller
              </span>
              <span className="block font-sans text-[11px] text-ink-500">
                Highlight within homepage Bestsellers shelf.
              </span>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 border border-sand-200 bg-ivory-50 p-4">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink-950"
              {...register('newArrival')}
            />
            <div>
              <span className="block font-sans text-xs font-medium text-ink-950">
                New Arrival
              </span>
              <span className="block font-sans text-[11px] text-ink-500">
                Display in homepage New Arrivals editorial section.
              </span>
            </div>
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-sand-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans text-xs text-ink-500">
            Saving as Draft keeps this creation hidden from public catalogue, search, and PDP URLs.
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
              Publish Fragrance
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}

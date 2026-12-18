import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { AlertCircle, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';
import type { StoreSettings } from '@/types';

/** Mirrors Admin\SettingsController validation; Laravel re-validates. */
const schema = z.object({
  brandName: z.string().trim().min(2, 'Brand name is required.').max(80),
  tagline: z.string().trim().max(120),
  contactEmail: z.string().trim().email('Enter a valid email address.'),
  conciergePhone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[+()\-\s0-9]{7,20}$/.test(v), 'Enter a valid phone number.'),
  complimentaryShippingThreshold: z.coerce.number<number>().min(0, 'Must be 0 or more.').max(10_000_000),
  standardShippingFee: z.coerce.number<number>().min(0, 'Must be 0 or more.').max(100_000),
  complimentarySamplesCount: z.coerce.number<number>().int('Whole number.').min(0).max(10),
  lowStockThreshold: z.coerce.number<number>().int('Whole number.').min(0).max(1000),
  giftWrappingEnabled: z.boolean(),
});

type SettingsValues = z.infer<typeof schema>;

const FIELDS = [
  'brandName',
  'tagline',
  'contactEmail',
  'conciergePhone',
  'complimentaryShippingThreshold',
  'standardShippingFee',
  'complimentarySamplesCount',
  'lowStockThreshold',
  'giftWrappingEnabled',
] as const;

export function AdminSettingsPage({ storeSettings }: { storeSettings: StoreSettings }) {
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const toValues = (s: StoreSettings): SettingsValues => ({
    brandName: s.brandName,
    tagline: s.tagline ?? '',
    contactEmail: s.contactEmail,
    conciergePhone: s.conciergePhone ?? '',
    complimentaryShippingThreshold: s.complimentaryShippingThreshold,
    standardShippingFee: s.standardShippingFee,
    complimentarySamplesCount: s.complimentarySamplesCount,
    lowStockThreshold: s.lowStockThreshold,
    giftWrappingEnabled: s.giftWrappingEnabled,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SettingsValues>({ resolver: zodResolver(schema), defaultValues: toValues(storeSettings) });

  useEffect(() => {
    reset(toValues(storeSettings));
  }, [storeSettings]);

  const onSubmit = (values: SettingsValues) =>
    new Promise<void>((resolve) => {
      setSaved(false);
      setFormError(null);
      router.put('/admin/settings', values, {
        preserveScroll: true,
        onSuccess: () => setSaved(true),
        onError: (serverErrors) => {
          const rest = applyServerErrors(serverErrors, setError, FIELDS);
          if (rest.length > 0) setFormError(rest[0]);
        },
        onFinish: () => resolve(),
      });
    });

  return (
    <div className="space-y-8">
      <div>
        <p className="editorial-eyebrow">Configuration</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">Storefront Settings</h1>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Changes apply to the storefront immediately. Shipping values are used by the Maison to price every bag and checkout.
        </p>
      </div>

      {saved && !isDirty && (
        <div className="flex items-center gap-2 border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-maison-emerald">
          <Check className="h-4 w-4" /> Storefront settings saved.
        </div>
      )}
      {formError && (
        <div className="flex items-center gap-2 border border-maison-burgundy/30 bg-maison-burgundy/5 px-4 py-3 font-sans text-xs text-maison-burgundy">
          <AlertCircle className="h-4 w-4" /> {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
        <section className="space-y-5 border border-sand-200 bg-ivory-100 p-6 sm:p-8">
          <h2 className="font-serif text-2xl text-ink-950">Maison Identity</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Brand Name" error={errors.brandName?.message} {...register('brandName')} />
            <Input label="Tagline" error={errors.tagline?.message} {...register('tagline')} />
            <Input label="Concierge Email" type="email" error={errors.contactEmail?.message} {...register('contactEmail')} />
            <Input label="Concierge Phone" type="tel" error={errors.conciergePhone?.message} {...register('conciergePhone')} />
          </div>
        </section>

        <section className="space-y-5 border border-sand-200 bg-ivory-100 p-6 sm:p-8">
          <h2 className="font-serif text-2xl text-ink-950">Courier & Client Privileges</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Complimentary Shipping From (₹)" type="number" step="0.01" min={0}
              error={errors.complimentaryShippingThreshold?.message} {...register('complimentaryShippingThreshold')} />
            <Input label="Standard Shipping Fee (₹)" type="number" step="0.01" min={0}
              error={errors.standardShippingFee?.message} {...register('standardShippingFee')} />
            <Input label="Complimentary Discovery Vials" type="number" min={0} max={10}
              error={errors.complimentarySamplesCount?.message} {...register('complimentarySamplesCount')} />
            <Input label="Low-Stock Threshold (units)" type="number" min={0}
              error={errors.lowStockThreshold?.message} {...register('lowStockThreshold')} />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 font-sans text-xs text-ink-800">
            <input type="checkbox" className="h-4 w-4 accent-ink-950" {...register('giftWrappingEnabled')} />
            <span>Offer signature gift wrapping and gift messages at checkout</span>
          </label>
          <p className="font-sans text-[11px] text-ink-500">Currency: INR (fixed — prices and orders are recorded in rupees).</p>
        </section>

        <div className="flex gap-3">
          <Button type="submit" variant="primary" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save Settings'}
          </Button>
          <Button type="button" variant="outline" disabled={!isDirty || isSubmitting} onClick={() => reset(toValues(storeSettings))}>
            Discard Changes
          </Button>
        </div>
      </form>
    </div>
  );
}

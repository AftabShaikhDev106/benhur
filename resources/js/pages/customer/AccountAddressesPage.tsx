import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { AlertCircle, Check, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  ADDRESS_FIELD_NAMES,
  AddressFormFields,
  addressFieldsSchema,
  EMPTY_ADDRESS_FIELDS,
} from '@/components/customer/AddressFormFields';
import { applyServerErrors } from '@/lib/forms';
import { useFlashFeedback } from '@/lib/useFlashFeedback';
import { useAuthStore } from '@/stores/authStore';
import type { SavedAddress } from '@/types';

const addressSchema = addressFieldsSchema.and(z.object({ isDefault: z.boolean().default(false) }));

type AddressFormValues = z.infer<typeof addressSchema>;

const EMPTY_ADDRESS: AddressFormValues = { ...EMPTY_ADDRESS_FIELDS, isDefault: false };

const visit = { preserveScroll: true } as const;

export function AccountAddressesPage({ addresses }: { addresses: SavedAddress[] }) {
  const session = useAuthStore((s) => s.session);
  const flash = useFlashFeedback();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: EMPTY_ADDRESS,
  });

  if (!session) return null;

  const openNewForm = () => {
    setEditingId(null);
    flash.dismiss();
    reset({
      ...EMPTY_ADDRESS,
      fullName: `${session.firstName} ${session.lastName}`.trim(),
      phone: session.phone ?? '',
      isDefault: addresses.length === 0,
    });
    setFormOpen(true);
  };

  const openEditForm = (addr: SavedAddress) => {
    setEditingId(addr.id);
    flash.dismiss();
    reset({
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
      isDefault: addr.isDefault,
    });
    setFormOpen(true);
  };

  const onSubmit = (values: AddressFormValues) => {
    setSubmitting(true);
    const options = {
      ...visit,
      onSuccess: () => {
        setFormOpen(false);
        setEditingId(null);
      },
      onError: (serverErrors: Record<string, string>) => {
        applyServerErrors(serverErrors, setError, [...ADDRESS_FIELD_NAMES, 'isDefault'] as const);
      },
      onFinish: () => setSubmitting(false),
    };
    if (editingId) router.put(`/account/addresses/${editingId}`, values, options);
    else router.post('/account/addresses', values, options);
  };

  const handleRemove = (addressId: string) => router.delete(`/account/addresses/${addressId}`, visit);

  const handleSetDefault = (addressId: string) =>
    router.patch(`/account/addresses/${addressId}/default`, {}, visit);

  return (
    <div className="space-y-8">
      <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand-200 pb-6">
          <div>
            <p className="editorial-eyebrow">Courier Destinations</p>
            <h2 className="mt-1 font-serif text-3xl text-ink-950">Saved Addresses</h2>
            <p className="mt-2 font-sans text-xs text-ink-500">
              Manage the courier destinations saved to your Maison Benhur account.
            </p>
          </div>
          {!formOpen && (
            <Button type="button" variant="primary" size="md" onClick={openNewForm}>
              <Plus className="h-3.5 w-3.5" />
              Add Address
            </Button>
          )}
        </div>

        {flash.message && (
          <div
            className={`mt-6 flex items-center gap-2 border px-4 py-3 font-sans text-xs ${
              flash.tone === 'error'
                ? 'border-maison-burgundy/30 bg-maison-burgundy/5 text-maison-burgundy'
                : 'border-maison-emerald/30 bg-maison-emerald/10 text-maison-emerald'
            }`}
          >
            {flash.tone === 'error' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <Check className="h-4 w-4 shrink-0" />}
            <span>{flash.message}</span>
          </div>
        )}

        {/* Add / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-6 space-y-5 border border-sand-200 bg-ivory-50 p-6 sm:p-8"
            noValidate
          >
            <h3 className="font-serif text-2xl text-ink-950">
              {editingId ? 'Edit Delivery Address' : 'Add Delivery Address'}
            </h3>

            <AddressFormFields register={register} errors={errors} />

            <label className="flex cursor-pointer items-center gap-2.5 font-sans text-xs text-ink-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink-950"
                {...register('isDefault')}
              />
              <span>Set as default shipping address</span>
            </label>

            <div className="flex flex-wrap gap-3 border-t border-sand-200 pt-5">
              <Button type="submit" variant="primary" disabled={submitting}>
                {editingId ? 'Save Address' : 'Add Address'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {/* Address Cards */}
        {addresses.length === 0 ? (
          <div className="py-12 text-center">
            <MapPin className="mx-auto h-8 w-8 stroke-[1.1] text-ink-400" />
            <p className="mt-4 font-serif text-2xl text-ink-950">No Saved Addresses</p>
            <p className="mt-2 font-sans text-xs text-ink-500">
              Add a delivery address to keep your preferred courier destination ready.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {addresses.map((addr) => (
              <article
                key={addr.id}
                className="flex flex-col justify-between border border-sand-200 bg-ivory-50 p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-2xl text-ink-950">{addr.fullName}</h3>
                    {addr.isDefault && <Badge variant="gold">Default</Badge>}
                  </div>
                  <div className="mt-3 space-y-1 font-sans text-xs leading-relaxed text-ink-700">
                    <p>{addr.line1}</p>
                    {addr.line2 && <p>{addr.line2}</p>}
                    <p>
                      {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                    <p>{addr.country}</p>
                    <p className="pt-1 text-ink-500">{addr.phone}</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEditForm(addr)}
                      className="inline-flex items-center gap-1 font-sans text-[11px] uppercase tracking-editorial text-ink-800 hover:text-gold-600"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(addr.id)}
                      className="inline-flex items-center gap-1 font-sans text-[11px] uppercase tracking-editorial text-ink-500 hover:text-maison-burgundy"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>

                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="font-sans text-[11px] uppercase tracking-editorial text-gold-600 underline underline-offset-4 hover:text-ink-950"
                    >
                      Set as Default
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

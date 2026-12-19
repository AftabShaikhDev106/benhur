import { zodResolver } from '@hookform/resolvers/zod';
import { router, usePage } from '@inertiajs/react';
import { AlertCircle, ArrowLeft, Check, Lock, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import {
  ADDRESS_FIELD_NAMES,
  AddressFormFields,
  addressFieldsSchema,
  EMPTY_ADDRESS_FIELDS,
  type AddressFieldValues,
} from '@/components/customer/AddressFormFields';
import { applyServerErrors } from '@/lib/forms';
import { Link } from '@/lib/navigation';
import { useFlashFeedback } from '@/lib/useFlashFeedback';
import { settingsService } from '@/services/settingsService';
import type { SavedAddress } from '@/types';
import type { SharedProps } from '@/types/inertia';
import { formatPrice } from '@/utils/format';
import { responsiveImage } from '@/utils/responsiveImage';

interface CheckoutPageProps {
  addresses: SavedAddress[];
}

const GIFT_NOTE_LIMIT = 500;

export function CheckoutPage({ addresses }: CheckoutPageProps) {
  // Read straight from this response's props: stores re-sync after first render.
  const { auth, cart: summary } = usePage<SharedProps>().props;
  const session = auth.user;
  const settings = settingsService.get();
  const flash = useFlashFeedback();

  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [selected, setSelected] = useState<string>(defaultAddress?.id ?? 'new');
  const [giftNote, setGiftNote] = useState('');
  const [saveAddress, setSaveAddress] = useState(addresses.length === 0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AddressFieldValues>({
    resolver: zodResolver(addressFieldsSchema),
    defaultValues: {
      ...EMPTY_ADDRESS_FIELDS,
      fullName: session ? `${session.firstName} ${session.lastName}`.trim() : '',
      phone: session?.phone ?? '',
    },
  });

  const blocked = summary.items.length === 0 || summary.hasUnavailableItems;

  const submit = (payload: Record<string, unknown>) => {
    setSubmitting(true);
    setFormError(null);
    router.post(
      '/checkout',
      { ...payload, giftNote: giftNote.trim(), expectedTotal: summary.total },
      {
        preserveScroll: true,
        onError: (serverErrors) => {
          const addressErrors: Record<string, string> = {};
          const rest: string[] = [];
          for (const [key, message] of Object.entries(serverErrors)) {
            if (key.startsWith('address.')) addressErrors[key.slice(8)] = message;
            else rest.push(message);
          }
          rest.push(...applyServerErrors(addressErrors, setError, ADDRESS_FIELD_NAMES));
          if (rest.length > 0) setFormError(rest[0]);
        },
        onFinish: () => setSubmitting(false),
      },
    );
  };

  const placeOrder = () => {
    if (blocked || submitting) return;
    if (selected !== 'new') {
      submit({ addressId: Number(selected) });
      return;
    }
    void handleSubmit((address) => submit({ address, saveAddress }))();
  };

  return (
    <div>
      <section className="border-b border-sand-200 bg-ivory-100 py-14 lg:py-20">
        <div className="editorial-container">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <EditorialHeading
              align="left"
              eyebrow="Client Concierge"
              title="Checkout"
              description="Confirm your courier destination and review your selection. Prices and availability are verified by the Maison when you place your order."
            />
            <Link to="/cart" className="editorial-link shrink-0">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Bag
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-ivory-50 py-14 lg:py-20">
        <div className="editorial-container grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Delivery */}
          <div className="space-y-6 lg:col-span-7">
            {(flash.message && flash.tone === 'error') || formError ? (
              <div className="flex items-start gap-2 border border-maison-burgundy/30 bg-maison-burgundy/5 px-4 py-3 font-sans text-xs text-maison-burgundy">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError ?? flash.message}</span>
              </div>
            ) : null}

            <div className="border border-sand-200 bg-ivory-100 p-6 sm:p-8">
              <p className="editorial-eyebrow">Step I</p>
              <h2 className="mt-1 font-serif text-3xl text-ink-950">Courier Destination</h2>

              <fieldset className="mt-6 space-y-3">
                <legend className="sr-only">Delivery address</legend>
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex cursor-pointer gap-4 border p-5 transition-colors ${
                      selected === addr.id ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-50/60 hover:border-ink-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      value={addr.id}
                      checked={selected === addr.id}
                      onChange={() => setSelected(addr.id)}
                      className="mt-1 h-4 w-4 accent-ink-950"
                    />
                    <div className="flex-1 font-sans text-xs leading-relaxed text-ink-700">
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-xl text-ink-950">{addr.fullName}</span>
                        {addr.isDefault && <Badge variant="gold">Default</Badge>}
                      </div>
                      <p className="mt-1">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}
                      </p>
                      <p>
                        {addr.city}, {addr.state} {addr.postalCode} · {addr.country}
                      </p>
                      <p className="text-ink-500">{addr.phone}</p>
                    </div>
                  </label>
                ))}

                <label
                  className={`flex cursor-pointer items-center gap-4 border p-5 transition-colors ${
                    selected === 'new' ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-50/60 hover:border-ink-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    value="new"
                    checked={selected === 'new'}
                    onChange={() => setSelected('new')}
                    className="h-4 w-4 accent-ink-950"
                  />
                  <span className="inline-flex items-center gap-2 font-sans text-xs uppercase tracking-editorial text-ink-800">
                    <MapPin className="h-3.5 w-3.5" />
                    {addresses.length === 0 ? 'Delivery Address' : 'Deliver to a New Address'}
                  </span>
                </label>
              </fieldset>

              {selected === 'new' && (
                <form
                  className="mt-6 space-y-5 border border-sand-200 bg-ivory-50 p-6"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    placeOrder();
                  }}
                >
                  <AddressFormFields register={register} errors={errors} />
                  <label className="flex cursor-pointer items-center gap-2.5 font-sans text-xs text-ink-800">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-ink-950"
                      checked={saveAddress}
                      onChange={(e) => setSaveAddress(e.target.checked)}
                    />
                    <span>Save this address to my account</span>
                  </label>
                </form>
              )}
            </div>

            {settings.giftWrappingEnabled && (
              <div className="border border-sand-200 bg-ivory-100 p-6 sm:p-8">
                <p className="editorial-eyebrow">Step II</p>
                <h2 className="mt-1 font-serif text-3xl text-ink-950">Gift Message</h2>
                <p className="mt-2 font-sans text-xs text-ink-500">
                  Optional — handwritten by the atelier and tucked inside the signature wrapping.
                </p>
                <label htmlFor="giftNote" className="sr-only">
                  Gift message
                </label>
                <textarea
                  id="giftNote"
                  rows={3}
                  maxLength={GIFT_NOTE_LIMIT}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  className="mt-4 w-full border border-sand-200 bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
                  placeholder="For you, with love…"
                />
                <p className="mt-1 text-right font-sans text-[11px] text-ink-500">
                  {giftNote.length}/{GIFT_NOTE_LIMIT}
                </p>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="lg:col-span-5">
            <div className="border border-sand-200 bg-ivory-100 p-6 sm:p-8 lg:sticky lg:top-28">
              <p className="editorial-eyebrow">Atelier Summary</p>
              <h2 className="mt-2 font-serif text-3xl text-ink-950">Your Order</h2>

              <ul className="mt-6 divide-y divide-sand-200 border-y border-sand-200">
                {summary.items.map((item) => (
                  <li key={item.variantId} className="flex gap-4 py-4">
                    <div className="h-20 w-16 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                      <img {...responsiveImage(item.image, '64px')} alt={item.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="flex flex-1 items-start justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg text-ink-950">{item.name}</p>
                        <p className="font-sans text-[11px] text-ink-500">
                          {item.volume} · Qty {item.quantity}
                        </p>
                        {item.unavailableReason && (
                          <p className="mt-1 font-sans text-[11px] text-maison-burgundy">{item.unavailableReason}</p>
                        )}
                      </div>
                      <span className="font-sans text-sm text-ink-950">
                        {formatPrice(item.unitPrice * item.quantity, settings.currency)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              <dl className="mt-5 space-y-3 border-b border-sand-200 pb-5 font-sans text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-600">Subtotal</dt>
                  <dd className="font-medium text-ink-950">{formatPrice(summary.subtotal, settings.currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-600">Courier Shipping</dt>
                  <dd className="font-medium text-ink-950">
                    {summary.shippingFee === 0 ? (
                      <span className="text-maison-emerald">Complimentary</span>
                    ) : (
                      formatPrice(summary.shippingFee, settings.currency)
                    )}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex items-baseline justify-between">
                <span className="font-sans text-xs uppercase tracking-editorial text-ink-700">Total</span>
                <span className="font-serif text-3xl text-ink-950">{formatPrice(summary.total, settings.currency)}</span>
              </div>

              <div className="mt-5 border border-gold-400/50 bg-ivory-50 p-4">
                <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
                  Payment
                </p>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-700">
                  Online payment is not yet available. Placing your order reserves your selection;
                  no payment is taken now.
                </p>
              </div>

              {blocked && summary.items.length > 0 && (
                <p className="mt-4 border border-maison-burgundy/30 bg-maison-burgundy/5 p-3 font-sans text-xs text-maison-burgundy">
                  Please return to your bag to adjust unavailable items.
                </p>
              )}

              <div className="mt-6">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={blocked || submitting}
                  onClick={placeOrder}
                >
                  {submitting ? (
                    'Placing Order…'
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Place Order
                    </>
                  )}
                </Button>
              </div>
              <p className="mt-3 flex items-center justify-center gap-1.5 font-sans text-[11px] text-ink-500">
                <Check className="h-3 w-3" />
                Totals verified by the Maison before your order is recorded
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

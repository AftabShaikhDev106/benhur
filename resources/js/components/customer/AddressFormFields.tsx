import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { z } from 'zod';
import { Input } from '@/components/common/Input';

/** Mirrors App\Support\AddressRules — Laravel re-validates every submission. */
export const addressFieldsSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required.'),
    phone: z
      .string()
      .trim()
      .regex(/^[+()\-\s0-9]{7,20}$/, 'Please enter a valid phone number.'),
    line1: z.string().trim().min(3, 'Address line 1 is required.'),
    line2: z.string().trim().optional(),
    city: z.string().trim().min(2, 'City is required.'),
    state: z.string().trim().min(2, 'State / Province is required.'),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9 \-]{2,14}$/, 'Postal / PIN code is required.'),
    country: z.string().trim().min(2, 'Country is required.'),
  })
  .refine((v) => v.country.trim().toLowerCase() !== 'india' || /^[1-9]\d{5}$/.test(v.postalCode.trim()), {
    message: 'Please enter a valid 6-digit PIN code.',
    path: ['postalCode'],
  });

export type AddressFieldValues = z.infer<typeof addressFieldsSchema>;

export const ADDRESS_FIELD_NAMES = [
  'fullName',
  'phone',
  'line1',
  'line2',
  'city',
  'state',
  'postalCode',
  'country',
] as const;

export const EMPTY_ADDRESS_FIELDS: AddressFieldValues = {
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
};

interface AddressFormFieldsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>;
  errors: FieldErrors<AddressFieldValues>;
}

export function AddressFormFields({ register, errors }: AddressFormFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="Full Name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <Input
          label="Phone"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98201 55148"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>

      <Input
        label="Address Line 1"
        autoComplete="address-line1"
        placeholder="14 Pali Hill, Bandra West"
        error={errors.line1?.message}
        {...register('line1')}
      />

      <Input
        label="Address Line 2 (Optional)"
        autoComplete="address-line2"
        placeholder="Apartment, suite, landmark"
        error={errors.line2?.message}
        {...register('line2')}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
        <Input label="State" autoComplete="address-level1" error={errors.state?.message} {...register('state')} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Postal / PIN Code"
          autoComplete="postal-code"
          placeholder="400050"
          error={errors.postalCode?.message}
          {...register('postalCode')}
        />
        <Input
          label="Country"
          autoComplete="country-name"
          placeholder="India"
          error={errors.country?.message}
          {...register('country')}
        />
      </div>
    </>
  );
}

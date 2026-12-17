import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/Select';
import { accountService } from '@/services/accountService';
import { useAuthStore } from '@/stores/authStore';

const profileSchema = z.object({
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters.'),
  lastName: z.string().trim().min(2, 'Last name must be at least 2 characters.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^[+()\-\s0-9]{7,20}$/.test(val),
      'Please enter a valid phone number.',
    ),
  dateOfBirth: z
    .string()
    .trim()
    .refine((val) => {
      if (!val) return true;
      const parsed = new Date(val);
      return !Number.isNaN(parsed.getTime()) && parsed <= new Date();
    }, 'Date of birth cannot be in the future.'),
  preferredLanguage: z.enum(['English', 'Français', 'हिन्दी']),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function AccountProfilePage() {
  const session = useAuthStore((s) => s.session);
  const updateSessionProfile = useAuthStore((s) => s.updateProfile);

  const [savedFeedback, setSavedFeedback] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const customer = session
    ? accountService.getCustomerProfile(session.id, session.email)
    : undefined;

  const getDefaults = (): ProfileFormValues => ({
    firstName: customer?.firstName ?? session?.firstName ?? '',
    lastName: customer?.lastName ?? session?.lastName ?? '',
    email: customer?.email ?? session?.email ?? '',
    phone: customer?.phone ?? session?.phone ?? '',
    dateOfBirth: customer?.dateOfBirth ?? '',
    preferredLanguage: customer?.preferredLanguage ?? 'English',
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: getDefaults(),
  });

  useEffect(() => {
    reset(getDefaults());
  }, [session?.id]);

  if (!session) return null;

  const onSubmit = (values: ProfileFormValues) => {
    setSaveError(null);
    setSavedFeedback(false);
    try {
      accountService.updateCustomerProfile(session.id, {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone || undefined,
        dateOfBirth: values.dateOfBirth || undefined,
        preferredLanguage: values.preferredLanguage,
      });
      updateSessionProfile({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone || undefined,
      });
      reset(values);
      setSavedFeedback(true);
    } catch {
      setSaveError('Unable to save profile updates locally.');
    }
  };

  const handleCancelReset = () => {
    setSavedFeedback(false);
    setSaveError(null);
    reset(getDefaults());
  };

  return (
    <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-10">
      <div className="border-b border-sand-200 pb-6">
        <p className="editorial-eyebrow">Identity & Preferences</p>
        <h2 className="mt-1 font-serif text-3xl text-ink-950">Personal Profile</h2>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Updates are saved locally in your browser for this Phase 1 prototype.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6" noValidate>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="First Name"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last Name"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="Email Address"
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Phone Number"
            type="tel"
            placeholder="+91 98201 55148"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="Date of Birth"
            type="date"
            error={errors.dateOfBirth?.message}
            {...register('dateOfBirth')}
          />
          <Select
            label="Preferred Language"
            error={errors.preferredLanguage?.message}
            {...register('preferredLanguage')}
          >
            <option value="English">English</option>
            <option value="Français">Français</option>
            <option value="हिन्दी">हिन्दी</option>
          </Select>
        </div>

        {savedFeedback && (
          <div className="flex items-center gap-2 border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-maison-emerald">
            <Check className="h-4 w-4 shrink-0" />
            <span>Personal profile saved locally.</span>
          </div>
        )}

        {saveError && (
          <div className="border border-maison-burgundy/30 bg-maison-burgundy/10 px-4 py-3 font-sans text-xs text-maison-burgundy">
            {saveError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-sand-200 pt-6">
          <Button type="submit" variant="primary" size="lg">
            Save Changes
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={!isDirty}
            onClick={handleCancelReset}
          >
            Cancel / Reset
          </Button>
        </div>
      </form>
    </div>
  );
}

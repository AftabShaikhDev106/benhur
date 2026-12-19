import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ChangePasswordForm } from '@/components/customer/ChangePasswordForm';
import { Select } from '@/components/common/Select';
import { applyServerErrors } from '@/lib/forms';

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
  // Required by the server only when the email changes (shown then).
  currentPassword: z.string(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface AccountProfilePageProps {
  profile: Omit<ProfileFormValues, 'currentPassword'>;
  hasPassword: boolean;
}

export function AccountProfilePage({ profile, hasPassword }: AccountProfilePageProps) {
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const getDefaults = (): ProfileFormValues => ({ ...profile, currentPassword: '' });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: getDefaults(),
  });

  // Re-sync only when the saved profile actually changes (after a successful
  // save). Every Inertia response carries a new `profile` object — resetting on
  // identity would wipe server validation errors and the user's typing.
  const profileKey = JSON.stringify(profile);
  useEffect(() => {
    reset(getDefaults());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileKey]);

  const emailChanging = (watch('email') ?? '').trim().toLowerCase() !== profile.email.toLowerCase();

  const onSubmit = (values: ProfileFormValues) =>
    new Promise<void>((resolve) => {
      setSaveError(null);
      setSavedFeedback(false);
      router.put('/account/profile', values, {
        preserveScroll: true,
        onSuccess: () => setSavedFeedback(true),
        onError: (serverErrors) => {
          const rest = applyServerErrors(serverErrors, setError, [
            'firstName',
            'lastName',
            'email',
            'phone',
            'dateOfBirth',
            'preferredLanguage',
            'currentPassword',
          ]);
          if (rest.length > 0) setSaveError(rest[0]);
        },
        onFinish: () => resolve(),
      });
    });

  const handleCancelReset = () => {
    setSavedFeedback(false);
    setSaveError(null);
    reset(getDefaults());
  };

  return (
    <>
    <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-10">
      <div className="border-b border-sand-200 pb-6">
        <p className="editorial-eyebrow">Identity & Preferences</p>
        <h2 className="mt-1 font-serif text-3xl text-ink-950">Personal Profile</h2>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Your details are kept securely with your Maison Benhur account.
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

        {emailChanging && (
          <div className="border border-sand-200 bg-ivory-50 p-5">
            <p className="mb-4 font-sans text-xs text-ink-700">
              {hasPassword
                ? 'Changing your sign-in email requires your current password. Other devices will be signed out.'
                : 'Set a password below before changing your email address.'}
            </p>
            {hasPassword && (
              <div className="sm:max-w-[calc(50%-0.625rem)]">
                <Input
                  label="Current Password (to confirm the new email)"
                  type="password"
                  autoComplete="current-password"
                  error={errors.currentPassword?.message}
                  {...register('currentPassword')}
                />
              </div>
            )}
          </div>
        )}

        {savedFeedback && (
          <div className="flex items-center gap-2 border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-maison-emerald">
            <Check className="h-4 w-4 shrink-0" />
            <span>Personal profile saved.</span>
          </div>
        )}

        {saveError && (
          <div className="border border-maison-burgundy/30 bg-maison-burgundy/10 px-4 py-3 font-sans text-xs text-maison-burgundy">
            {saveError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-sand-200 pt-6">
          <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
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
    <ChangePasswordForm hasPassword={hasPassword} />
    </>
  );
}

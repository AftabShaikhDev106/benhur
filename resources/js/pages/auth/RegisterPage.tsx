import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { router, usePage } from '@inertiajs/react';
import { Link } from '@/lib/navigation';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';
import type { SharedProps } from '@/types/inertia';

const registerSchema = z
  .object({
    firstName: z.string().trim().min(2, 'First name is required.'),
    lastName: z.string().trim().min(2, 'Last name is required.'),
    email: z.string().trim().email('Please provide a valid email address.'),
    phone: z
      .string()
      .trim()
      .regex(/^[+()\-\s0-9]{7,20}$/, 'Please provide a valid phone number.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(8, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'Please accept the terms of sale and privacy policy to continue.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      acceptTerms: false,
    },
  });

  const onSubmit = (values: RegisterFormValues) => {
    setFormError(null);
    router.post(
      '/register',
      {
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        password_confirmation: values.confirmPassword,
        acceptTerms: values.acceptTerms,
      },
      {
        onStart: () => setSubmitting(true),
        onFinish: () => setSubmitting(false),
        onError: (serverErrors) => {
          const rest = applyServerErrors(
            { ...serverErrors, ...(serverErrors.password_confirmation ? { confirmPassword: serverErrors.password_confirmation } : {}) },
            setError,
            ['firstName', 'lastName', 'email', 'phone', 'password', 'confirmPassword', 'acceptTerms'],
          );
          setFormError(rest.filter((m) => m !== serverErrors.password_confirmation)[0] ?? null);
        },
      },
    );
  };

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 sm:p-12">

          <EditorialHeading
            align="center"
            eyebrow="Private Client Registry"
            title="Create Your Profile"
            description="Create a private client account to track orders, save addresses and keep your wishlist across devices."
          />

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                placeholder="Aarav"
                error={errors.firstName?.message}
                {...register('firstName')}
              />
              <Input
                label="Last Name"
                placeholder="Mehta"
                error={errors.lastName?.message}
                {...register('lastName')}
              />
            </div>

            <Input
              label="Email Address"
              type="email"
              placeholder="aarav.mehta@example.com"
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

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
              >
                Password (Not Stored)
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  className={`w-full border bg-ivory-50 px-3.5 py-2.5 pr-11 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none transition-colors ${
                    errors.password ? 'border-maison-burgundy' : 'border-sand-200'
                  }`}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500 hit-area hover:text-ink-950"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 stroke-[1.4]" />
                  ) : (
                    <Eye className="h-4 w-4 stroke-[1.4]" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 font-sans text-xs text-maison-burgundy">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Input
              label="Confirm Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Repeat password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <div>
              <label className="flex cursor-pointer items-start gap-2.5 font-sans text-xs leading-relaxed text-ink-700">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-ink-950"
                  {...register('acceptTerms')}
                />
                <span>
                  I accept the Maison Benhur{' '}
                  <PolicyLink slug="terms-of-sale">terms of sale</PolicyLink> and{' '}
                  <PolicyLink slug="privacy-policy">privacy policy</PolicyLink>.
                </span>
              </label>
              {errors.acceptTerms && (
                <p className="mt-1 font-sans text-xs text-maison-burgundy">
                  {errors.acceptTerms.message}
                </p>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="border border-maison-burgundy/30 bg-maison-burgundy/10 px-4 py-2.5 font-sans text-xs text-maison-burgundy"
              >
                {formError}
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth size="lg" disabled={submitting}>
              {submitting ? 'Creating Profile…' : 'Create Profile'}
            </Button>
          </form>

          <p className="mt-8 text-center font-sans text-xs text-ink-500">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-ink-950 underline underline-offset-4 hover:text-gold-600"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Links a policy name to its page once published (opens a new tab so the form is kept); plain text until then. */
function PolicyLink({ slug, children }: { slug: string; children: React.ReactNode }) {
  const published = (usePage<SharedProps>().props.policies ?? []).some((p) => p.slug === slug);
  if (!published) return <>{children}</>;
  return (
    <a href={`/policies/${slug}`} target="_blank" rel="noopener" className="text-ink-950 underline underline-offset-4 hover:text-gold-600">
      {children}
    </a>
  );
}

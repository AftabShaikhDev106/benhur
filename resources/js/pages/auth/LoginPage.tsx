import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { router } from '@inertiajs/react';
import { Link, useSearchParams } from '@/lib/navigation';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';
import { useFlashFeedback } from '@/lib/useFlashFeedback';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+()\-\s0-9]{7,20}$/;

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .refine(
      (val) => EMAIL_REGEX.test(val) || PHONE_REGEX.test(val),
      'Please enter a valid email address or phone number.',
    ),
  password: z.string().min(1, 'Please enter your password.'),
  rememberMe: z.boolean(), // default (true) comes from the form's defaultValues
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface DemoAccount {
  identifier: string;
  password: string;
}

interface LoginPageProps {
  adminMode?: boolean;
  /** Present only in the `local` environment (seeded development accounts). */
  demoAccounts?: { customer: DemoAccount; admin: DemoAccount } | null;
}

export function LoginPage({ adminMode = false, demoAccounts = null }: LoginPageProps) {
  const [searchParams] = useSearchParams();
  const isAdminMode = adminMode || searchParams.get('mode') === 'admin';

  const [showPassword, setShowPassword] = useState(false);
  const flash = useFlashFeedback();
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
      rememberMe: true,
    },
  });

  // Laravel decides the destination (intended URL, account or atelier) after authenticating.
  const submitCredentials = (identifier: string, password: string, remember: boolean) => {
    setAuthError(null);
    router.post(
      '/login',
      { identifier, password, remember },
      {
        onStart: () => setSubmitting(true),
        onFinish: () => setSubmitting(false),
        onError: (serverErrors) => {
          const rest = applyServerErrors(serverErrors, setError, ['identifier', 'password']);
          if (rest.length > 0) setAuthError(rest[0]);
        },
      },
    );
  };

  const onSubmit = (values: LoginFormValues) =>
    submitCredentials(values.identifier, values.password, values.rememberMe);

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 sm:p-12">

          <EditorialHeading
            align="center"
            eyebrow={isAdminMode ? 'Maison Atelier Console' : 'Private Client Salon'}
            title={isAdminMode ? 'Atelier Console Access' : 'Sign In to Your Account'}
            description={
              isAdminMode
                ? 'Restricted to Maison Benhur atelier staff.'
                : 'Access your orders, saved addresses and private client services.'
            }
          />

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <Input
              label="Email or Phone"
              type="text"
              placeholder="camille.laurent@example.com or +91 98201 55148"
              error={errors.identifier?.message}
              {...register('identifier')}
            />

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Your password"
                  autoComplete="current-password"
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

            <div className="flex items-center justify-between gap-4">
              <label className="flex cursor-pointer items-center gap-2 font-sans text-xs text-ink-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-ink-950"
                  {...register('rememberMe')}
                />
                <span>Keep me signed in</span>
              </label>
              <Link to="/forgot-password" className="relative hit-area [--hit-x:0px] [--hit-y:4px] font-sans text-xs text-ink-700 underline underline-offset-4 hover:text-gold-600">
                Forgot your password?
              </Link>
            </div>

            {flash.message && flash.tone === 'success' && (
              <div className="border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-2.5 font-sans text-xs text-maison-emerald">
                {flash.message}
              </div>
            )}

            {authError && (
              <div className="border border-maison-burgundy/30 bg-maison-burgundy/10 px-4 py-2.5 font-sans text-xs text-maison-burgundy">
                {authError}
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth size="lg" disabled={submitting}>
              <Lock className="h-3.5 w-3.5" />
              {submitting ? 'Signing In…' : isAdminMode ? 'Enter Atelier Console' : 'Sign In'}
            </Button>
          </form>

          {/* One-click development accounts (local environment only) */}
          {demoAccounts && (
            <div className="mt-8 border-t border-sand-200 pt-6">
              <p className="mb-3 text-center font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Local Development Accounts
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() =>
                    submitCredentials(demoAccounts.customer.identifier, demoAccounts.customer.password, false)
                  }
                >
                  Demo Customer
                </Button>
                <Button
                  type="button"
                  variant="gold"
                  disabled={submitting}
                  onClick={() =>
                    submitCredentials(demoAccounts.admin.identifier, demoAccounts.admin.password, false)
                  }
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Demo Admin
                </Button>
              </div>
            </div>
          )}

          <p className="mt-8 text-center font-sans text-xs text-ink-500">
            New to Maison Benhur?{' '}
            <Link
              to="/register"
              className="text-ink-950 underline underline-offset-4 hover:text-gold-600"
            >
              Create an Account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

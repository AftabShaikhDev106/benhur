import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { useAuthStore } from '@/stores/authStore';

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
  password: z.string().min(4, 'Password must contain at least 4 characters.'),
  rememberMe: z.boolean().default(true),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const isAdminMode = searchParams.get('mode') === 'admin';
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const { session, loginCustomer, loginDemoCustomer, loginDemoAdmin } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: isAdminMode
        ? 'atelier-admin@maisonbenhur.example'
        : 'camille.laurent@example.com',
      password: '',
      rememberMe: true,
    },
  });

  useEffect(() => {
    if (session?.isAuthenticated) {
      if (session.role === 'admin') {
        navigate(fromPath && fromPath.startsWith('/admin') ? fromPath : '/admin/dashboard', {
          replace: true,
        });
      } else if (!isAdminMode) {
        navigate(fromPath && !fromPath.startsWith('/admin') ? fromPath : '/account', {
          replace: true,
        });
      }
    }
  }, [session, isAdminMode, fromPath, navigate]);

  const onSubmit = (values: LoginFormValues) => {
    setAuthError(null);
    setAuthSuccess(null);

    if (isAdminMode) {
      loginDemoAdmin();
      setAuthSuccess('Simulated admin session activated.');
      navigate('/admin/dashboard', { replace: true });
      return;
    }

    const result = loginCustomer(values.identifier, values.password);
    if (!result.success) {
      setAuthError(result.error ?? 'Unable to initiate simulated client session.');
      return;
    }

    setAuthSuccess('Simulated client session active.');
    navigate(fromPath && !fromPath.startsWith('/admin') ? fromPath : '/account', {
      replace: true,
    });
  };

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 sm:p-12">
          <div className="mb-4 flex justify-center">
            <Badge variant="gold">Phase 1 Demo Authentication</Badge>
          </div>

          <EditorialHeading
            align="center"
            eyebrow={isAdminMode ? 'Maison Atelier Console' : 'Private Client Salon'}
            title={isAdminMode ? 'Admin Demonstration Access' : 'Sign In to Your Account'}
            description="Frontend demonstration only: no real password verification, JWT, or server session is used. Passwords entered here are never stored."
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
                Password (Demo Only)
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter any 4+ characters"
                  className={`w-full border bg-ivory-50 px-3.5 py-2.5 pr-11 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none transition-colors ${
                    errors.password ? 'border-maison-burgundy' : 'border-sand-200'
                  }`}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-500 hover:text-ink-950"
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
                <span>Remember demo preference</span>
              </label>
              <span className="font-sans text-[11px] text-ink-400">Local Browser Mode</span>
            </div>

            {authError && (
              <div className="border border-maison-burgundy/30 bg-maison-burgundy/10 px-4 py-2.5 font-sans text-xs text-maison-burgundy">
                {authError}
              </div>
            )}

            {authSuccess && (
              <div className="border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-2.5 font-sans text-xs text-maison-emerald">
                {authSuccess}
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth size="lg">
              <Lock className="h-3.5 w-3.5" />
              {isAdminMode ? 'Enter Atelier Console' : 'Sign In (Demo)'}
            </Button>
          </form>

          {/* One-click simulation actions */}
          <div className="mt-8 border-t border-sand-200 pt-6">
            <p className="mb-3 text-center font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Instant Demo Profiles
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  loginDemoCustomer();
                  navigate('/account', { replace: true });
                }}
              >
                Demo Customer
              </Button>
              <Button
                type="button"
                variant="gold"
                onClick={() => {
                  loginDemoAdmin();
                  navigate('/admin/dashboard', { replace: true });
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Demo Admin
              </Button>
            </div>
          </div>

          <p className="mt-8 text-center font-sans text-xs text-ink-500">
            New to Maison Benhur?{' '}
            <Link
              to="/account/register"
              className="text-ink-950 underline underline-offset-4 hover:text-gold-600"
            >
              Create a Demo Client Profile
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

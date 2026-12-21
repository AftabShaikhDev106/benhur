import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { ArrowLeft, Check } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';
import { Link } from '@/lib/navigation';
import { useFlashFeedback } from '@/lib/useFlashFeedback';

const schema = z.object({ email: z.string().trim().email('Please enter a valid email address.') });
type Values = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const flash = useFlashFeedback();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = (values: Values) =>
    new Promise<void>((resolve) => {
      setFormError(null);
      router.post('/forgot-password', values, {
        preserveScroll: true,
        onError: (e) => {
          const rest = applyServerErrors(e, setError, ['email']);
          if (rest.length) setFormError(rest[0]);
        },
        onFinish: () => resolve(),
      });
    });

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 sm:p-12">
          <EditorialHeading
            align="center"
            eyebrow="Private Client Salon"
            title="Reset Your Password"
            description="Enter the email address of your account and we will send you a secure link to choose a new password."
          />
          {flash.message && flash.tone === 'success' ? (
            <div className="mt-8 flex items-start gap-2 border border-benhur-emerald/30 bg-benhur-emerald/10 px-4 py-3 font-sans text-xs text-benhur-emerald">
              <Check className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{flash.message}</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
              <Input label="Email Address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
              {formError && <p className="font-sans text-xs text-benhur-burgundy">{formError}</p>}
              <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send Reset Link'}
              </Button>
            </form>
          )}
          <div className="mt-8 text-center">
            <Link to="/login" className="editorial-link">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Sign In
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

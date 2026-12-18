import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';
import { Link } from '@/lib/navigation';

const schema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(8, 'Your password must be at least 8 characters.'),
    password_confirmation: z.string(),
  })
  .refine((v) => v.password === v.password_confirmation, {
    message: 'Passwords do not match.',
    path: ['password_confirmation'],
  });
type Values = z.infer<typeof schema>;

export function ResetPasswordPage({ token, email }: { token: string; email: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email, password: '', password_confirmation: '' },
  });

  const onSubmit = (values: Values) =>
    new Promise<void>((resolve) => {
      setFormError(null);
      router.post('/reset-password', { ...values, token }, {
        onError: (e) => {
          const rest = applyServerErrors(e, setError, ['email', 'password', 'password_confirmation']);
          if (rest.length) setFormError(rest[0]);
        },
        onFinish: () => resolve(),
      });
    });

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 sm:p-12">
          <EditorialHeading align="center" eyebrow="Private Client Salon" title="Choose a New Password"
            description="For your security, this link can be used once and expires 60 minutes after it was sent." />
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <Input label="Email Address" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
            <Input label="New Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
            <Input label="Confirm New Password" type="password" autoComplete="new-password" error={errors.password_confirmation?.message} {...register('password_confirmation')} />
            {formError && (
              <p className="flex items-center gap-2 font-sans text-xs text-maison-burgundy"><AlertCircle className="h-4 w-4" />{formError}</p>
            )}
            <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Set New Password'}
            </Button>
          </form>
          <p className="mt-6 text-center font-sans text-xs text-ink-500">
            Link expired? <Link to="/forgot-password" className="underline underline-offset-4">Request a new one</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

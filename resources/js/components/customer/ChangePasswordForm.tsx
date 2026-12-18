import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';

const makeSchema = (hasPassword: boolean) =>
  z
    .object({
      currentPassword: hasPassword ? z.string().min(1, 'Enter your current password.') : z.string(),
      password: z.string().min(8, 'Use at least 8 characters.'),
      password_confirmation: z.string(),
    })
    .refine((v) => v.password === v.password_confirmation, {
      path: ['password_confirmation'],
      message: 'The passwords do not match.',
    });

type Values = z.infer<ReturnType<typeof makeSchema>>;

/** Change (or, for imported clients, set) the account password. Server: Account\PasswordController. */
export function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(makeSchema(hasPassword)),
    defaultValues: { currentPassword: '', password: '', password_confirmation: '' },
  });

  const onSubmit = (values: Values) =>
    new Promise<void>((resolve) => {
      setDone(false);
      setFormError(null);
      router.put('/account/password', values, {
        preserveScroll: true,
        errorBag: 'password',
        onSuccess: () => {
          setDone(true);
          reset();
        },
        onError: (e) => {
          const rest = applyServerErrors(e, setError, ['currentPassword', 'password', 'password_confirmation']);
          if (rest.length) setFormError(rest[0]);
        },
        onFinish: () => resolve(),
      });
    });

  return (
    <div className="mt-8 border border-sand-200 bg-ivory-100 p-7 sm:p-10">
      <div className="border-b border-sand-200 pb-6">
        <p className="editorial-eyebrow">Security</p>
        <h2 className="mt-1 font-serif text-3xl text-ink-950">{hasPassword ? 'Change Password' : 'Set a Password'}</h2>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Changing your password signs you out on every other device.
        </p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6" noValidate>
        {hasPassword && (
          <div className="sm:max-w-[calc(50%-0.625rem)]">
            <Input label="Current Password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input label="New Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <Input label="Confirm New Password" type="password" autoComplete="new-password" error={errors.password_confirmation?.message} {...register('password_confirmation')} />
        </div>
        {done && (
          <div role="status" className="flex items-center gap-2 border border-maison-emerald/30 bg-maison-emerald/10 px-4 py-3 font-sans text-xs text-maison-emerald">
            <Check className="h-4 w-4 shrink-0" />
            <span>Your password has been changed. Other devices have been signed out.</span>
          </div>
        )}
        {formError && <p className="font-sans text-xs text-maison-burgundy">{formError}</p>}
        <div className="border-t border-sand-200 pt-6">
          <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Updating…' : hasPassword ? 'Change Password' : 'Set Password'}
          </Button>
        </div>
      </form>
    </div>
  );
}

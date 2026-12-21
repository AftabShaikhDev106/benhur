import { zodResolver } from '@hookform/resolvers/zod';
import { router } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Input } from '@/components/common/Input';
import { applyServerErrors } from '@/lib/forms';

const newsletterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

type NewsletterFormValues = z.infer<typeof newsletterSchema>;

export function NewsletterSection() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NewsletterFormValues>({
    resolver: zodResolver(newsletterSchema),
  });

  const onSubmit = ({ email }: NewsletterFormValues) =>
    new Promise<void>((resolve) => {
      setFormError(null);
      const normalized = email.toLowerCase();
      router.post(
        '/newsletter',
        { email: normalized, source: 'homepage' },
        {
          preserveScroll: true,
          preserveState: true,
          errorBag: 'newsletterHomepage',
          onSuccess: () => {
            setSubmittedEmail(normalized);
            reset();
          },
          onError: (e) => {
            const rest = applyServerErrors(e, setError, ['email']);
            if (rest.length) setFormError(rest[0]);
          },
          onFinish: () => resolve(),
        },
      );
    });

  return (
    <section className="bg-ivory-200/75 py-20 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-2xl border border-sand-200 bg-ivory-50 p-8 text-center sm:p-12">
          <EditorialHeading
            eyebrow="Le Salon Privé"
            title="Letters from Grasse"
            description="Receive private dispatches on seasonal harvests, numbered re-editions, and olfactory monographs from our master perfumers."
          />

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row sm:items-start"
            noValidate
          >
            <div className="flex-1 text-left">
              <Input
                type="email"
                placeholder="votre.nom@example.com"
                aria-label="Private Salon email address"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>
            <Button type="submit" variant="primary" className="sm:h-[42px] sm:shrink-0" disabled={isSubmitting}>
              {isSubmitting ? 'Subscribing…' : 'Subscribe'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </form>

          {formError && <p className="mt-4 font-sans text-xs text-benhur-burgundy">{formError}</p>}

          {submittedEmail && (
            <div className="mt-5 inline-flex items-center gap-2 border border-benhur-emerald/25 bg-benhur-emerald/10 px-4 py-2 font-sans text-xs text-benhur-emerald">
              <Check className="h-3.5 w-3.5" />
              <span>
                Almost there — check <strong>{submittedEmail}</strong> for a confirmation link. Your subscription starts once you confirm.
              </span>
            </div>
          )}

          <p className="mt-5 font-sans text-[11px] text-ink-500">
            We ask you to confirm by email. Every letter carries a link to unsubscribe.
          </p>
        </div>
      </div>
    </section>
  );
}

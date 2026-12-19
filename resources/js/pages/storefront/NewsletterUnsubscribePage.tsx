import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Link } from '@/lib/navigation';

interface NewsletterUnsubscribePageProps {
  email: string;
  unsubscribed: boolean;
  /** The signed URL of this page; the confirmation is posted back to it. */
  action: string;
}

/** Reached from the signed link in a Salon letter. Nothing changes until the reader confirms. */
export function NewsletterUnsubscribePage({ email, unsubscribed, action }: NewsletterUnsubscribePageProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    setSubmitting(true);
    setError(null);
    router.post(action, {}, {
      preserveScroll: true,
      onError: (errors) => setError(errors.request ?? 'We could not update your preferences. Please try again.'),
      onFinish: () => setSubmitting(false),
    });
  };

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 text-center sm:p-12">
          <EditorialHeading
            align="center"
            eyebrow="Le Salon Privé"
            title={unsubscribed ? 'You Have Left the Salon' : 'Leave the Private Salon?'}
            description={
              unsubscribed
                ? `${email} will no longer receive letters from Grasse. You may rejoin from our homepage at any time; we will ask you to confirm by email.`
                : `Confirm that ${email} should no longer receive letters from Grasse.`
            }
          />
          {unsubscribed ? (
            <div className="mt-8 inline-flex items-center gap-2 border border-maison-emerald/25 bg-maison-emerald/10 px-4 py-2 font-sans text-xs text-maison-emerald">
              <Check className="h-3.5 w-3.5" />
              <span>Unsubscribed</span>
            </div>
          ) : (
            <div className="mt-8">
              <Button type="button" variant="primary" size="lg" fullWidth disabled={submitting} onClick={confirm}>
                {submitting ? 'Updating…' : 'Unsubscribe'}
              </Button>
              {error && <p role="alert" className="mt-4 font-sans text-xs text-maison-burgundy">{error}</p>}
            </div>
          )}
          <div className="mt-8">
            <Link to="/" className="editorial-link">Return to the Maison</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

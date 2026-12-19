import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { Link } from '@/lib/navigation';

type ConfirmState = 'ready' | 'confirmed' | 'subscribed' | 'used' | 'expired';

interface NewsletterConfirmPageProps {
  state: ConfirmState;
  email: string | null;
  /** Signed URL of this page; confirmation is posted back to it (only when state = ready). */
  action: string | null;
}

const COPY: Record<ConfirmState, { title: string; body: (email: string | null) => string }> = {
  ready: { title: 'Confirm Your Subscription', body: (e) => `Confirm that ${e} should receive Letters from Grasse.` },
  confirmed: { title: 'Welcome to the Salon', body: (e) => `${e} is now subscribed. Every letter carries a link to unsubscribe.` },
  subscribed: { title: 'Already Subscribed', body: (e) => `${e} is already on the Private Salon list.` },
  used: {
    title: 'Link No Longer Valid',
    body: () => 'This confirmation link has already been used or replaced by a newer one. Use the most recent email, or subscribe again from our homepage.',
  },
  expired: {
    title: 'Link Expired',
    body: () => 'This confirmation link has expired. Subscribe again from our homepage and we will send you a new one.',
  },
};

/** Double opt-in landing page. Nothing changes until the reader presses Confirm. */
export function NewsletterConfirmPage({ state, email, action }: NewsletterConfirmPageProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = COPY[state];

  const confirm = () => {
    if (!action) return;
    setSubmitting(true);
    setError(null);
    router.post(action, {}, {
      preserveScroll: true,
      onError: (errors) => setError(errors.request ?? 'We could not confirm your subscription. Please try again.'),
      onFinish: () => setSubmitting(false),
    });
  };

  return (
    <section className="py-16 lg:py-24">
      <div className="editorial-container">
        <div className="mx-auto max-w-lg border border-sand-200 bg-ivory-50 p-8 text-center sm:p-12">
          <EditorialHeading align="center" eyebrow="Le Salon Privé" title={copy.title} description={copy.body(email)} />
          {state === 'ready' && (
            <div className="mt-8">
              <Button type="button" variant="primary" size="lg" fullWidth disabled={submitting} onClick={confirm}>
                {submitting ? 'Confirming…' : 'Confirm Subscription'}
              </Button>
              {error && <p role="alert" className="mt-4 font-sans text-xs text-maison-burgundy">{error}</p>}
            </div>
          )}
          {(state === 'confirmed' || state === 'subscribed') && (
            <div role="status" className="mt-8 inline-flex items-center gap-2 border border-maison-emerald/25 bg-maison-emerald/10 px-4 py-2 font-sans text-xs text-maison-emerald">
              <Check className="h-3.5 w-3.5" />
              <span>Subscribed</span>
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

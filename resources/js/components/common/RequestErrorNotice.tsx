import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Shows the `request` error Laravel attaches when an Inertia form post was
 * throttled (429), expired (419) or refused (403) — see bootstrap/app.php.
 * Rendered by the layouts so forms that do not display it themselves (bag,
 * wishlist, addresses…) never fail silently.
 */
/** `errors.request`, or `errors.<bag>.request` for forms posted with an errorBag. */
function requestError(errors: unknown): string | null {
  if (!errors || typeof errors !== 'object') return null;
  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    if (key === 'request' && typeof value === 'string') return value;
    if (value && typeof value === 'object') {
      const nested = (value as Record<string, unknown>).request;
      if (typeof nested === 'string') return nested;
    }
  }
  return null;
}

export function RequestErrorNotice() {
  const message = requestError(usePage().props.errors);
  const [visible, setVisible] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    setVisible(message);
    const timer = window.setTimeout(() => setVisible(null), 8000);
    return () => window.clearTimeout(timer);
  }, [message]);

  if (!visible) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-[90] mx-auto flex max-w-md items-start justify-between gap-4 border border-ink-800 bg-ink-950 px-5 py-4 font-sans text-xs leading-relaxed text-ivory-50"
    >
      <span>{visible}</span>
      <button
        type="button"
        onClick={() => setVisible(null)}
        aria-label="Dismiss message"
        className="-m-2 shrink-0 p-2 text-ivory-50/70 hover:text-ivory-50 focus-visible:outline focus-visible:outline-1 focus-visible:outline-gold-400"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

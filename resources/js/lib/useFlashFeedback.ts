import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { SharedProps } from '@/types/inertia';

/**
 * Surfaces Laravel session flash messages (`flash.success` / `flash.error`)
 * from the latest response. Each response carries a new `flash` object, so a
 * dismissed message stays hidden only until the server reports something new.
 */
export function useFlashFeedback() {
  const { flash } = usePage<SharedProps>().props;
  const [dismissed, setDismissed] = useState<SharedProps['flash'] | null>(null);
  const visible = dismissed !== flash;

  return {
    message: visible ? (flash.error ?? flash.success) : null,
    tone: flash.error ? ('error' as const) : ('success' as const),
    dismiss: () => setDismissed(flash),
  };
}

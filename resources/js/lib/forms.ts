import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Maps Laravel validation errors (Inertia `onError` payload) onto React Hook
 * Form fields so server-side validation messages render exactly where the
 * client-side Zod messages do. Unknown keys are returned for a form-level banner.
 */
export function applyServerErrors<T extends FieldValues>(
  errors: Record<string, string>,
  setError: UseFormSetError<T>,
  knownFields: readonly Path<T>[],
): string[] {
  const unmatched: string[] = [];
  for (const [key, message] of Object.entries(errors)) {
    if ((knownFields as readonly string[]).includes(key)) {
      setError(key as Path<T>, { type: 'server', message });
    } else {
      unmatched.push(message);
    }
  }
  return unmatched;
}

import type { UserSession } from '@/types';

/** Props shared on every Inertia response by App\Http\Middleware\HandleInertiaRequests. */
export interface SharedProps {
  [key: string]: unknown;
  auth: { user: UserSession | null };
  routeParams: Record<string, string>;
  flash: { success: string | null; error: string | null };
}

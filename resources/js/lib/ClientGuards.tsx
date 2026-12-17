/**
 * TEMPORARY (migration step 1): client-side guards preserved from the React
 * Router era while authentication is still simulated in localStorage.
 * Replaced by Laravel `auth` / `admin` middleware in the authentication step.
 */
import type { ReactNode } from 'react';
import { Navigate, useLocation } from '@/lib/navigation';
import { useAuthStore } from '@/stores/authStore';

export function RequireCustomerAuth({ children }: { children: ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const location = useLocation();
  if (!session || !session.isAuthenticated) {
    return <Navigate to="/account/login" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

export function RequireAdminAuth({ children }: { children: ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const location = useLocation();
  if (!session || !session.isAuthenticated || session.role !== 'admin') {
    return <Navigate to="/login?mode=admin" state={{ from: location.pathname }} replace />;
  }
  return <>{children}</>;
}

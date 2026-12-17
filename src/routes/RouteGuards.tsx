import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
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

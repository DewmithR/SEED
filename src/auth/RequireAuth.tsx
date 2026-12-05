import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { devPreviewEnabled } from '../lib/devPreview';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Dev-only preview: see src/lib/devPreview.ts. Always false in production builds
  // and turns off automatically once Firebase is configured.
  if (devPreviewEnabled) return <>{children}</>;

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-surface-lowest text-ink-muted text-body-md">
        Loading SEED…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <>{children}</>;
}

export function RequireRole({ role, children }: { role: 'officer'; children: ReactNode }) {
  const { role: current } = useAuth();
  // UX guard only. Real enforcement = Firestore security rules + backend token checks.
  if (devPreviewEnabled) return <>{children}</>;
  if (current !== role) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

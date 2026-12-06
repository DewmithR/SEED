import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, firebaseConfigured } from '../firebase';
import type { Role } from '../types';

interface AuthContextValue {
  user: User | null;
  role: Role;
  loading: boolean;
  firebaseConfigured: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  role: 'grower',
  loading: true,
  firebaseConfigured: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>('grower');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          // Role comes from a Firebase custom claim set by your backend (Admin SDK),
          // NOT from anything the client can write. Security rules enforce it server-side.
          const token = await u.getIdTokenResult();
          setRole(token.claims.role === 'officer' ? 'officer' : 'grower');
        } catch {
          setRole('grower');
        }
      } else {
        setRole('grower');
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, role, loading, firebaseConfigured }),
    [user, role, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

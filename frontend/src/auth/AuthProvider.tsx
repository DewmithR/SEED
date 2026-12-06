import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../firebase';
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

// First Google sign-in has no users/{uid} doc yet. Create the grower profile once so
// every screen has something to read. Officer roles are never set from the client.
async function ensureProfile(user: User): Promise<void> {
  if (!firebaseConfigured) return;
  try {
    const ref = doc(db, 'users', user.uid);
    const snapshot = await getDoc(ref);
    if (snapshot.exists()) return;
    await setDoc(ref, {
      full_name: user.displayName ?? '',
      username: user.email?.split('@')[0] ?? '',
      role: 'grower',
      preferred_lang: 'en',
      avatar_url: user.photoURL ?? '',
      preferences: { area_unit: 'perches', notifications: true, weather_auto: true },
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch {
    // Rules/network may block this; the UI still renders and Settings can retry.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>('grower');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await ensureProfile(nextUser);
        try {
          // Role comes from a Firebase custom claim set by your backend (Admin SDK),
          // NOT from anything the client can write. Security rules enforce it server-side.
          const token = await nextUser.getIdTokenResult();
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

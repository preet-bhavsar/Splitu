import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import { useAppStore } from '@/store/useAppStore';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  isConfigured: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured && Boolean(auth));

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      setAuthLoading(false);
      useAppStore.getState().clearSessionState();
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        useAppStore.getState().clearSessionState();
      } else {
        useAppStore.setState({
          isAuthenticated: true,
          authMode: 'firebase',
          currentUserId: fbUser.uid,
        });
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    useAppStore.getState().clearSessionState();
  };

  return (
    <AuthContext.Provider value={{ user, authLoading, isConfigured: isFirebaseConfigured, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}

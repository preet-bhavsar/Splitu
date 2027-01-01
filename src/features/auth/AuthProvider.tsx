import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { registerPushToken } from '@/lib/notifications';
import type { ProfileRow } from '@/types/database.types';

export interface AppAuthUser {
  id: string;
  uid: string;
  email: string | null;
  displayName: string | null;
}

interface AuthContextValue {
  session: { user: AppAuthUser } | null;
  user: AppAuthUser | null;
  profile: ProfileRow | null;
  loading: boolean;
  configured: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  profile: null,
  loading: true,
  configured: false,
  refreshProfile: async () => {},
  signOut: async () => {},
});

const DEFAULT_PREFS = {
  expense_added: true,
  expense_updated: true,
  settlement_activity: true,
  group_invites: true,
  payment_reminders: true,
};

function mapProfile(id: string, data: Record<string, unknown>): ProfileRow {
  return {
    id,
    display_name: String(data.name ?? data.display_name ?? 'Splittu User'),
    email: (data.email as string | null) ?? null,
    phone: (data.phone as string | null) ?? null,
    avatar_path: (data.avatarPath as string | null) ?? null,
    upi_id: (data.upiId as string | null) ?? null,
    default_currency: String(data.currency ?? 'INR'),
    notification_prefs: (data.notificationPrefs as ProfileRow['notification_prefs']) ?? DEFAULT_PREFS,
    onboarding_completed: Boolean(data.onboardingCompleted ?? true),
    is_deleted: Boolean(data.isDeleted ?? false),
    created_at: String(data.createdAt ?? new Date().toISOString()),
    updated_at: String(data.updatedAt ?? new Date().toISOString()),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (fbUser: User) => {
    if (!db) return;
    const refDoc = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      setProfile(mapProfile(snap.id, snap.data() as Record<string, unknown>));
      return;
    }
    const nowIso = new Date().toISOString();
    const initial = {
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Splittu User',
      email: fbUser.email ?? '',
      currency: 'INR',
      avatarColor: '#059669',
      onboardingCompleted: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await setDoc(refDoc, initial);
    setProfile(mapProfile(fbUser.uid, initial));
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await fetchProfile(nextUser);
        void registerPushToken(nextUser.uid);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const refreshProfile = async () => {
    if (user) await fetchProfile(user);
  };

  const signOut = async () => {
    if (auth) await fbSignOut(auth);
    setUser(null);
    setProfile(null);
  };

  const appUser: AppAuthUser | null = user
    ? { id: user.uid, uid: user.uid, email: user.email, displayName: user.displayName }
    : null;

  return (
    <AuthContext.Provider
      value={{
        session: appUser ? { user: appUser } : null,
        user: appUser,
        profile,
        loading,
        configured: isFirebaseConfigured,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

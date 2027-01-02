import React, { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { formatAuthError } from '@/lib/authErrors';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import { ensureUserProfile } from '@/services/firestoreService';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  label: string;
  disabled?: boolean;
  onSuccess: () => void;
  onError: (message: string) => void;
}

export function GoogleAuthButton({
  label,
  disabled = false,
  onSuccess,
  onError,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured || !auth) {
      onError(
        'Firebase Authentication is not configured. Add VITE_FIREBASE_* keys to web/.env.local before signing in with Google.',
      );
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      await ensureUserProfile({
        uid: user.uid,
        name: user.displayName || user.email?.split('@')[0] || 'Paymigo Member',
        email: user.email || '',
        photoURL: user.photoURL ?? null,
      });
      onSuccess();
    } catch (err) {
      onError(formatAuthError(err, 'google'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleGoogleSignIn()}
      disabled={disabled || loading}
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#303034] bg-[#222225] px-5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:border-[#404047] hover:bg-[#2C2C31] active:bg-[#1B1B1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7A00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#FF7A00] border-t-transparent" />
      ) : (
        <GoogleLogo />
      )}
      <span>{loading ? 'Connecting to Google…' : label}</span>
    </button>
  );
}

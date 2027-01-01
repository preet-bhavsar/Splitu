import { FirebaseError } from 'firebase/app';

export function formatAuthError(
  err: unknown,
  context: 'login' | 'signup' | 'reset' | 'google',
): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return 'Invalid email or password. Please check your credentials and try again.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please sign in instead.';
      case 'auth/weak-password':
        return 'Password is too weak. Please use at least 8 characters.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Please wait a few minutes and try again.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact support.';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in popup was closed before finishing. Please try again.';
      case 'auth/cancelled-popup-request':
        return 'Another sign-in popup is already open. Please finish or close it first.';
      case 'auth/popup-blocked':
        return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized for Google Sign-In. Add it under Firebase Console → Authentication → Settings → Authorized domains.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using a different sign-in method. Please sign in with your email and password.';
      case 'auth/operation-not-allowed':
        return context === 'google'
          ? 'Google Sign-In is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method → Google.'
          : 'Email/password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method.';
      case 'auth/network-request-failed':
        return 'Network error while reaching Firebase Authentication. Check your internet connection.';
      case 'auth/configuration-not-found':
        return 'Firebase Authentication is not initialized for this project yet. Enable Email/Password and Google in Firebase Console.';
      default:
        return context === 'google'
          ? `Google sign-in failed (${err.code}).`
          : context === 'login'
            ? `Sign in failed (${err.code}).`
            : context === 'signup'
              ? `Account creation failed (${err.code}).`
              : `Could not send reset email (${err.code}).`;
    }
  }
  if (err instanceof Error) return err.message;
  return 'Authentication failed. Please try again.';
}

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import type { z } from 'zod';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { GoogleAuthButton } from '@/components/features/GoogleAuthButton';
import { BrandLogo, Button, Card, Field, Input } from '@/components/ui';
import { signupSchema } from '@/core/validation/schemas';
import { formatAuthError } from '@/lib/authErrors';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import { ensureUserProfile } from '@/services/firestoreService';
import { getPendingInviteToken } from '@/services/invitationService';
import { useAppStore } from '@/store/useAppStore';

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const navigate = useNavigate();
  const pushToast = useAppStore((s) => s.pushToast);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const navigateAfterAuth = () => {
    const pendingToken = getPendingInviteToken();
    navigate(pendingToken ? `/invite/${encodeURIComponent(pendingToken)}` : '/dashboard', {
      replace: true,
    });
  };

  const onSubmit = async (values: SignupValues) => {
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      const msg =
        'Firebase Authentication is not configured. Add VITE_FIREBASE_* keys to web/.env.local before creating an account.';
      setAuthError(msg);
      pushToast(msg, 'error');
      return;
    }

    try {
      const cleanName = values.name.trim();
      const cleanEmail = values.email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, values.password);
      await updateProfile(cred.user, { displayName: cleanName });
      await ensureUserProfile({
        uid: cred.user.uid,
        name: cleanName,
        email: cleanEmail,
      });
      pushToast('Account created successfully!');
      navigateAfterAuth();
    } catch (err) {
      const msg = formatAuthError(err, 'signup');
      setAuthError(msg);
      pushToast(msg, 'error');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0D] px-4 py-10">
      <Link to="/" className="mb-8">
        <BrandLogo size="lg" showTagline />
      </Link>
      <Card className="w-full max-w-md p-7">
        <h1 className="text-2xl font-extrabold text-white">Create your account</h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">Start splitting expenses accurately with Paymigo.</p>

        {authError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#F04438]/35 bg-[#F04438]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF8A80]"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#F04438]" />
            <span>{authError}</span>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="mt-6 space-y-4" noValidate>
          <Field label="Full name" error={errors.name?.message}>
            <Input
              placeholder="e.g. Preet Singh"
              autoComplete="name"
              {...register('name')}
              error={Boolean(errors.name)}
            />
          </Field>
          <Field label="Email address" error={errors.email?.message}>
            <Input
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              {...register('email')}
              error={Boolean(errors.email)}
            />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <Input
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              {...register('password')}
              error={Boolean(errors.password)}
            />
          </Field>
          <Field label="Confirm password" error={errors.confirmPassword?.message}>
            <Input
              type="password"
              placeholder="Re-enter password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              error={Boolean(errors.confirmPassword)}
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Create Free Account
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#303034]" />
          <span className="text-xs font-semibold uppercase tracking-wide text-[#71717A]">or</span>
          <div className="h-px flex-1 bg-[#303034]" />
        </div>

        <GoogleAuthButton
          label="Sign up with Google"
          disabled={isSubmitting}
          onSuccess={() => {
            setAuthError(null);
            pushToast('Signed in with Google');
            navigateAfterAuth();
          }}
          onError={(msg) => {
            setAuthError(msg);
            pushToast(msg, 'error');
          }}
        />

        <p className="mt-6 text-center text-sm text-[#A1A1AA]">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[#FF7A00] hover:text-[#FF9933]">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}

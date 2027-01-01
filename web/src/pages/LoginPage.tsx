import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import type { z } from 'zod';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { GoogleAuthButton } from '@/components/features/GoogleAuthButton';
import { BrandLogo, Button, Card, Field, Input } from '@/components/ui';
import { loginSchema } from '@/core/validation/schemas';
import { formatAuthError } from '@/lib/authErrors';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import { getPendingInviteToken } from '@/services/invitationService';
import { useAppStore } from '@/store/useAppStore';

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const pushToast = useAppStore((s) => s.pushToast);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const navigateAfterAuth = () => {
    const pendingToken = getPendingInviteToken();
    if (pendingToken) {
      navigate(`/invite/${encodeURIComponent(pendingToken)}`, { replace: true });
      return;
    }
    const fromState = (location.state as { from?: string } | null)?.from;
    const safeTarget =
      fromState && fromState.startsWith('/') && !fromState.startsWith('//')
        ? fromState
        : '/dashboard';
    navigate(safeTarget, { replace: true });
  };

  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      const msg =
        'Firebase Authentication is not configured. Add VITE_FIREBASE_* keys to web/.env.local before signing in.';
      setAuthError(msg);
      pushToast(msg, 'error');
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, values.email.trim(), values.password);
      pushToast('Signed in successfully');
      navigateAfterAuth();
    } catch (err) {
      const msg = formatAuthError(err, 'login');
      setAuthError(msg);
      pushToast(msg, 'error');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <Link to="/" className="mb-8">
        <BrandLogo size="lg" showTagline />
      </Link>
      <Card className="w-full max-w-md p-7">
        <h1 className="text-2xl font-extrabold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to manage your shared expenses.</p>

        {authError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-rose-600" />
            <span>{authError}</span>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="mt-6 space-y-4" noValidate>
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
              placeholder="Enter your password"
              autoComplete="current-password"
              {...register('password')}
              error={Boolean(errors.password)}
            />
          </Field>
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Sign In
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <GoogleAuthButton
          label="Continue with Google"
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

        <p className="mt-6 text-center text-sm text-slate-500">
          Don’t have an account?{' '}
          <Link to="/signup" className="font-bold text-emerald-600 hover:text-emerald-700">
            Create one
          </Link>
        </p>
      </Card>
    </div>
  );
}

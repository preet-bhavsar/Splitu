import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, MailCheck } from 'lucide-react';
import type { z } from 'zod';
import { sendPasswordResetEmail } from 'firebase/auth';
import { BrandLogo, Button, Card, Field, Input } from '@/components/ui';
import { forgotPasswordSchema } from '@/core/validation/schemas';
import { formatAuthError } from '@/lib/authErrors';
import { auth, isFirebaseConfigured } from '@/lib/firebase';
import { useAppStore } from '@/store/useAppStore';

type FormValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pushToast = useAppStore((s) => s.pushToast);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async (values: FormValues) => {
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      const msg =
        'Firebase Authentication is not configured. Add VITE_FIREBASE_* keys to web/.env.local.';
      setAuthError(msg);
      pushToast(msg, 'error');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, values.email.trim());
      setSent(true);
    } catch (err) {
      const msg = formatAuthError(err, 'reset');
      setAuthError(msg);
      pushToast(msg, 'error');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <Link to="/" className="mb-8">
        <BrandLogo size="lg" />
      </Link>
      <Card className="w-full max-w-md p-7">
        {sent ? (
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <MailCheck size={28} />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">Check your email</h1>
            <p className="mt-2 text-sm text-slate-500">
              If an account matches that email, Firebase sent a password reset link.
            </p>
            <Link to="/login" className="mt-6 w-full">
              <Button className="w-full">Back to Login</Button>
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-slate-900">Reset password</h1>
            <p className="mt-1 text-sm text-slate-500">
              Enter your registered email and we will send recovery instructions.
            </p>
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
                <Input type="email" placeholder="you@example.com" {...register('email')} error={Boolean(errors.email)} />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                Send Reset Link
              </Button>
            </form>
            <Link to="/login" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
              <ArrowLeft size={15} /> Back to login
            </Link>
          </>
        )}
      </Card>
    </div>
  );
}

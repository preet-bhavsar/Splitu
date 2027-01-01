import React, { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { QRCodeSVG } from 'qrcode.react';
import type { z } from 'zod';
import { Avatar, Button, Card, Field, Input, PageHeader } from '@/components/ui';
import { profileSchema } from '@/core/validation/schemas';
import { isValidUpiId } from '@/core/upi/upi';
import { useAppStore } from '@/store/useAppStore';

type FormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { currentUserId, users, updateProfile } = useAppStore();
  const user = users.find((u) => u.id === currentUserId);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      upiId: user?.upiId ?? '',
    },
  });

  const watchedUpi = watch('upiId');
  const qrUri = useMemo(() => {
    if (!watchedUpi || !isValidUpiId(watchedUpi)) return null;
    return `upi://pay?pa=${encodeURIComponent(watchedUpi.trim())}&pn=${encodeURIComponent(user?.name ?? 'Splitu User')}&cu=INR`;
  }, [watchedUpi, user?.name]);

  const onSubmit = (values: FormValues) => {
    updateProfile({
      name: values.name,
      phone: values.phone || undefined,
      upiId: values.upiId || undefined,
    });
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="User Profile" subtitle="Manage your personal details and UPI payment handle." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 p-6">
          <div className="mb-6 flex items-center gap-4">
            <Avatar name={user?.name ?? 'User'} color={user?.avatarColor} size="lg" />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
            <Field label="Full name" error={errors.name?.message}>
              <Input {...register('name')} error={Boolean(errors.name)} />
            </Field>
            <Field label="Phone number (optional)" error={errors.phone?.message}>
              <Input {...register('phone')} placeholder="+91 98765 43210" />
            </Field>
            <Field
              label="UPI ID"
              error={errors.upiId?.message}
              hint="Friends will see this UPI ID when settling balances with you."
            >
              <Input {...register('upiId')} placeholder="yourname@okicici" error={Boolean(errors.upiId)} />
            </Field>
            <div className="pt-2">
              <Button type="submit" size="lg">Save Profile</Button>
            </div>
          </form>
        </Card>

        <Card className="flex flex-col items-center justify-center text-center p-6">
          <h3 className="text-sm font-bold text-slate-900">Your Personal UPI QR</h3>
          <p className="mt-1 text-xs text-slate-500">Friends can scan this to pay you directly.</p>
          {qrUri ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <QRCodeSVG value={qrUri} size={156} />
            </div>
          ) : (
            <div className="mt-5 flex h-40 w-40 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-500">
              Add a valid UPI ID to preview your QR code
            </div>
          )}
          <p className="mt-4 text-xs font-semibold text-emerald-700">{watchedUpi || 'No UPI ID set'}</p>
        </Card>
      </div>
    </div>
  );
}

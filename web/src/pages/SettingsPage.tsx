import React from 'react';
import { Database, ShieldCheck } from 'lucide-react';
import { Badge, Card, PageHeader } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { isFirebaseConfigured } from '@/lib/firebase';

export function SettingsPage() {
  const { notificationSettings, updateNotificationSettings } = useAppStore();

  const toggles: Array<{ key: keyof typeof notificationSettings; label: string; desc: string }> = [
    { key: 'expenseAdded', label: 'New expenses', desc: 'Alert me when someone adds a bill to my group.' },
    { key: 'expenseUpdated', label: 'Expense updates', desc: 'Notify me when an expense amount or split is edited.' },
    { key: 'paymentRequests', label: 'Payment requests', desc: 'Receive gentle reminders when balances are due.' },
    { key: 'settlementUpdates', label: 'Settlement confirmations', desc: 'Notify when a payment is recorded or confirmed.' },
    { key: 'groupActivity', label: 'Group invitations & activity', desc: 'Updates when members join or leave groups.' },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="Manage notification preferences and backend connection status." />

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database size={18} className="text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Backend Status</h2>
          </div>
          <Badge tone={isFirebaseConfigured ? 'emerald' : 'rose'}>
            {isFirebaseConfigured ? 'Firebase Connected' : 'Not Configured'}
          </Badge>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          {isFirebaseConfigured
            ? 'Connected to Firebase Authentication and Cloud Firestore (Spark free plan) with Firestore Security Rules. Invitation emails and token verification run through Netlify Functions and Resend.'
            : 'Firebase environment variables (VITE_FIREBASE_*) are missing. Authentication and cloud data are disabled until configured in web/.env.local.'}
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-700">
          <ShieldCheck size={15} /> Zero API keys or service-account credentials exposed in frontend code.
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-base font-bold text-slate-900">Notification Preferences</h2>
        <div className="divide-y divide-slate-100">
          {toggles.map((t) => (
            <label key={t.key} className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-slate-900">{t.label}</p>
                <p className="text-xs text-slate-500">{t.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={notificationSettings[t.key]}
                onChange={(e) => updateNotificationSettings({ [t.key]: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </label>
          ))}
        </div>
      </Card>
    </div>
  );
}

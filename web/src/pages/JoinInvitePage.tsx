import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Users } from 'lucide-react';
import { Badge, BrandLogo, Button, Card } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import {
  acceptCloudInvitation,
  previewCloudInvitation,
  setPendingInviteToken,
} from '@/services/invitationService';
import { useAppStore } from '@/store/useAppStore';
import { formatDateShort } from '@/lib/utils';
import type { InvitePreview } from '@/types/models';

export function JoinInvitePage() {
  const params = useParams();
  const token = (params.token ?? params.code ?? '').trim();
  const navigate = useNavigate();
  const { user, authLoading } = useAuth();
  const isAuthenticated = Boolean(user);
  const pushToast = useAppStore((s) => s.pushToast);

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    const load = async () => {
      if (!token) {
        if (active) {
          setPreview({ status: 'invalid', message: 'Missing invitation token.' });
          setLoading(false);
        }
        return;
      }

      const res = await previewCloudInvitation(token);
      if (active) {
        setPreview(res);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [token, authLoading, user?.uid]);

  const handleAuthRedirect = (target: '/login' | '/signup') => {
    setPendingInviteToken(token);
    navigate(target);
  };

  const handleAccept = async () => {
    if (!isAuthenticated) {
      handleAuthRedirect('/login');
      return;
    }
    setAccepting(true);
    try {
      const res = await acceptCloudInvitation(token);
      if (!res.ok) {
        pushToast(res.message ?? 'Could not accept invitation', 'error');
        setPreview((prev) =>
          prev
            ? { ...prev, status: res.status as InvitePreview['status'], message: res.message }
            : prev,
        );
        return;
      }
      setPendingInviteToken(null);
      pushToast(res.message ?? 'Joined group!');
      navigate(`/groups/${res.group_id}`);
    } finally {
      setAccepting(false);
    }
  };

  const statusMeta = {
    valid: { tone: 'emerald' as const, label: 'Valid Invitation', icon: CheckCircle2 },
    already_member: { tone: 'sky' as const, label: 'Already a Member', icon: CheckCircle2 },
    expired: { tone: 'amber' as const, label: 'Expired', icon: Clock },
    exhausted: { tone: 'amber' as const, label: 'Max Uses Reached', icon: AlertCircle },
    revoked: { tone: 'rose' as const, label: 'Revoked', icon: AlertCircle },
    invalid: { tone: 'rose' as const, label: 'Invalid Link', icon: AlertCircle },
  }[preview?.status ?? 'invalid'];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <Link to="/" className="mb-8">
        <BrandLogo size="lg" showTagline />
      </Link>

      <Card className="w-full max-w-md p-6 sm:p-8 text-center">
        {loading ? (
          <div className="py-8">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
            <p className="mt-4 text-sm font-medium text-slate-500">Verifying invitation…</p>
          </div>
        ) : !preview || ['invalid', 'expired', 'revoked', 'exhausted'].includes(preview.status) ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <statusMeta.icon size={28} />
            </div>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
            <h1 className="text-xl font-extrabold text-slate-900">
              {preview?.group_name ? preview.group_name : 'Invitation unavailable'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {preview?.message ??
                (preview?.status === 'expired'
                  ? 'This invitation link has expired. Ask a group admin for a new link.'
                  : preview?.status === 'revoked'
                    ? 'This invitation link was revoked by a group admin.'
                    : preview?.status === 'exhausted'
                      ? 'This invitation link has reached its maximum number of uses.'
                      : 'This invitation link is invalid or no longer exists.')}
            </p>
            <Link to={isAuthenticated ? '/dashboard' : '/'} className="block pt-2">
              <Button className="w-full">{isAuthenticated ? 'Go to Dashboard' : 'Back to Splitu'}</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Users size={28} />
            </div>
            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>

            <div>
              <p className="text-xs font-semibold text-slate-500">
                <strong className="text-slate-800">{preview.inviter_name}</strong> invited you to join
              </p>
              <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{preview.group_name}</h1>
              {preview.group_description ? (
                <p className="mt-1.5 text-sm text-slate-600">{preview.group_description}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Category</p>
                <p className="mt-0.5 font-bold capitalize text-slate-900">{preview.group_type ?? 'Group'}</p>
              </div>
              <div>
                <p className="text-slate-500">Members</p>
                <p className="mt-0.5 font-bold text-slate-900">{preview.member_count ?? 0}</p>
              </div>
              {preview.expires_at ? (
                <div className="col-span-2 border-t border-slate-200/70 pt-2">
                  <p className="text-slate-500">
                    Valid until <strong className="text-slate-800">{formatDateShort(preview.expires_at)}</strong>
                  </p>
                </div>
              ) : null}
            </div>

            {preview.status === 'already_member' ? (
              <Button
                size="lg"
                className="w-full"
                onClick={() => navigate(`/groups/${preview.group_id}`)}
              >
                Open Group
              </Button>
            ) : isAuthenticated ? (
              <Button size="lg" className="w-full" loading={accepting} onClick={() => void handleAccept()}>
                Accept Invitation & Join Group
              </Button>
            ) : (
              <div className="space-y-2.5 pt-1">
                <Button size="lg" className="w-full" onClick={() => handleAuthRedirect('/signup')}>
                  Create Account to Join
                </Button>
                <Button variant="outline" size="lg" className="w-full" onClick={() => handleAuthRedirect('/login')}>
                  Log In to Existing Account
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

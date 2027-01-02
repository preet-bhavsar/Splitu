import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Mail,
  MessageCircle,
  Plus,
  Send,
  Share2,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, EmptyState, Input, Select } from '@/components/ui';
import {
  buildEmailShareUrl,
  buildInviteUrl,
  buildWhatsAppShareUrl,
  copyToClipboard,
  shareNativeOrCopy,
} from '@/lib/share';
import { isFirebaseConfigured } from '@/lib/firebase';
import {
  createCloudInvitation,
  listCloudInvitations,
  revokeCloudInvitation,
  sendGroupInviteEmailCloud,
} from '@/services/invitationService';
import { useAppStore } from '@/store/useAppStore';
import { formatDateShort } from '@/lib/utils';
import type { Group, GroupInvitation } from '@/types/models';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function effectiveStatus(inv: GroupInvitation): 'active' | 'expired' | 'revoked' | 'exhausted' {
  if (inv.status === 'revoked') return 'revoked';
  if (new Date(inv.expiresAt) < new Date()) return 'expired';
  if (inv.status === 'exhausted' || inv.useCount >= inv.maxUses) return 'exhausted';
  return 'active';
}

export function GroupInvitesPanel({ group }: { group: Group }) {
  const {
    invitations: localInvitations,
    createInvitation: createLocalInvitation,
    revokeInvitation: revokeLocalInvitation,
    pushToast,
    currentUserId,
  } = useAppStore();

  const [cloudInvites, setCloudInvites] = useState<GroupInvitation[]>([]);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [creating, setCreating] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [emailTtlHours, setEmailTtlHours] = useState(168);
  const [emailFeedback, setEmailFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [ttlHours, setTtlHours] = useState(168); // 7 days default
  const [maxUses, setMaxUses] = useState(25);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);
  const [latestGeneratedUrl, setLatestGeneratedUrl] = useState<{
    id: string;
    url: string;
    invitedEmail?: string;
    emailSubmitted?: boolean;
    emailId?: string | null;
  } | null>(null);

  const myRole = group.members.find((m) => m.userId === currentUserId)?.role;
  const canManage = !isFirebaseConfigured || myRole === 'owner' || myRole === 'admin';

  const loadCloud = async () => {
    if (!isFirebaseConfigured) return;
    setLoading(true);
    try {
      const list = await listCloudInvitations(group.id);
      setCloudInvites(list);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load invitations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group.id]);

  const invitations = isFirebaseConfigured
    ? cloudInvites
    : localInvitations.filter((i) => i.groupId === group.id);

  const handleSendInviteEmail = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setEmailFeedback(null);

    if (!canManage) {
      const msg = 'Only group owners and admins can send email invitations.';
      setEmailFeedback({ type: 'error', message: msg });
      pushToast(msg, 'error');
      return;
    }

    const normalized = inviteEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setEmailFeedback({
        type: 'error',
        message: "Please enter a valid friend's email address.",
      });
      return;
    }

    if (!isFirebaseConfigured) {
      const msg =
        'Email delivery requires Firebase + Netlify Functions + Resend setup. Add VITE_FIREBASE_* keys to web/.env.local, set RESEND_API_KEY and Firebase Admin credentials in Netlify Environment Variables, and deploy to Netlify (or run "npx netlify-cli dev"). No email was sent.';
      setEmailFeedback({ type: 'error', message: msg });
      pushToast('Firebase & Netlify Functions not configured — no email sent.', 'error');
      return;
    }

    setSendingEmail(true);
    try {
      const res = await sendGroupInviteEmailCloud({
        groupId: group.id,
        recipientEmail: normalized,
        ttlHours: emailTtlHours,
      });
      setCloudInvites((prev) => [res.invitation, ...prev]);
      setLatestGeneratedUrl({
        id: res.invitation.id,
        url: res.shareUrl,
        invitedEmail: normalized,
        emailSubmitted: true,
        emailId: res.invitation.emailId,
      });
      setInviteEmail('');
      const msg = `Invitation email submitted to Resend for ${normalized}${res.invitation.emailId ? ` (ref: ${res.invitation.emailId})` : ''}. Inbox delivery is confirmed only after Resend webhook updates status to Delivered.`;
      setEmailFeedback({ type: 'success', message: msg });
      pushToast(`Email submitted to Resend for ${normalized}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send invitation email.';
      setEmailFeedback({ type: 'error', message: msg });
      pushToast(msg, 'error');
      // Refresh list so any failed email audit record returned by the server appears honestly
      void loadCloud();
    } finally {
      setSendingEmail(false);
    }
  };

  const handleGenerate = async () => {
    if (!canManage) {
      pushToast('Only group owners and admins can generate invitations.', 'error');
      return;
    }
    setCreating(true);
    try {
      if (isFirebaseConfigured) {
        const res = await createCloudInvitation({ groupId: group.id, ttlHours, maxUses });
        setCloudInvites((prev) => [res.invitation, ...prev]);
        setLatestGeneratedUrl({ id: res.invitation.id, url: res.shareUrl });
        pushToast('New secure invitation link generated!');
      } else {
        const inv = createLocalInvitation(group.id, ttlHours, maxUses);
        setLatestGeneratedUrl({ id: inv.id, url: buildInviteUrl(inv.code) });
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not create invitation link', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (id: string, url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(id);
      pushToast('Invitation link copied!');
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      pushToast('Could not copy automatically — please copy the link manually.', 'error');
    }
  };

  const handleNativeShare = async (url: string) => {
    const result = await shareNativeOrCopy(group.name, url);
    if (result === 'copied') pushToast('Invitation link copied for sharing!');
    else if (result === 'failed') pushToast('Sharing is unavailable on this browser.', 'error');
  };

  const handleRevoke = async () => {
    if (!revokeTargetId) return;
    try {
      if (isFirebaseConfigured) {
        await revokeCloudInvitation(revokeTargetId);
        setCloudInvites((prev) =>
          prev.map((i) =>
            i.id === revokeTargetId ? { ...i, status: 'revoked', revokedAt: new Date().toISOString() } : i,
          ),
        );
        pushToast('Invitation link revoked', 'info');
      } else {
        revokeLocalInvitation(revokeTargetId);
      }
      if (latestGeneratedUrl?.id === revokeTargetId) setLatestGeneratedUrl(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not revoke invitation', 'error');
    } finally {
      setRevokeTargetId(null);
    }
  };

  return (
    <div className="space-y-4">
      {!isFirebaseConfigured ? (
        <Card className="flex items-start gap-3 border-[#FF7A00]/35 bg-[#FF7A00]/10 p-4">
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-[#FF9933]" />
          <div className="text-xs leading-relaxed text-[#FFD0A0]">
            <strong>Local Mode active:</strong> Real email invitations run on Netlify Functions + Resend (<code className="rounded bg-[#FF7A00]/20 px-1">RESEND_API_KEY</code> env var) on the free Firebase Spark plan. Configure <code className="rounded bg-[#FF7A00]/20 px-1">VITE_FIREBASE_*</code> in <code className="rounded bg-[#FF7A00]/20 px-1">web/.env.local</code> and deploy to Netlify to enable cloud invitations.
          </div>
        </Card>
      ) : null}

      {/* Direct Email Invitation Card (Resend + Netlify Functions) */}
      <Card className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-white">Invite Friend by Email</h3>
          <p className="text-xs text-[#A1A1AA]">
            Send a secure single-use invitation email via Resend (<code className="rounded bg-[#222225] px-1">onboarding@resend.dev</code> during initial testing — registered Resend email only).
          </p>
        </div>

        <form onSubmit={(e) => void handleSendInviteEmail(e)} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
            <div>
              <label htmlFor="invite-friend-email" className="mb-1 block text-xs font-semibold text-[#A1A1AA]">
                Friend&apos;s email address
              </label>
              <Input
                id="invite-friend-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => {
                  setInviteEmail(e.target.value);
                  if (emailFeedback) setEmailFeedback(null);
                }}
                placeholder="Enter friend's email address"
                disabled={sendingEmail || !canManage}
                error={emailFeedback?.type === 'error'}
                autoComplete="email"
              />
            </div>

            <div>
              <label htmlFor="invite-email-ttl" className="mb-1 block text-xs font-semibold text-[#A1A1AA]">
                Expires in
              </label>
              <Select
                id="invite-email-ttl"
                value={String(emailTtlHours)}
                onChange={(e) => setEmailTtlHours(Number(e.target.value))}
                disabled={sendingEmail || !canManage}
              >
                <option value="24">24 hours</option>
                <option value="168">7 days</option>
                <option value="720">30 days</option>
              </Select>
            </div>

            <Button
              type="submit"
              loading={sendingEmail}
              disabled={!canManage}
              className="h-11 w-full sm:w-auto"
            >
              <Send size={15} /> {sendingEmail ? 'Sending…' : 'Invite Friend'}
            </Button>
          </div>

          {emailFeedback ? (
            <div
              role={emailFeedback.type === 'error' ? 'alert' : 'status'}
              className={
                emailFeedback.type === 'success'
                  ? 'flex items-start gap-2 rounded-xl border border-[#FF7A00]/35 bg-[#FF7A00]/15 px-3.5 py-2.5 text-xs font-medium text-[#FFB366]'
                  : 'flex items-start gap-2 rounded-xl border border-[#F04438]/35 bg-[#F04438]/10 px-3.5 py-2.5 text-xs font-medium text-[#FF8A80]'
              }
            >
              {emailFeedback.type === 'success' ? (
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#FF7A00]" />
              ) : (
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#F04438]" />
              )}
              <span>{emailFeedback.message}</span>
            </div>
          ) : null}
        </form>
      </Card>

      {/* Generator Card */}
      <Card className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-white">Shareable Invite Links</h3>
            <p className="text-xs text-[#A1A1AA]">
              Generate cryptographically secure, expiring links. Only hashes are stored in Cloud Firestore.
            </p>
          </div>
          <Button onClick={() => void handleGenerate()} loading={creating} disabled={!canManage} className="w-full sm:w-auto">
            <Plus size={16} /> Generate New Link
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#303034] pt-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A1A1AA]">Link expiration</label>
            <Select value={String(ttlHours)} onChange={(e) => setTtlHours(Number(e.target.value))}>
              <option value="24">24 hours</option>
              <option value="168">7 days (Recommended)</option>
              <option value="720">30 days</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A1A1AA]">Maximum uses</label>
            <Select value={String(maxUses)} onChange={(e) => setMaxUses(Number(e.target.value))}>
              <option value="1">1 use (single friend)</option>
              <option value="10">10 uses</option>
              <option value="25">25 uses</option>
              <option value="100">100 uses</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Highlighted freshly generated shareable URL */}
      {latestGeneratedUrl ? (
        <Card className="space-y-3 border-[#FF7A00]/35 bg-[#FF7A00]/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-[#FFB366]">
              {latestGeneratedUrl.emailSubmitted
                ? `Email Submitted to Resend for ${latestGeneratedUrl.invitedEmail}`
                : 'Ready to Share'}
            </p>
            <Badge tone={latestGeneratedUrl.emailSubmitted ? 'sky' : 'emerald'}>
              {latestGeneratedUrl.emailSubmitted ? 'Submitted' : 'New Link'}
            </Badge>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              readOnly
              value={latestGeneratedUrl.url}
              onFocus={(e) => e.currentTarget.select()}
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#FF7A00]/35 bg-[#171719] px-3 text-xs font-semibold text-white"
            />
            <Button
              size="sm"
              onClick={() => void handleCopy(latestGeneratedUrl.id, latestGeneratedUrl.url)}
              className="shrink-0"
            >
              {copiedId === latestGeneratedUrl.id ? <Check size={14} /> : <Copy size={14} />}
              {copiedId === latestGeneratedUrl.id ? 'Copied' : 'Copy Link'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={buildWhatsAppShareUrl(group.name, latestGeneratedUrl.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              <MessageCircle size={14} /> Share on WhatsApp
            </a>
            <a
              href={buildEmailShareUrl(group.name, latestGeneratedUrl.url)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#303034] bg-[#171719] px-3.5 text-xs font-bold text-white hover:bg-[#222225]"
            >
              <Mail size={14} /> Share via Email
            </a>
            <Button size="sm" variant="outline" onClick={() => void handleNativeShare(latestGeneratedUrl.url)}>
              <Share2 size={14} /> Share…
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Invitations List */}
      {loading ? (
        <Card className="py-10 text-center text-sm text-[#A1A1AA]">Loading invitations…</Card>
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={<Link2 size={24} />}
          title="No invitations yet"
          description="Generate a secure invitation link above to invite friends to this group."
          action={
            <Button onClick={() => void handleGenerate()} loading={creating} disabled={!canManage}>
              <Plus size={15} /> Generate New Link
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {invitations.map((inv) => {
            const st = effectiveStatus(inv);
            const tone =
              st === 'active'
                ? 'emerald'
                : st === 'expired' || st === 'exhausted'
                  ? 'amber'
                  : 'rose';
            const shareUrl = inv.code ? buildInviteUrl(inv.code) : '';

            return (
              <Card key={inv.id} className="space-y-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={tone} className="capitalize">{st}</Badge>
                      {inv.acceptedAt ? (
                        <Badge tone="emerald">Accepted</Badge>
                      ) : inv.emailStatus === 'delivered' ? (
                        <Badge tone="emerald">Delivered</Badge>
                      ) : inv.emailStatus === 'submitted' ? (
                        <Badge tone="sky">Submitted</Badge>
                      ) : inv.emailStatus === 'failed' ? (
                        <Badge tone="rose">Failed</Badge>
                      ) : inv.emailStatus === 'sending' ? (
                        <Badge tone="amber">Sending…</Badge>
                      ) : (
                        <Badge tone="neutral">Link Only</Badge>
                      )}
                      {inv.invitedEmail ? (
                        <Badge tone="sky">For {inv.invitedEmail}</Badge>
                      ) : null}
                      <span className="text-xs font-semibold text-[#A1A1AA]">
                        Uses: {inv.useCount} / {inv.maxUses}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#A1A1AA]">
                      Created {formatDateShort(inv.createdAt)} · Expires {formatDateShort(inv.expiresAt)}
                      {inv.sentAt ? ` · Submitted ${formatDateShort(inv.sentAt)}` : ''}
                      {inv.deliveredAt ? ` · Delivered ${formatDateShort(inv.deliveredAt)}` : ''}
                      {inv.acceptedAt ? ` · Accepted ${formatDateShort(inv.acceptedAt)}` : ''}
                      {inv.revokedAt ? ` · Revoked ${formatDateShort(inv.revokedAt)}` : ''}
                    </p>
                    {inv.emailStatus === 'failed' && inv.emailError ? (
                      <p className="mt-1 text-xs font-medium text-[#F04438]">
                        Delivery error: {inv.emailError}
                      </p>
                    ) : null}
                    {shareUrl ? (
                      <p className="mt-1 truncate text-xs font-medium text-[#FF9933]">{shareUrl}</p>
                    ) : st === 'active' ? (
                      <p className="mt-1 text-xs italic text-[#71717A]">
                        Link hidden for security after session ended — generate a new link to share.
                      </p>
                    ) : null}
                  </div>

                  {st === 'active' && canManage ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRevokeTargetId(inv.id)}
                      className="self-start text-[#F04438] hover:bg-[#F04438]/10 hover:text-[#FF6B60]"
                    >
                      <Trash2 size={14} /> Revoke
                    </Button>
                  ) : null}
                </div>

                {st === 'active' && shareUrl ? (
                  <div className="flex flex-wrap gap-2 border-t border-[#303034] pt-3">
                    <Button size="sm" variant="secondary" onClick={() => void handleCopy(inv.id, shareUrl)}>
                      {copiedId === inv.id ? <Check size={14} /> : <Copy size={14} />}
                      {copiedId === inv.id ? 'Copied' : 'Copy Link'}
                    </Button>
                    <a
                      href={buildWhatsAppShareUrl(group.name, shareUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#303034] bg-[#171719] px-3 text-xs font-semibold text-white hover:bg-[#222225]"
                    >
                      <MessageCircle size={14} className="text-[#25D366]" /> WhatsApp
                    </a>
                    <a
                      href={buildEmailShareUrl(group.name, shareUrl)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#303034] bg-[#171719] px-3 text-xs font-semibold text-white hover:bg-[#222225]"
                    >
                      <Mail size={14} /> Email
                    </a>
                    <Button size="sm" variant="outline" onClick={() => void handleNativeShare(shareUrl)}>
                      <Share2 size={14} /> Share
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(revokeTargetId)}
        onClose={() => setRevokeTargetId(null)}
        onConfirm={() => void handleRevoke()}
        title="Revoke invitation link?"
        description="Anyone who opens this link afterward will see that it has been revoked and cannot join the group."
        confirmLabel="Revoke Link"
        danger
      />
    </div>
  );
}


import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Mail, Plus, X } from 'lucide-react';
import { z } from 'zod';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { groupSchema } from '@/core/validation/schemas';
import { isFirebaseConfigured } from '@/lib/firebase';
import { createGroupWithMembersCloud, lookupUserByEmailCloud } from '@/services/firestoreService';
import { cacheInviteToken, sendGroupInviteEmailCloud } from '@/services/invitationService';
import { useAppStore } from '@/store/useAppStore';

type FormValues = z.infer<typeof groupSchema>;

const emailValidator = z.string().trim().toLowerCase().email('Please enter a valid email address.');

interface PendingMember {
  email: string;
  name: string;
  uid?: string; // present ONLY when verified registered user exists
  avatarColor: string;
  photoURL?: string | null;
  status: 'existing' | 'pending_invite';
}

const FALLBACK_COLORS = ['#0284C7', '#7C3AED', '#E11D48', '#D97706', '#0D9488'];

export function CreateGroupPage() {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const { users, currentUserId, pushToast } = useAppStore();
  const currentUser = users.find((u) => u.id === currentUserId);
  const myEmail = (currentUser?.email || authUser?.email || '').trim().toLowerCase();

  const [emailInput, setEmailInput] = useState('');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberSuccess, setMemberSuccess] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [pendingMembers, setPendingMembers] = useState<PendingMember[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: '', description: '', category: 'Friends', simplifyDebts: true },
  });

  const handleAddMember = async () => {
    setMemberError(null);
    setMemberSuccess(null);

    const parsed = emailValidator.safeParse(emailInput);
    if (!parsed.success) {
      setMemberError(parsed.error.issues[0]?.message ?? 'Please enter a valid email address.');
      return;
    }

    const email = parsed.data;

    if (!isFirebaseConfigured || !authUser) {
      setMemberError('Please sign in with Firebase Authentication to look up and add members.');
      return;
    }

    // Prevent adding yourself (creator is automatically added as owner)
    if (myEmail && myEmail === email) {
      setMemberError('You are automatically added as the group owner.');
      return;
    }

    // Prevent duplicate email entries
    if (pendingMembers.some((m) => m.email.toLowerCase() === email)) {
      setMemberError('This email is already in the member list.');
      return;
    }

    setLookingUp(true);
    try {
      const res = await lookupUserByEmailCloud(email);
      if (res.exists) {
        if (pendingMembers.some((m) => m.uid && m.uid === res.user.uid)) {
          setMemberError('This user is already in the member list.');
          return;
        }
        setPendingMembers((prev) => [
          ...prev,
          {
            email: res.user.email.trim().toLowerCase(),
            name: res.user.name,
            uid: res.user.uid,
            avatarColor: res.user.avatarColor || '#059669',
            photoURL: res.user.photoURL ?? null,
            status: 'existing',
          },
        ]);
        setMemberSuccess(`${res.user.name} is registered on Splitu and will be added to this group.`);
      } else {
        setPendingMembers((prev) => [
          ...prev,
          {
            email,
            name: email.split('@')[0],
            avatarColor: FALLBACK_COLORS[prev.length % FALLBACK_COLORS.length],
            status: 'pending_invite',
          },
        ]);
        setMemberSuccess(
          `No Splitu account found for ${email} — a pending invitation link will be created instead.`,
        );
      }
      setEmailInput('');
    } catch (err) {
      setMemberError(
        err instanceof Error ? err.message : 'Unable to check this email. Please try again.',
      );
    } finally {
      setLookingUp(false);
    }
  };

  const handleRemoveMember = (email: string) => {
    setPendingMembers((prev) => prev.filter((m) => m.email !== email));
    setMemberError(null);
    setMemberSuccess(null);
  };

  const onSubmit = async (values: FormValues) => {
    if (!isFirebaseConfigured || !authUser) {
      pushToast('Please sign in first to create a group.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const existingMemberUids = [
        ...new Set(
          pendingMembers
            .filter((m) => m.status === 'existing' && m.uid)
            .map((m) => m.uid!),
        ),
      ];
      const pendingEmails = [
        ...new Set(
          pendingMembers
            .filter((m) => m.status === 'pending_invite')
            .map((m) => m.email.trim().toLowerCase()),
        ),
      ];

      const result = await createGroupWithMembersCloud({
        name: values.name,
        description: values.description,
        category: values.category,
        simplifyDebts: values.simplifyDebts,
        existingMemberUids,
        pendingEmails,
      });

      // Cache generated raw invitation tokens in sessionStorage solely for immediate copying/sharing
      for (const inv of result.invitations) {
        cacheInviteToken(inv.id, inv.token);
      }

      // Actually submit invitation emails via Netlify Function + Resend SDK
      if (result.invitations.length > 0) {
        const submitted: string[] = [];
        const failed: Array<{ email: string; error: string }> = [];

        for (const inv of result.invitations) {
          try {
            const sent = await sendGroupInviteEmailCloud({
              groupId: result.groupId,
              recipientEmail: inv.email,
              existingInviteId: inv.id,
            });
            cacheInviteToken(sent.invitation.id, sent.rawToken);
            submitted.push(inv.email);
          } catch (emailErr) {
            failed.push({
              email: inv.email,
              error: emailErr instanceof Error ? emailErr.message : 'Email delivery failed.',
            });
          }
        }

        if (failed.length === 0) {
          pushToast(
            `Group "${values.name}" created! Invitation email submitted to Resend for ${submitted.join(', ')}.`,
          );
        } else if (submitted.length > 0) {
          pushToast(
            `Group created. Submitted: ${submitted.join(', ')}. Failed: ${failed.map((f) => `${f.email} (${f.error})`).join('; ')}`,
            'error',
          );
        } else {
          pushToast(
            `Group "${values.name}" created, but invitation email failed: ${failed[0].error}`,
            'error',
          );
        }
      } else {
        pushToast(`Group "${values.name}" created!`);
      }
      navigate(`/groups/${result.groupId}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not create group. Try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        to="/groups"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Back to Groups
      </Link>
      <PageHeader
        title="Create Group"
        subtitle="Organize shared expenses for a trip, flat, office team, or family."
      />

      <Card className="p-6">
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-5">
          <Field label="Group name" error={errors.name?.message}>
            <Input
              placeholder="e.g. Manali Road Trip"
              {...register('name')}
              error={Boolean(errors.name)}
            />
          </Field>

          <Field label="Category" error={errors.category?.message}>
            <Select {...register('category')}>
              {(['Friends', 'Travel', 'Home', 'Office', 'Family', 'Other'] as const).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Description (optional)" error={errors.description?.message}>
            <Textarea rows={2} placeholder="What is this group for?" {...register('description')} />
          </Field>

          {/* Add Members by Email */}
          <Field
            label="Add members (optional)"
            hint="Registered friends join right away. Unregistered emails receive a pending invitation link."
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (memberError) setMemberError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddMember();
                    }
                  }}
                  placeholder="Enter friend's email address"
                  className="pl-10"
                  error={Boolean(memberError)}
                  disabled={lookingUp}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={lookingUp}
                onClick={() => void handleAddMember()}
                className="sm:w-auto"
              >
                <Plus size={16} /> Add
              </Button>
            </div>

            {memberError ? (
              <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                {memberError}
              </p>
            ) : null}

            {memberSuccess ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700" role="status">
                <CheckCircle2 size={14} /> {memberSuccess}
              </p>
            ) : null}

            {/* Added Members List */}
            {pendingMembers.length > 0 ? (
              <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Selected Members ({pendingMembers.length})
                </p>
                {pendingMembers.map((member) => (
                  <div
                    key={member.email}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        name={member.name}
                        color={member.avatarColor}
                        photoURL={member.photoURL}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {member.status === 'existing' ? member.name : member.email}
                        </p>
                        {member.status === 'existing' ? (
                          <p className="truncate text-xs text-slate-500">{member.email}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={member.status === 'existing' ? 'emerald' : 'amber'}>
                        {member.status === 'existing' ? 'Existing user' : 'Invitation pending'}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member.email)}
                        aria-label={`Remove ${member.email}`}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </Field>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <input
              type="checkbox"
              {...register('simplifyDebts')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">Enable Smart Settlement</p>
              <p className="text-xs text-slate-500">
                Automatically simplifies debt chains to minimize transfers while preserving exact balances.
              </p>
            </div>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate('/groups')}>
              Cancel
            </Button>
            <Button type="submit" size="lg" loading={submitting}>
              Create Group
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

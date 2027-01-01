import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { buildInviteUrl } from '@/lib/share';
import type { GroupInvitation, InvitePreview } from '@/types/models';

const SESSION_TOKENS_KEY = 'splitu-invite-tokens-session';
const PENDING_INVITE_KEY = 'splitu-pending-invite-token';
const FUNCTIONS_BASE = '/.netlify/functions';

/**
 * Caches raw tokens returned ONCE by Netlify Functions in the creator's sessionStorage
 * solely so they can re-copy/share during the current tab session.
 * Never used as the invitation database — Cloud Firestore stores SHA-256 token hashes.
 */
export function cacheInviteToken(inviteId: string, token: string): void {
  try {
    const raw = sessionStorage.getItem(SESSION_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[inviteId] = token;
    sessionStorage.setItem(SESSION_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getCachedInviteToken(inviteId: string): string | null {
  try {
    const raw = sessionStorage.getItem(SESSION_TOKENS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[inviteId] ?? null;
  } catch {
    return null;
  }
}

export function setPendingInviteToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(PENDING_INVITE_KEY, token);
    else sessionStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // Ignore
  }
}

export function getPendingInviteToken(): string | null {
  try {
    return sessionStorage.getItem(PENDING_INVITE_KEY);
  } catch {
    return null;
  }
}

async function getAuthHeaders(required: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth?.currentUser;
  if (!user) {
    if (required) {
      throw new Error('Please sign in first to perform this action.');
    }
    return headers;
  }
  const idToken = await user.getIdToken();
  headers.Authorization = `Bearer ${idToken}`;
  return headers;
}

async function callNetlifyFunction<T>(
  name: string,
  body: Record<string, unknown>,
  options: { requireAuth?: boolean } = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const headers = await getAuthHeaders(options.requireAuth ?? true);

  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Could not reach Netlify Functions. Run "npx netlify-cli dev" inside web/ for local testing or deploy to Netlify.',
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (res.status === 404 || res.status === 502 || res.status === 500) {
      throw new Error(
        'Netlify Functions are not running. Start them with "npm run dev:netlify" (or "cd web; netlify dev") and open http://localhost:8888.',
      );
    }
    throw new Error(`Unexpected response from server (${res.status}).`);
  }

  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function createCloudInvitation(params: {
  groupId: string;
  ttlHours?: number;
  maxUses?: number;
}): Promise<{ invitation: GroupInvitation; rawToken: string; shareUrl: string }> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to web/.env.local.');
  }

  type Resp = {
    id: string;
    groupId: string;
    token: string;
    shareUrl?: string;
    createdBy: string;
    createdAt: string;
    expiresAt: string;
    maxUses: number;
    usesCount: number;
    status: 'active' | 'revoked' | 'exhausted';
    revokedAt: string | null;
    error?: string;
  };

  const { ok, data } = await callNetlifyFunction<Resp>(
    'create-group-invite',
    {
      groupId: params.groupId,
      ttlHours: params.ttlHours ?? 168,
      maxUses: params.maxUses ?? 25,
    },
    { requireAuth: true },
  );

  if (!ok) {
    throw new Error(data.error || 'Could not create invitation link.');
  }

  cacheInviteToken(data.id, data.token);

  return {
    invitation: {
      id: data.id,
      groupId: data.groupId,
      code: data.token,
      createdBy: data.createdBy,
      createdAt: data.createdAt,
      expiresAt: data.expiresAt,
      maxUses: data.maxUses,
      useCount: data.usesCount,
      status: data.status,
      emailStatus: 'link_only',
      emailId: null,
      emailError: null,
      sentAt: null,
      revokedAt: data.revokedAt,
    },
    rawToken: data.token,
    shareUrl: data.shareUrl || buildInviteUrl(data.token),
  };
}

export async function sendGroupInviteEmailCloud(params: {
  groupId: string;
  recipientEmail: string;
  ttlHours?: number;
  existingInviteId?: string;
}): Promise<{ invitation: GroupInvitation; rawToken: string; shareUrl: string }> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Firebase is not configured yet. Add VITE_FIREBASE_* keys to web/.env.local, configure RESEND_API_KEY and Firebase Admin credentials in Netlify Environment Variables, and deploy to Netlify (or run "npx netlify-cli dev").',
    );
  }

  type Resp = {
    id: string;
    groupId: string;
    token: string;
    shareUrl: string;
    invitedEmail: string;
    createdBy: string;
    createdAt: string;
    expiresAt: string;
    maxUses: number;
    usesCount: number;
    status: 'active' | 'revoked' | 'exhausted';
    emailStatus: 'submitted' | 'delivered';
    emailId: string;
    sentAt: string;
    deliveredAt?: string | null;
    acceptedAt?: string | null;
    revokedAt: string | null;
    error?: string;
  };

  const { ok, data } = await callNetlifyFunction<Resp>(
    'send-group-invite',
    {
      groupId: params.groupId,
      recipientEmail: params.recipientEmail.trim().toLowerCase(),
      ttlHours: params.ttlHours ?? 168,
      ...(params.existingInviteId ? { existingInviteId: params.existingInviteId } : {}),
    },
    { requireAuth: true },
  );

  if (!ok) {
    throw new Error(data.error || 'Failed to submit invitation email.');
  }

  cacheInviteToken(data.id, data.token);

  return {
    invitation: {
      id: data.id,
      groupId: data.groupId,
      code: data.token,
      invitedEmail: data.invitedEmail,
      createdBy: data.createdBy,
      createdAt: data.createdAt,
      expiresAt: data.expiresAt,
      maxUses: data.maxUses,
      useCount: data.usesCount,
      status: data.status,
      emailStatus: data.emailStatus === 'delivered' ? 'delivered' : 'submitted',
      emailId: data.emailId,
      emailError: null,
      sentAt: data.sentAt,
      deliveredAt: data.deliveredAt ?? null,
      acceptedAt: data.acceptedAt ?? null,
      revokedAt: data.revokedAt,
    },
    rawToken: data.token,
    shareUrl: data.shareUrl || buildInviteUrl(data.token),
  };
}

export async function listCloudInvitations(groupId: string): Promise<GroupInvitation[]> {
  if (!isFirebaseConfigured || !db) return [];
  const q = query(
    collection(db, 'groupInvitations'),
    where('groupId', '==', groupId),
    orderBy('createdAt', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const row = d.data();
    const rawEmailStatus = String(row.emailStatus ?? 'link_only');
    const normalizedEmailStatus: GroupInvitation['emailStatus'] =
      rawEmailStatus === 'delivered'
        ? 'delivered'
        : rawEmailStatus === 'submitted' || rawEmailStatus === 'sent'
          ? 'submitted'
          : rawEmailStatus === 'failed'
            ? 'failed'
            : rawEmailStatus === 'sending'
              ? 'sending'
              : 'link_only';
    return {
      id: d.id,
      groupId: String(row.groupId),
      code: getCachedInviteToken(d.id) ?? '',
      invitedEmail: (row.invitedEmail as string | undefined) ?? undefined,
      createdBy: String(row.createdBy),
      createdAt: String(row.createdAt),
      expiresAt: String(row.expiresAt),
      maxUses: Number(row.maxUses ?? 25),
      useCount: Number(row.usesCount ?? 0),
      status: row.status as GroupInvitation['status'],
      emailStatus: normalizedEmailStatus,
      emailId: (row.emailId as string | null) ?? null,
      emailError: (row.emailError as string | null) ?? null,
      sentAt: (row.sentAt as string | null) ?? null,
      deliveredAt: (row.deliveredAt as string | null) ?? null,
      acceptedAt: (row.acceptedAt as string | null) ?? null,
      acceptedBy: (row.acceptedBy as string | null) ?? null,
      revokedAt: (row.revokedAt as string | null) ?? null,
    };
  });
}

export async function revokeCloudInvitation(inviteId: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  const { ok, data } = await callNetlifyFunction<{ ok?: boolean; error?: string }>(
    'revoke-group-invite',
    { inviteId },
    { requireAuth: true },
  );
  if (!ok) {
    throw new Error(data.error || 'Could not revoke invitation.');
  }
}

export async function previewCloudInvitation(rawToken: string): Promise<InvitePreview> {
  if (!isFirebaseConfigured) {
    return { status: 'invalid', message: 'Firebase is not configured.' };
  }
  try {
    const { data } = await callNetlifyFunction<InvitePreview>(
      'preview-group-invite',
      { token: rawToken },
      { requireAuth: false },
    );
    return data;
  } catch (err) {
    return {
      status: 'invalid',
      message: err instanceof Error ? err.message : 'Could not verify invitation link.',
    };
  }
}

export async function acceptCloudInvitation(rawToken: string): Promise<{
  ok: boolean;
  status: string;
  group_id?: string;
  group_name?: string;
  message?: string;
}> {
  if (!isFirebaseConfigured || !auth) {
    return { ok: false, status: 'invalid', message: 'Firebase is not configured.' };
  }
  try {
    const { data } = await callNetlifyFunction<{
      ok: boolean;
      status: string;
      group_id?: string;
      group_name?: string;
      message?: string;
    }>('accept-group-invite', { token: rawToken }, { requireAuth: true });
    return data;
  } catch (err) {
    return {
      ok: false,
      status: 'invalid',
      message: err instanceof Error ? err.message : 'Could not accept invitation.',
    };
  }
}

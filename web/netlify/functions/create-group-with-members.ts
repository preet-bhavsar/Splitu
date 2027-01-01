import type { Handler } from '@netlify/functions';
import {
  AuthError,
  ServerConfigError,
  getAdminAuth,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import {
  EMAIL_RE,
  generateInviteToken,
  jsonResponse,
  methodNotAllowed,
  parseJsonBody,
} from './_shared/http';

const ALLOWED_CATEGORIES = new Set(['Friends', 'Travel', 'Home', 'Office', 'Family', 'Other']);

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    // 1. Authenticate caller via Firebase Auth ID token (never trust frontend-supplied UID)
    const decoded = await verifyBearerToken(event, { required: true });
    const uid = decoded!.uid;

    const body = parseJsonBody<{
      name?: unknown;
      description?: unknown;
      category?: unknown;
      simplifyDebts?: unknown;
      existingMemberUids?: unknown;
      pendingEmails?: unknown;
    }>(event);

    if (!body) {
      return jsonResponse(400, { error: 'Invalid JSON request body.' });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const rawCategory = typeof body.category === 'string' ? body.category : 'Friends';
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'Other';
    const simplifyDebts = body.simplifyDebts !== false;

    if (name.length < 2) {
      return jsonResponse(400, { error: 'Group name must be at least 2 characters.' });
    }

    const existingMemberUids = Array.isArray(body.existingMemberUids)
      ? [
          ...new Set(
            body.existingMemberUids
              .filter((id): id is string => typeof id === 'string')
              .map((id) => id.trim())
              .filter((id) => id && id !== uid),
          ),
        ]
      : [];

    const db = getAdminDb();
    const adminAuth = getAdminAuth();
    const nowIso = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // 2. Load authenticated creator profile from Firestore (or Auth token fallback)
    const ownerSnap = await db.collection('users').doc(uid).get();
    const ownerData = ownerSnap.data() ?? {};
    const ownerName = String(
      ownerData.name ?? decoded?.name ?? decoded?.email?.split('@')[0] ?? 'Owner',
    );
    const ownerEmail = String(ownerData.email ?? decoded?.email ?? '')
      .trim()
      .toLowerCase();
    const ownerColor = String(ownerData.avatarColor ?? '#059669');

    const memberIds: string[] = [uid];
    const memberEmails = new Set<string>(ownerEmail ? [ownerEmail] : []);
    const memberRoles: Record<string, string> = { [uid]: 'owner' };
    const members: Array<Record<string, unknown>> = [
      {
        userId: uid,
        name: ownerName,
        email: ownerEmail,
        ...(ownerData.upiId ? { upiId: ownerData.upiId } : {}),
        ...(ownerData.photoURL ? { photoURL: ownerData.photoURL } : {}),
        avatarColor: ownerColor,
        role: 'owner',
        joinedAt: nowIso,
        removedAt: null,
      },
    ];

    // 3. Verify every existingMemberUid actually belongs to a registered user (no fake users)
    for (const mUid of existingMemberUids) {
      if (memberIds.includes(mUid)) continue;
      const mSnap = await db.collection('users').doc(mUid).get();
      if (mSnap.exists) {
        const md = mSnap.data()!;
        const mEmail = String(md.email ?? '').trim().toLowerCase();
        memberIds.push(mUid);
        if (mEmail) memberEmails.add(mEmail);
        memberRoles[mUid] = 'member';
        members.push({
          userId: mUid,
          name: String(md.name ?? mEmail.split('@')[0] ?? 'Member'),
          email: mEmail,
          ...(md.upiId ? { upiId: md.upiId } : {}),
          ...(md.photoURL ? { photoURL: md.photoURL } : {}),
          avatarColor: String(md.avatarColor ?? '#0284C7'),
          role: 'member',
          joinedAt: nowIso,
          removedAt: null,
        });
      } else {
        try {
          const authUser = await adminAuth.getUser(mUid);
          const mEmail = String(authUser.email ?? '').trim().toLowerCase();
          memberIds.push(mUid);
          if (mEmail) memberEmails.add(mEmail);
          memberRoles[mUid] = 'member';
          members.push({
            userId: mUid,
            name: authUser.displayName || mEmail.split('@')[0] || 'Member',
            email: mEmail,
            ...(authUser.photoURL ? { photoURL: authUser.photoURL } : {}),
            avatarColor: '#0284C7',
            role: 'member',
            joinedAt: nowIso,
            removedAt: null,
          });
        } catch {
          // Skip invalid/non-existent UID rather than adding a fake member
        }
      }
    }

    // 4. Deduplicate pendingEmails, exclude owner & already-added registered members
    const rawPending = Array.isArray(body.pendingEmails) ? body.pendingEmails : [];
    const normalizedPending = [
      ...new Set(
        rawPending
          .filter((e): e is string => typeof e === 'string')
          .map((e) => e.trim().toLowerCase())
          .filter((e) => EMAIL_RE.test(e) && !memberEmails.has(e)),
      ),
    ];

    const groupRef = db.collection('groups').doc();
    const batch = db.batch();

    batch.set(groupRef, {
      name,
      description: description || null,
      category,
      currency: 'INR',
      simplifyDebts,
      smartSettlementEnabled: simplifyDebts,
      createdBy: uid,
      memberIds,
      memberRoles,
      members,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    batch.set(groupRef.collection('activityLogs').doc(), {
      groupId: groupRef.id,
      actorId: uid,
      entityType: 'group',
      entityId: groupRef.id,
      action: 'created',
      summary: `${ownerName} created group "${name}"`,
      createdAt: nowIso,
    });

    for (const mUid of memberIds) {
      if (mUid === uid) continue;
      batch.set(db.collection('notifications').doc(), {
        userId: mUid,
        groupId: groupRef.id,
        type: 'group_activity',
        title: name,
        body: `${ownerName} added you to "${name}".`,
        href: `/groups/${groupRef.id}`,
        readAt: null,
        createdAt: nowIso,
      });
    }

    // 5. Create SHA-256 hashed single-use pending invitations for unregistered emails
    const createdInvitations: Array<{
      id: string;
      email: string;
      token: string;
      expiresAt: string;
    }> = [];

    for (const email of normalizedPending) {
      const { rawToken, tokenHash } = generateInviteToken();
      const invRef = db.collection('groupInvitations').doc();
      batch.set(invRef, {
        groupId: groupRef.id,
        tokenHash,
        invitedEmail: email,
        createdBy: uid,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
        maxUses: 1,
        usesCount: 0,
        status: 'active',
        emailStatus: 'link_only',
        emailId: null,
        emailError: null,
        sentAt: null,
        deliveredAt: null,
        acceptedAt: null,
        acceptedBy: null,
        revokedAt: null,
      });
      createdInvitations.push({
        id: invRef.id,
        email,
        token: rawToken,
        expiresAt: expiresAtIso,
      });
    }

    await batch.commit();

    return jsonResponse(200, {
      groupId: groupRef.id,
      invitations: createdInvitations,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { error: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error(
      'create-group-with-members error:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return jsonResponse(500, { error: 'Could not create group right now. Please try again.' });
  }
};

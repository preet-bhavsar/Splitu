import type { Handler } from '@netlify/functions';
import { FieldValue } from 'firebase-admin/firestore';
import {
  AuthError,
  ServerConfigError,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import { jsonResponse, methodNotAllowed, parseJsonBody, sha256Hex } from './_shared/http';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    // 1. Authenticate accepting user via Firebase Auth ID token
    const decoded = await verifyBearerToken(event, { required: true });
    const uid = decoded!.uid;

    const body = parseJsonBody<{ token?: unknown }>(event);
    const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';
    if (rawToken.length < 6 || rawToken.length > 128) {
      return jsonResponse(400, {
        ok: false,
        status: 'invalid',
        message: 'Invalid invitation token.',
      });
    }

    const db = getAdminDb();
    const tokenHash = sha256Hex(rawToken);
    const querySnap = await db
      .collection('groupInvitations')
      .where('tokenHash', '==', tokenHash)
      .limit(1)
      .get();

    if (querySnap.empty) {
      return jsonResponse(404, {
        ok: false,
        status: 'invalid',
        message: 'Invalid invitation link.',
      });
    }

    const invRef = querySnap.docs[0].ref;
    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.data() ?? {};
    const displayName = String(
      userData.name ?? decoded?.name ?? decoded?.email?.split('@')[0] ?? 'Paymigo Member',
    );
    const email = String(userData.email ?? decoded?.email ?? '');
    const upiId = (userData.upiId as string | undefined) ?? null;
    const avatarColor = String(userData.avatarColor ?? '#059669');

    // 2. Atomic Firestore transaction prevents race conditions and duplicate memberships
    const result = await db.runTransaction(async (tx) => {
      const freshInvSnap = await tx.get(invRef);
      if (!freshInvSnap.exists) {
        return {
          statusCode: 404,
          payload: { ok: false, status: 'invalid', message: 'Invitation not found.' },
        };
      }

      const inv = freshInvSnap.data()!;
      const groupRef = db.collection('groups').doc(String(inv.groupId));
      const groupSnap = await tx.get(groupRef);
      if (!groupSnap.exists) {
        return {
          statusCode: 404,
          payload: { ok: false, status: 'invalid', message: 'Group not found.' },
        };
      }

      const group = groupSnap.data()!;
      const memberIds = Array.isArray(group.memberIds) ? (group.memberIds as string[]) : [];
      if (memberIds.includes(uid)) {
        return {
          statusCode: 200,
          payload: {
            ok: true,
            status: 'already_member',
            group_id: groupRef.id,
            group_name: group.name,
            message: 'You are already a member of this group.',
          },
        };
      }

      if (inv.status === 'revoked') {
        return {
          statusCode: 410,
          payload: { ok: false, status: 'revoked', message: 'This invitation has been revoked.' },
        };
      }

      if (new Date(String(inv.expiresAt)).getTime() < Date.now()) {
        return {
          statusCode: 410,
          payload: { ok: false, status: 'expired', message: 'This invitation has expired.' },
        };
      }

      const usesCount = Number(inv.usesCount ?? 0);
      const maxUses = Number(inv.maxUses ?? 1);
      if (inv.status === 'exhausted' || usesCount >= maxUses) {
        tx.update(invRef, { status: 'exhausted' });
        return {
          statusCode: 410,
          payload: {
            ok: false,
            status: 'exhausted',
            message: 'This invitation has already been used or reached its max uses.',
          },
        };
      }

      const nowIso = new Date().toISOString();
      const existingMembers = Array.isArray(group.members)
        ? (group.members as Array<Record<string, unknown>>)
        : [];
      const filteredMembers = existingMembers.filter((m) => m.userId !== uid);
      filteredMembers.push({
        userId: uid,
        name: displayName,
        email,
        ...(upiId ? { upiId } : {}),
        avatarColor,
        role: 'member',
        joinedAt: nowIso,
        removedAt: null,
      });

      tx.update(groupRef, {
        memberIds: FieldValue.arrayUnion(uid),
        [`memberRoles.${uid}`]: 'member',
        members: filteredMembers,
        updatedAt: nowIso,
      });

      tx.update(invRef, {
        usesCount: usesCount + 1,
        status: usesCount + 1 >= maxUses ? 'exhausted' : 'active',
        acceptedBy: uid,
        acceptedAt: nowIso,
      });

      tx.set(groupRef.collection('activityLogs').doc(), {
        groupId: groupRef.id,
        actorId: uid,
        entityType: 'member',
        entityId: uid,
        action: 'joined',
        summary: `${displayName} joined via invitation link`,
        createdAt: nowIso,
      });

      for (const memberUid of memberIds) {
        if (memberUid === uid) continue;
        tx.set(db.collection('notifications').doc(), {
          userId: memberUid,
          groupId: groupRef.id,
          type: 'group_activity',
          title: String(group.name),
          body: `${displayName} joined your group via invitation link.`,
          href: `/groups/${groupRef.id}`,
          readAt: null,
          createdAt: nowIso,
        });
      }

      return {
        statusCode: 200,
        payload: {
          ok: true,
          status: 'accepted',
          group_id: groupRef.id,
          group_name: group.name,
          message: `Welcome to ${String(group.name)}!`,
        },
      };
    });

    return jsonResponse(result.statusCode, result.payload);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, {
        ok: false,
        status: 'invalid',
        message: err.message,
      });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, {
        ok: false,
        status: 'invalid',
        message: err.message,
      });
    }
    console.error('accept-group-invite error:', err);
    return jsonResponse(500, {
      ok: false,
      status: 'invalid',
      message: 'Could not accept invitation right now. Please try again.',
    });
  }
};

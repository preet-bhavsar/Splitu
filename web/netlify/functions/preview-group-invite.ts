import type { Handler } from '@netlify/functions';
import {
  AuthError,
  ServerConfigError,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import { jsonResponse, methodNotAllowed, parseJsonBody, sha256Hex } from './_shared/http';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST' && event.httpMethod !== 'GET') {
    return methodNotAllowed('GET, POST');
  }

  try {
    // Optional auth: if signed in, detect whether the viewer is already a member
    let viewerUid: string | null = null;
    try {
      const decoded = await verifyBearerToken(event, { required: false });
      viewerUid = decoded?.uid ?? null;
    } catch {
      // Treat invalid optional header as signed-out viewer for safe public preview
      viewerUid = null;
    }

    const rawToken =
      event.httpMethod === 'GET'
        ? String(event.queryStringParameters?.token ?? '').trim()
        : String(parseJsonBody<{ token?: unknown }>(event)?.token ?? '').trim();

    if (rawToken.length < 6 || rawToken.length > 128) {
      return jsonResponse(200, { status: 'invalid', message: 'Invitation link is invalid.' });
    }

    const db = getAdminDb();
    const tokenHash = sha256Hex(rawToken);
    const querySnap = await db
      .collection('groupInvitations')
      .where('tokenHash', '==', tokenHash)
      .limit(1)
      .get();

    if (querySnap.empty) {
      return jsonResponse(200, { status: 'invalid', message: 'This invitation link does not exist.' });
    }

    const inv = querySnap.docs[0].data();
    const groupSnap = await db.collection('groups').doc(String(inv.groupId)).get();
    if (!groupSnap.exists) {
      return jsonResponse(200, {
        status: 'invalid',
        message: 'The group for this invitation no longer exists.',
      });
    }

    const group = groupSnap.data()!;
    const memberIds = Array.isArray(group.memberIds) ? (group.memberIds as string[]) : [];
    const inviterSnap = await db.collection('users').doc(String(inv.createdBy)).get();
    const inviterName = String(inviterSnap.data()?.name ?? 'A Paymigo member');

    let status: 'valid' | 'already_member' | 'revoked' | 'expired' | 'exhausted' = 'valid';
    if (viewerUid && memberIds.includes(viewerUid)) {
      status = 'already_member';
    } else if (inv.status === 'revoked') {
      status = 'revoked';
    } else if (new Date(String(inv.expiresAt)).getTime() < Date.now()) {
      status = 'expired';
    } else if (inv.status === 'exhausted' || Number(inv.usesCount ?? 0) >= Number(inv.maxUses ?? 1)) {
      status = 'exhausted';
    }

    return jsonResponse(200, {
      status,
      group_id: groupSnap.id,
      group_name: group.name,
      group_description: group.description ?? null,
      group_type: group.category,
      currency: group.currency ?? 'INR',
      member_count: memberIds.length,
      inviter_name: inviterName,
      expires_at: inv.expiresAt,
      max_uses: inv.maxUses,
      uses_count: inv.usesCount,
      created_at: inv.createdAt,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { status: 'invalid', message: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { status: 'invalid', message: err.message });
    }
    console.error('preview-group-invite error:', err);
    return jsonResponse(500, {
      status: 'invalid',
      message: 'Could not verify invitation link.',
    });
  }
};

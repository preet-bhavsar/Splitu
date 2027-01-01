import type { Handler } from '@netlify/functions';
import {
  AuthError,
  ServerConfigError,
  assertGroupAdmin,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import { jsonResponse, methodNotAllowed, parseJsonBody } from './_shared/http';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    const decoded = await verifyBearerToken(event, { required: true });
    const uid = decoded!.uid;

    const body = parseJsonBody<{ inviteId?: unknown }>(event);
    const inviteId = typeof body?.inviteId === 'string' ? body.inviteId.trim() : '';
    if (!inviteId) {
      return jsonResponse(400, { error: 'inviteId is required.' });
    }

    const db = getAdminDb();
    const invRef = db.collection('groupInvitations').doc(inviteId);
    const invSnap = await invRef.get();
    if (!invSnap.exists) {
      return jsonResponse(404, { error: 'Invitation not found.' });
    }

    const inv = invSnap.data()!;
    const groupSnap = await db.collection('groups').doc(String(inv.groupId)).get();
    if (!groupSnap.exists) {
      return jsonResponse(404, { error: 'Group not found.' });
    }

    assertGroupAdmin(groupSnap.data()!, uid, 'revoke invitations');

    await invRef.update({
      status: 'revoked',
      revokedAt: new Date().toISOString(),
    });

    return jsonResponse(200, { ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { error: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error('revoke-group-invite error:', err);
    return jsonResponse(500, { error: 'Could not revoke invitation.' });
  }
};

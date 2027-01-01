import type { Handler } from '@netlify/functions';
import {
  AuthError,
  ServerConfigError,
  assertGroupAdmin,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import {
  generateInviteToken,
  jsonResponse,
  methodNotAllowed,
  parseJsonBody,
  resolveAppBaseUrl,
} from './_shared/http';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    const decoded = await verifyBearerToken(event, { required: true });
    const uid = decoded!.uid;

    const body = parseJsonBody<{
      groupId?: unknown;
      ttlHours?: unknown;
      maxUses?: unknown;
    }>(event);

    if (!body) {
      return jsonResponse(400, { error: 'Invalid JSON request body.' });
    }

    const groupId = typeof body.groupId === 'string' ? body.groupId.trim() : '';
    const ttlHours = body.ttlHours === undefined ? 168 : Number(body.ttlHours);
    const maxUses = body.maxUses === undefined ? 25 : Number(body.maxUses);

    if (!groupId) {
      return jsonResponse(400, { error: 'groupId is required.' });
    }
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 2160) {
      return jsonResponse(400, { error: 'Expiration must be between 1 hour and 90 days.' });
    }
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 500) {
      return jsonResponse(400, { error: 'maxUses must be between 1 and 500.' });
    }

    const db = getAdminDb();
    const groupSnap = await db.collection('groups').doc(groupId).get();
    if (!groupSnap.exists) {
      return jsonResponse(404, { error: 'Group not found.' });
    }

    assertGroupAdmin(groupSnap.data()!, uid, 'create invitations');

    const { rawToken, tokenHash } = generateInviteToken();
    const nowIso = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
    const shareUrl = `${resolveAppBaseUrl(event)}/invite/${encodeURIComponent(rawToken)}`;

    const ref = db.collection('groupInvitations').doc();
    await ref.set({
      groupId,
      tokenHash,
      createdBy: uid,
      createdAt: nowIso,
      expiresAt: expiresAtIso,
      maxUses,
      usesCount: 0,
      status: 'active',
      emailStatus: 'link_only',
      emailId: null,
      emailError: null,
      sentAt: null,
      revokedAt: null,
    });

    await db.collection('groups').doc(groupId).collection('activityLogs').add({
      groupId,
      actorId: uid,
      entityType: 'invite',
      entityId: ref.id,
      action: 'created',
      summary: 'Created a new shareable invitation link',
      createdAt: nowIso,
    });

    return jsonResponse(200, {
      id: ref.id,
      groupId,
      token: rawToken,
      shareUrl,
      createdBy: uid,
      createdAt: nowIso,
      expiresAt: expiresAtIso,
      maxUses,
      usesCount: 0,
      status: 'active',
      emailStatus: 'link_only',
      revokedAt: null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { error: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error('create-group-invite error:', err);
    return jsonResponse(500, { error: 'Could not create invitation link.' });
  }
};

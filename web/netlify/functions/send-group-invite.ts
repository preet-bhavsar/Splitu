import type { Handler } from '@netlify/functions';
import { Resend } from 'resend';
import { renderGroupInviteEmail } from './_shared/emailTemplate';
import {
  AuthError,
  ServerConfigError,
  assertGroupAdmin,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import {
  EMAIL_RE,
  generateInviteToken,
  jsonResponse,
  methodNotAllowed,
  parseJsonBody,
  resolveAppBaseUrl,
} from './_shared/http';
import { getServerEnv } from './_shared/serverEnv';

const DEFAULT_FROM = 'Paymigo <onboarding@resend.dev>';

function isTestingSender(fromAddress: string): boolean {
  return fromAddress.toLowerCase().includes('onboarding@resend.dev');
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    // 1. Authenticate caller via Firebase Authentication ID token
    const decoded = await verifyBearerToken(event, { required: true });
    const uid = decoded!.uid;

    // 2. Parse & validate request body
    const body = parseJsonBody<{
      groupId?: unknown;
      recipientEmail?: unknown;
      ttlHours?: unknown;
      existingInviteId?: unknown;
    }>(event);

    if (!body) {
      return jsonResponse(400, { error: 'Invalid JSON request body.' });
    }

    const groupId = typeof body.groupId === 'string' ? body.groupId.trim() : '';
    const recipientEmail =
      typeof body.recipientEmail === 'string' ? body.recipientEmail.trim().toLowerCase() : '';
    const ttlHours = body.ttlHours === undefined ? 168 : Number(body.ttlHours);
    const existingInviteId =
      typeof body.existingInviteId === 'string' ? body.existingInviteId.trim() : '';

    if (!groupId) {
      return jsonResponse(400, { error: 'groupId is required.' });
    }
    if (!EMAIL_RE.test(recipientEmail)) {
      return jsonResponse(400, { error: 'Please enter a valid recipient email address.' });
    }
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 2160) {
      return jsonResponse(400, { error: 'Expiration must be between 1 hour and 90 days.' });
    }

    // 3. Read Resend server-only configuration (Netlify env first, web/.env.local fallback locally)
    const apiKey = getServerEnv('RESEND_API_KEY');
    if (!apiKey) {
      console.error('RESEND_API_KEY is missing from server environment variables.');
      return jsonResponse(500, {
        error:
          'Email service is not configured yet. Set RESEND_API_KEY in Netlify Environment Variables (or web/.env.local for local dev — never in VITE_*).',
      });
    }

    const fromEmail = getServerEnv('RESEND_FROM_EMAIL') || DEFAULT_FROM;
    const allowedTestEmail = getServerEnv('RESEND_ALLOWED_TEST_EMAIL')?.toLowerCase();

    // During initial testing with onboarding@resend.dev, enforce allowed Resend account email
    if (isTestingSender(fromEmail) && allowedTestEmail && recipientEmail !== allowedTestEmail) {
      return jsonResponse(403, {
        error: `Testing mode is active with onboarding@resend.dev. You can currently send invitations only to your registered Resend email (${allowedTestEmail}). Verify a custom domain in Resend to invite anyone.`,
      });
    }

    // 4. Verify group existence & caller's owner/admin permission in Cloud Firestore
    const db = getAdminDb();
    const [groupSnap, inviterSnap] = await Promise.all([
      db.collection('groups').doc(groupId).get(),
      db.collection('users').doc(uid).get(),
    ]);

    if (!groupSnap.exists) {
      return jsonResponse(404, { error: 'Group not found.' });
    }

    const group = groupSnap.data()!;
    assertGroupAdmin(group, uid, 'send email invitations');

    const members = Array.isArray(group.members)
      ? (group.members as Array<{ email?: string; removedAt?: string | null }>)
      : [];
    const alreadyMember = members.some(
      (m) => !m.removedAt && String(m.email ?? '').trim().toLowerCase() === recipientEmail,
    );
    if (alreadyMember) {
      return jsonResponse(409, {
        error: `${recipientEmail} is already an active member of this group.`,
      });
    }

    // 5. Prevent duplicate active unexpired email invitations (submitted or delivered)
    const existingInvSnap = await db
      .collection('groupInvitations')
      .where('groupId', '==', groupId)
      .where('invitedEmail', '==', recipientEmail)
      .get();

    const nowMs = Date.now();
    const hasActiveDuplicate = existingInvSnap.docs.some((d) => {
      const inv = d.data();
      return (
        inv.status === 'active' &&
        ['submitted', 'delivered', 'sent'].includes(String(inv.emailStatus ?? '')) &&
        new Date(String(inv.expiresAt)).getTime() > nowMs &&
        Number(inv.usesCount ?? 0) < Number(inv.maxUses ?? 1)
      );
    });
    if (hasActiveDuplicate) {
      return jsonResponse(409, {
        error: `An active invitation email was already sent to ${recipientEmail}. Revoke it first to send a new one.`,
      });
    }

    // 6. Generate CSPRNG token & persist SHA-256 hash only in Firestore
    const { rawToken, tokenHash } = generateInviteToken();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + ttlHours * 60 * 60 * 1000).toISOString();
    const inviterName = String(
      inviterSnap.data()?.name ?? decoded?.name ?? decoded?.email?.split('@')[0] ?? 'A Paymigo member',
    );
    const groupName = String(group.name ?? 'Paymigo Group');
    const groupCategory = String(group.category ?? 'Shared Expenses');
    const baseUrl = getServerEnv('APP_BASE_URL')?.replace(/\/+$/, '') || resolveAppBaseUrl(event);
    const inviteUrl = `${baseUrl}/invite/${encodeURIComponent(rawToken)}`;

    // Reuse an existing link_only Firestore invitation created by create-group-with-members
    // so we update the same record instead of creating duplicate invitation documents.
    let invRef = db.collection('groupInvitations').doc();
    if (existingInviteId) {
      const candidateRef = db.collection('groupInvitations').doc(existingInviteId);
      const candidateSnap = await candidateRef.get();
      if (candidateSnap.exists) {
        const cData = candidateSnap.data()!;
        if (
          cData.groupId === groupId &&
          String(cData.invitedEmail ?? '').toLowerCase() === recipientEmail &&
          cData.status === 'active'
        ) {
          invRef = candidateRef;
        }
      }
    }

    await invRef.set({
      groupId,
      tokenHash,
      invitedEmail: recipientEmail,
      createdBy: uid,
      createdAt: nowIso,
      expiresAt: expiresAtIso,
      maxUses: 1,
      usesCount: 0,
      status: 'active',
      emailStatus: 'sending',
      emailId: null,
      emailError: null,
      sentAt: null,
      deliveredAt: null,
      acceptedAt: null,
      acceptedBy: null,
      revokedAt: null,
    });

    // 7. Send email via official Resend SDK.
    //    Mark 'submitted' (NOT 'delivered') when Resend accepts the request;
    //    only resend-webhook upgrades status to 'delivered' on email.delivered.
    const { subject, html, text } = renderGroupInviteEmail({
      groupName,
      inviterName,
      recipientEmail,
      inviteUrl,
      expiresAtIso,
      groupCategory,
    });

    const resend = new Resend(apiKey);
    try {
      const result = await resend.emails.send({
        from: fromEmail,
        to: [recipientEmail],
        subject,
        html,
        text,
      });

      if (result.error || !result.data?.id) {
        const errMsg = result.error?.message || 'Resend did not accept the email request.';
        console.error('Resend rejected invitation email', {
          groupId,
          inviteId: invRef.id,
          recipientEmail,
          errorName: result.error?.name ?? 'ResendError',
          errorMessage: errMsg,
          statusCode: (result.error as { statusCode?: number } | null)?.statusCode ?? null,
        });
        await invRef.update({
          emailStatus: 'failed',
          emailError: errMsg,
        });
        return jsonResponse(502, { error: `Email submission failed: ${errMsg}` });
      }

      const submittedAtIso = new Date().toISOString();
      await invRef.update({
        emailStatus: 'submitted',
        emailId: result.data.id,
        emailError: null,
        sentAt: submittedAtIso,
      });

      await db.collection('groups').doc(groupId).collection('activityLogs').add({
        groupId,
        actorId: uid,
        entityType: 'invite',
        entityId: invRef.id,
        action: 'created',
        summary: `${inviterName} submitted an invitation email to ${recipientEmail} via Resend`,
        createdAt: submittedAtIso,
      });

      return jsonResponse(200, {
        id: invRef.id,
        groupId,
        token: rawToken,
        shareUrl: inviteUrl,
        invitedEmail: recipientEmail,
        createdBy: uid,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
        maxUses: 1,
        usesCount: 0,
        status: 'active',
        emailStatus: 'submitted',
        emailId: result.data.id,
        sentAt: submittedAtIso,
        deliveredAt: null,
        acceptedAt: null,
        revokedAt: null,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unexpected email delivery error.';
      console.error('Resend send exception', {
        groupId,
        inviteId: invRef.id,
        recipientEmail,
        errorName: err instanceof Error ? err.name : 'UnknownError',
        errorMessage: errMsg,
      });
      await invRef.update({
        emailStatus: 'failed',
        emailError: errMsg,
      });
      return jsonResponse(502, { error: `Could not submit invitation email: ${errMsg}` });
    }
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { error: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error('send-group-invite error:', err);
    return jsonResponse(500, { error: 'Unexpected server error while sending invitation.' });
  }
};

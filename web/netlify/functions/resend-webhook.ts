import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Handler, HandlerEvent } from '@netlify/functions';
import { ServerConfigError, getAdminDb } from './_shared/firebaseAdmin';
import { jsonResponse, methodNotAllowed } from './_shared/http';

/**
 * Optional Resend delivery status webhook handler.
 * Updates groupInvitations from 'submitted' -> 'delivered' (on email.delivered)
 * or 'failed' (on email.bounced / email.complained / email.failed).
 *
 * Configure RESEND_WEBHOOK_SECRET in Netlify Environment Variables (Svix signing secret).
 */
function verifySvixSignature(event: HandlerEvent, rawBody: string, secret: string): boolean {
  const id = event.headers['svix-id'] || event.headers['Svix-Id'];
  const timestamp = event.headers['svix-timestamp'] || event.headers['Svix-Timestamp'];
  const signatureHeader = event.headers['svix-signature'] || event.headers['Svix-Signature'];
  if (!id || !timestamp || !signatureHeader) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const secretKey = secret.startsWith('whsec_')
    ? Buffer.from(secret.slice(6), 'base64')
    : Buffer.from(secret, 'utf8');

  const signedContent = `${id}.${timestamp}.${rawBody}`;
  const expected = createHmac('sha256', secretKey).update(signedContent).digest('base64');

  return signatureHeader.split(' ').some((part) => {
    const [, sig] = part.split(',');
    if (!sig) return false;
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

interface ResendWebhookPayload {
  type?: string;
  data?: {
    email_id?: string;
    bounce?: { message?: string };
    failed?: { reason?: string };
  };
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64').toString('utf8')
    : event.body || '';

  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    console.error('RESEND_WEBHOOK_SECRET is not configured — refusing unsigned webhook request.');
    return jsonResponse(503, { error: 'Webhook verification secret is not configured.' });
  }

  if (!verifySvixSignature(event, rawBody, webhookSecret)) {
    return jsonResponse(401, { error: 'Invalid webhook signature.' });
  }

  let payload: ResendWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as ResendWebhookPayload;
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON payload.' });
  }

  const eventType = String(payload.type ?? '');
  const emailId = String(payload.data?.email_id ?? '').trim();
  if (!emailId) {
    return jsonResponse(200, { ok: true, ignored: true });
  }

  try {
    const db = getAdminDb();
    const snap = await db
      .collection('groupInvitations')
      .where('emailId', '==', emailId)
      .limit(1)
      .get();

    if (snap.empty) {
      return jsonResponse(200, { ok: true, matched: false });
    }

    const ref = snap.docs[0].ref;
    const nowIso = new Date().toISOString();

    if (eventType === 'email.delivered') {
      await ref.update({
        emailStatus: 'delivered',
        deliveredAt: nowIso,
        emailError: null,
      });
    } else if (
      eventType === 'email.bounced' ||
      eventType === 'email.complained' ||
      eventType === 'email.failed'
    ) {
      const reason =
        payload.data?.bounce?.message ||
        payload.data?.failed?.reason ||
        `Resend reported ${eventType}.`;
      await ref.update({
        emailStatus: 'failed',
        emailError: reason,
      });
    }

    return jsonResponse(200, { ok: true, matched: true, eventType });
  } catch (err) {
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error('resend-webhook error:', err instanceof Error ? err.message : 'Unknown error');
    return jsonResponse(500, { error: 'Could not process webhook event.' });
  }
};

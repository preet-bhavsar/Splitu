import type { Handler } from '@netlify/functions';
import {
  AuthError,
  ServerConfigError,
  getAdminAuth,
  getAdminDb,
  verifyBearerToken,
} from './_shared/firebaseAdmin';
import { EMAIL_RE, jsonResponse, methodNotAllowed, parseJsonBody } from './_shared/http';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return methodNotAllowed('POST');
  }

  try {
    // 1. Authenticate caller via Firebase Authentication ID token
    const decoded = await verifyBearerToken(event, { required: true });
    const callerUid = decoded!.uid;

    // 2. Parse & normalize email
    const body = parseJsonBody<{ email?: unknown }>(event);
    const normalizedEmail =
      typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!EMAIL_RE.test(normalizedEmail)) {
      return jsonResponse(400, { error: 'Please enter a valid email address.' });
    }

    if (decoded?.email && decoded.email.trim().toLowerCase() === normalizedEmail) {
      return jsonResponse(409, { error: 'You are automatically added as the group owner.' });
    }

    const db = getAdminDb();

    // 3. Check Cloud Firestore users collection (indexed by normalized lowercase email)
    try {
      const snap = await db
        .collection('users')
        .where('email', '==', normalizedEmail)
        .limit(1)
        .get();

      if (!snap.empty) {
        const docSnap = snap.docs[0];
        if (docSnap.id === callerUid) {
          return jsonResponse(409, { error: 'You are automatically added as the group owner.' });
        }
        const d = docSnap.data();
        return jsonResponse(200, {
          exists: true,
          user: {
            uid: docSnap.id,
            name: String(d.name ?? normalizedEmail.split('@')[0]),
            email: normalizedEmail,
            avatarColor: String(d.avatarColor ?? '#059669'),
            photoURL: (d.photoURL as string | null) ?? null,
          },
        });
      }
    } catch (fsErr) {
      const fsCode = (fsErr as { code?: string | number })?.code;
      // If Firestore (default) database has not been created yet (gRPC code 5 NOT_FOUND),
      // log safely and still verify against Firebase Authentication below.
      if (fsCode === 5 || fsCode === 'NOT_FOUND') {
        console.warn('Firestore (default) database not created yet; falling back to Firebase Auth lookup.');
      } else {
        throw fsErr;
      }
    }

    // 4. Fallback: check Firebase Authentication directly in case profile doc wasn't created yet
    try {
      const authUser = await getAdminAuth().getUserByEmail(normalizedEmail);
      if (authUser.uid === callerUid) {
        return jsonResponse(409, { error: 'You are automatically added as the group owner.' });
      }
      return jsonResponse(200, {
        exists: true,
        user: {
          uid: authUser.uid,
          name: authUser.displayName || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          avatarColor: '#059669',
          photoURL: authUser.photoURL ?? null,
        },
      });
    } catch (lookupErr) {
      const code = (lookupErr as { code?: string })?.code;
      if (code === 'auth/user-not-found') {
        return jsonResponse(200, { exists: false, email: normalizedEmail });
      }
      console.error('Firebase Auth lookup failed:', code ?? 'unknown');
      return jsonResponse(500, {
        error: 'Could not verify this email address right now. Please try again.',
      });
    }
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse(err.statusCode, { error: err.message });
    }
    if (err instanceof ServerConfigError) {
      return jsonResponse(500, { error: err.message });
    }
    console.error(
      'lookup-user-by-email error:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return jsonResponse(500, { error: 'Unable to check this email right now. Please try again.' });
  }
};

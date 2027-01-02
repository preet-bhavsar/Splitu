import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import type { HandlerEvent } from '@netlify/functions';
import { findProjectRoots, getServerEnv } from './serverEnv';

export class ServerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServerConfigError';
  }
}

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
  }
}

function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
}

function parseServiceAccountJson(rawJson: string, sourceLabel: string): ServiceAccount {
  let trimmed = rawJson.trim();
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    trimmed = trimmed.slice(1, -1);
  }
  try {
    const parsed = JSON.parse(trimmed) as {
      type?: string;
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      throw new ServerConfigError(
        `${sourceLabel} is missing required fields (project_id, client_email, or private_key).`,
      );
    }
    if (parsed.type && parsed.type !== 'service_account') {
      throw new ServerConfigError(`${sourceLabel} is not a Firebase service_account JSON file.`);
    }
    const privateKey = normalizePrivateKey(parsed.private_key);
    if (!privateKey.includes('BEGIN PRIVATE KEY')) {
      throw new ServerConfigError(`${sourceLabel} contains an invalid private_key format.`);
    }
    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey,
    };
  } catch (err) {
    if (err instanceof ServerConfigError) throw err;
    throw new ServerConfigError(`${sourceLabel} is not valid JSON.`);
  }
}

function loadServiceAccountFromFile(filePath: string, sourceLabel: string): ServiceAccount {
  let raw: string;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch {
    throw new ServerConfigError(
      `Failed to read Firebase service account file (${sourceLabel}). Check file permissions.`,
    );
  }
  return parseServiceAccountJson(raw, sourceLabel);
}

function resolveConfiguredKeyPath(
  configuredPath: string,
  webRoot: string | null,
  repoRoot: string | null,
): string | null {
  if (path.isAbsolute(configuredPath)) {
    return existsSync(configuredPath) ? configuredPath : null;
  }

  // Relative paths in web/.env.local (e.g. ../serviceAccountKey.json) resolve from webRoot;
  // paths set relative to the repository root resolve from repoRoot.
  const searchBases = [webRoot, repoRoot].filter((p): p is string => Boolean(p));
  for (const base of searchBases) {
    const resolved = path.resolve(base, configuredPath);
    if (existsSync(resolved)) return resolved;
  }
  return null;
}

function readServiceAccount(): ServiceAccount {
  // Option 1: Full service account JSON string in Netlify environment variables (production)
  const rawJson = getServerEnv('FIREBASE_SERVICE_ACCOUNT_KEY');
  if (rawJson) {
    return parseServiceAccountJson(rawJson, 'FIREBASE_SERVICE_ACCOUNT_KEY');
  }

  // Option 2: Individual Netlify environment variables (production)
  const projectId =
    getServerEnv('FIREBASE_PROJECT_ID') || getServerEnv('VITE_FIREBASE_PROJECT_ID');
  const clientEmail = getServerEnv('FIREBASE_CLIENT_EMAIL');
  const rawPrivateKey = getServerEnv('FIREBASE_PRIVATE_KEY');

  if (projectId && clientEmail && rawPrivateKey) {
    const privateKey = normalizePrivateKey(rawPrivateKey);
    if (!privateKey.includes('BEGIN PRIVATE KEY')) {
      throw new ServerConfigError('FIREBASE_PRIVATE_KEY contains an invalid private key format.');
    }
    return { projectId, clientEmail, privateKey };
  }

  // Option 3: File path from FIREBASE_SERVICE_ACCOUNT_KEY_PATH (local dev)
  const { repoRoot, webRoot } = findProjectRoots();
  const configuredPath = getServerEnv('FIREBASE_SERVICE_ACCOUNT_KEY_PATH');

  if (configuredPath) {
    const resolved = resolveConfiguredKeyPath(configuredPath, webRoot, repoRoot);
    if (!resolved) {
      throw new ServerConfigError(
        'Firebase service account file specified by FIREBASE_SERVICE_ACCOUNT_KEY_PATH was not found. Verify the file exists at the project root.',
      );
    }
    return loadServiceAccountFromFile(resolved, 'FIREBASE_SERVICE_ACCOUNT_KEY_PATH');
  }

  // Option 4: Default gitignored serviceAccountKey.json at project root (local dev fallback)
  if (repoRoot) {
    const defaultPath = path.join(repoRoot, 'serviceAccountKey.json');
    if (existsSync(defaultPath)) {
      return loadServiceAccountFromFile(defaultPath, 'serviceAccountKey.json');
    }
  }

  const isProdNetlify = Boolean(process.env.NETLIFY) && process.env.NETLIFY_LOCAL !== 'true';
  if (isProdNetlify) {
    throw new ServerConfigError(
      'Firebase Admin is not configured on Netlify. Add FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY) in Netlify Site configuration → Environment variables, then redeploy. Local serviceAccountKey.json and web/.env.local are Git-ignored and not uploaded to production.',
    );
  }

  throw new ServerConfigError(
    'Firebase Admin is not configured. Set FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) in Netlify environment variables, or set FIREBASE_SERVICE_ACCOUNT_KEY_PATH=../serviceAccountKey.json in web/.env.local for local development.',
  );
}

let cachedApp: App | null = null;

function getAdminApp(): App {
  if (cachedApp) return cachedApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    return cachedApp;
  }
  const serviceAccount = readServiceAccount();
  cachedApp = initializeApp({ credential: cert(serviceAccount) });
  return cachedApp;
}

export function getAdminDb() {
  return getFirestore(getAdminApp());
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

export async function verifyBearerToken(
  event: HandlerEvent,
  options: { required?: boolean } = { required: true },
): Promise<DecodedIdToken | null> {
  const header = event.headers.authorization || event.headers.Authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    if (options.required === false) return null;
    throw new AuthError('Missing Authorization Bearer token. Please sign in and try again.', 401);
  }

  const idToken = match[1].trim();
  if (!idToken) {
    if (options.required === false) return null;
    throw new AuthError('Empty Firebase ID token. Please sign in again.', 401);
  }

  try {
    return await getAdminAuth().verifyIdToken(idToken, true);
  } catch (err) {
    if (err instanceof ServerConfigError) throw err;
    throw new AuthError('Invalid or expired authentication session. Please sign in again.', 401);
  }
}

export function assertGroupAdmin(
  groupData: Record<string, unknown>,
  uid: string,
  actionLabel: string,
): void {
  const memberIds = Array.isArray(groupData.memberIds) ? (groupData.memberIds as string[]) : [];
  const memberRoles =
    groupData.memberRoles && typeof groupData.memberRoles === 'object'
      ? (groupData.memberRoles as Record<string, string>)
      : {};

  if (!memberIds.includes(uid) || !['owner', 'admin'].includes(memberRoles[uid] ?? '')) {
    throw new AuthError(`Only group owners and admins can ${actionLabel}.`, 403);
  }
}

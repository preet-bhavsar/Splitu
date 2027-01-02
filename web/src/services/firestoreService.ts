import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, isFirebaseConfigured, storage } from '@/lib/firebase';
import type {
  ExpenseCategory,
  ExpensePayer,
  ExpenseReceipt,
  ExpenseSplit,
  Group,
  GroupCategory,
  SettlementMethod,
  SplitType,
  UserProfile,
} from '@/types/models';

const AVATAR_COLORS = ['#FF7A00', '#F04438', '#22C55E', '#E56E00', '#FB7185', '#A1A1AA'];

function colorFor(uid: string): string {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export async function ensureUserProfile(params: {
  uid: string;
  name: string;
  email: string;
  photoURL?: string | null;
}): Promise<UserProfile> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const userRef = doc(db, 'users', params.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    const existing = snap.data() as Omit<UserProfile, 'id'>;
    // Never overwrite createdAt or create a duplicate doc; only backfill missing photoURL.
    if (!existing.photoURL && params.photoURL) {
      await updateDoc(userRef, {
        photoURL: params.photoURL,
        updatedAt: new Date().toISOString(),
      });
      return { id: snap.id, ...existing, uid: params.uid, photoURL: params.photoURL };
    }
    return { id: snap.id, ...existing, uid: existing.uid ?? params.uid };
  }
  const nowIso = new Date().toISOString();
  const profile: Omit<UserProfile, 'id'> = {
    uid: params.uid,
    name: params.name.trim() || 'Paymigo Member',
    email: params.email.trim().toLowerCase(),
    photoURL: params.photoURL ?? null,
    currency: 'INR',
    avatarColor: colorFor(params.uid),
    createdAt: nowIso,
  };
  await setDoc(userRef, profile);
  return { id: params.uid, ...profile };
}

export async function updateUserProfileCloud(
  uid: string,
  patch: Partial<Pick<UserProfile, 'name' | 'phone' | 'upiId'>>,
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'users', uid), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export interface LookedUpUser {
  uid: string;
  name: string;
  email: string;
  avatarColor: string;
  photoURL?: string | null;
}

async function callAuthenticatedNetlify<T>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<T> {
  if (!auth?.currentUser) {
    throw new Error('Please sign in first to perform this action.');
  }
  const idToken = await auth.currentUser.getIdToken();

  let res: Response;
  try {
    res = await fetch(`/.netlify/functions/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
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
        'Member lookup service is not running. Start Netlify Functions with "npm run dev:netlify" (or "cd web; netlify dev") and open http://localhost:8888.',
      );
    }
    throw new Error(`Unexpected server response (${res.status}).`);
  }

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function lookupUserByEmailCloud(
  email: string,
): Promise<{ exists: true; user: LookedUpUser } | { exists: false; email: string }> {
  return callAuthenticatedNetlify<
    { exists: true; user: LookedUpUser } | { exists: false; email: string }
  >('lookup-user-by-email', { email: email.trim().toLowerCase() });
}

export async function createGroupWithMembersCloud(input: {
  groupId?: string;
  name: string;
  description?: string;
  category: GroupCategory;
  simplifyDebts: boolean;
  existingMemberUids: string[];
  pendingEmails: string[];
}): Promise<{
  groupId: string;
  invitations: Array<{ id: string; email: string; token: string; expiresAt: string }>;
}> {
  return callAuthenticatedNetlify<{
    groupId: string;
    invitations: Array<{ id: string; email: string; token: string; expiresAt: string }>;
  }>('create-group-with-members', {
    name: input.name,
    description: input.description,
    category: input.category,
    simplifyDebts: input.simplifyDebts,
    existingMemberUids: input.existingMemberUids,
    pendingEmails: input.pendingEmails,
  });
}

export async function createGroupCloud(input: {
  id?: string;
  name: string;
  description?: string;
  category: GroupCategory;
  simplifyDebts: boolean;
  owner: UserProfile;
}): Promise<Group> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const nowIso = new Date().toISOString();
  const refDoc = input.id ? doc(db, 'groups', input.id) : doc(collection(db, 'groups'));
  const groupDoc = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    category: input.category,
    currency: 'INR' as const,
    simplifyDebts: input.simplifyDebts,
    createdBy: input.owner.id,
    memberIds: [input.owner.id],
    memberRoles: { [input.owner.id]: 'owner' as const },
    members: [
      {
        userId: input.owner.id,
        name: input.owner.name,
        email: input.owner.email,
        ...(input.owner.upiId ? { upiId: input.owner.upiId } : {}),
        avatarColor: input.owner.avatarColor,
        role: 'owner' as const,
        joinedAt: nowIso,
        removedAt: null,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await setDoc(refDoc, groupDoc);
  return {
    id: refDoc.id,
    name: groupDoc.name,
    description: groupDoc.description ?? undefined,
    category: groupDoc.category,
    currency: 'INR',
    simplifyDebts: groupDoc.simplifyDebts,
    createdBy: groupDoc.createdBy,
    members: groupDoc.members,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateGroupCloud(
  groupId: string,
  patch: Partial<Pick<Group, 'name' | 'description' | 'category' | 'simplifyDebts'>>,
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'groups', groupId), {
    ...patch,
    updatedAt: new Date().toISOString(),
  });
}

export async function uploadReceiptToStorage(
  groupId: string,
  expenseHintId: string,
  file: File,
): Promise<{ storagePath: string; downloadUrl: string; fileName: string; mimeType: string; sizeBytes: number }> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Receipt must be smaller than 5 MB.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `receipts/${groupId}/${expenseHintId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
  const downloadUrl = await getDownloadURL(storageRef);
  return {
    storagePath,
    downloadUrl,
    fileName: file.name,
    mimeType: file.type || 'image/jpeg',
    sizeBytes: file.size,
  };
}

export async function saveExpenseCloud(payload: {
  expenseId?: string;
  groupId: string;
  title: string;
  totalAmountMinor: number;
  category: ExpenseCategory;
  splitType: SplitType;
  payers: ExpensePayer[];
  splits: ExpenseSplit[];
  expenseDate: string;
  notes?: string;
  receipt?: Omit<ExpenseReceipt, 'id' | 'expenseId' | 'uploadedBy' | 'createdAt'> | null;
}): Promise<{ id: string; version: number }> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable<typeof payload, { id: string; version: number }>(
    functions,
    'saveExpenseAtomic',
  );
  const res = await fn(payload);
  return res.data;
}

export async function deleteExpenseCloud(groupId: string, expenseId: string): Promise<void> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable(functions, 'deleteExpenseAtomic');
  await fn({ groupId, expenseId });
}

export async function recordSettlementCloud(payload: {
  groupId: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
  method: SettlementMethod;
  note?: string;
  upiRefTr?: string;
  upiUtr?: string;
}): Promise<{ id: string; status: string }> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable<typeof payload, { id: string; status: string }>(
    functions,
    'recordSettlementAtomic',
  );
  const res = await fn(payload);
  return res.data;
}

export async function respondSettlementCloud(payload: {
  groupId: string;
  settlementId: string;
  action: 'confirm' | 'reject' | 'cancel';
}): Promise<void> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable(functions, 'respondSettlementAtomic');
  await fn(payload);
}

export async function removeGroupMemberCloud(groupId: string, targetUserId: string): Promise<void> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable(functions, 'removeGroupMemberAtomic');
  await fn({ groupId, targetUserId });
}

export async function sendPaymentReminderCloud(
  groupId: string,
  toUserId: string,
  amountMinor: number,
): Promise<void> {
  if (!functions) throw new Error('Firebase Functions not configured.');
  const fn = httpsCallable(functions, 'sendPaymentReminder');
  await fn({ groupId, toUserId, amountMinor });
}

export async function markNotificationReadCloud(notificationId: string): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'notifications', notificationId), {
    readAt: new Date().toISOString(),
  });
}

export async function markAllNotificationsReadCloud(): Promise<void> {
  if (!db || !auth?.currentUser || !isFirebaseConfigured) return;
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', auth.currentUser.uid),
    where('readAt', '==', null),
  );
  const snap = await getDocs(q);
  const nowIso = new Date().toISOString();
  await Promise.all(snap.docs.map((d) => updateDoc(d.ref, { readAt: nowIso })));
}

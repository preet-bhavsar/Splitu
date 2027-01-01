import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadReceiptImage(
  groupId: string,
  expenseHintId: string,
  localUri: string,
): Promise<string> {
  if (!storage) {
    throw new Error('Firebase Storage is not configured.');
  }
  const response = await fetch(localUri);
  const blob = await response.blob();

  if (blob.size > MAX_RECEIPT_BYTES) {
    throw new Error('Receipt image must be smaller than 5 MB');
  }

  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `receipts/${groupId}/${expenseHintId}/${Date.now()}.${ext}`;
  const storageRef = ref(storage, filePath);

  await uploadBytes(storageRef, blob, {
    contentType: blob.type || 'image/jpeg',
  });

  return filePath;
}

export async function getSignedReceiptUrl(receiptPath: string): Promise<string | null> {
  if (!storage) return null;
  try {
    return await getDownloadURL(ref(storage, receiptPath));
  } catch {
    return null;
  }
}

export async function uploadAvatarImage(userId: string, localUri: string): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  const response = await fetch(localUri);
  const blob = await response.blob();
  if (blob.size > 2 * 1024 * 1024) {
    throw new Error('Avatar image must be smaller than 2 MB');
  }
  const filePath = `avatars/${userId}/avatar.jpg`;
  await uploadBytes(ref(storage, filePath), blob, {
    contentType: blob.type || 'image/jpeg',
  });
  return filePath;
}

export async function getPublicAvatarUrl(avatarPath: string | null): Promise<string | null> {
  if (!avatarPath || !storage) return null;
  try {
    return await getDownloadURL(ref(storage, avatarPath));
  } catch {
    return null;
  }
}

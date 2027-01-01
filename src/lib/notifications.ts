import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { arrayUnion, doc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Registers the current device for Expo Push Notifications and saves the token
 * on the user's Firestore profile document. Safe no-op in simulators/web.
 */
export async function registerPushToken(userId: string): Promise<string | null> {
  if (Platform.OS === 'web' || !db) return null;

  try {
    const Notifications = await import('expo-notifications');

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Splittu Alerts',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 200, 100, 200],
      });
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const tokenResult = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const expoPushToken = tokenResult.data;

    await setDoc(
      doc(db, 'users', userId),
      {
        pushTokens: arrayUnion(expoPushToken),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );

    return expoPushToken;
  } catch {
    return null;
  }
}

export function generateIdempotencyKey(prefix = 'op'): string {
  const rand = Math.random().toString(36).slice(2, 12);
  const rand2 = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}${rand2}`;
}

import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, orderBy, query, where, type Unsubscribe } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '@/lib/firebase';
import { ensureUserProfile } from '@/services/firestoreService';
import { useAppStore } from '@/store/useAppStore';
import type { ActivityLog, Expense, Group, NotificationItem, Settlement, UserProfile } from '@/types/models';

/**
 * Keeps Firebase Auth + Firestore collections synchronized in real time across devices.
 * Uses onSnapshot listeners so every expense, settlement, member join, and notification
 * updates immediately without reloading.
 */
export function useFirebaseRealtimeSync() {
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) return;
    const fbAuth = auth;
    const fbDb = db;

    let groupSubUnsub: Unsubscribe | null = null;
    let notifUnsub: Unsubscribe | null = null;
    const subCollectionUnsubs = new Map<string, Unsubscribe[]>();

    const cleanupSubCollections = () => {
      for (const unsubs of subCollectionUnsubs.values()) {
        for (const u of unsubs) u();
      }
      subCollectionUnsubs.clear();
    };

    const unsubAuth = onAuthStateChanged(fbAuth, async (fbUser) => {
      groupSubUnsub?.();
      notifUnsub?.();
      cleanupSubCollections();

      if (!fbUser) {
        useAppStore.getState().clearSessionState();
        return;
      }

      let profile: UserProfile;
      try {
        profile = await ensureUserProfile({
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Paymigo Member',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL ?? null,
        });
      } catch (err) {
        console.error('Failed to sync Firestore profile:', err);
        profile = {
          id: fbUser.uid,
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Paymigo Member',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL ?? null,
          currency: 'INR',
          avatarColor: '#FF7A00',
          createdAt: new Date().toISOString(),
        };
      }

      useAppStore.setState({
        isAuthenticated: true,
        authMode: 'firebase',
        currentUserId: fbUser.uid,
        users: [profile],
      });

      // Live listener on user notifications
      const notifQuery = query(
        collection(fbDb, 'notifications'),
        where('userId', '==', fbUser.uid),
        orderBy('createdAt', 'desc'),
      );
      notifUnsub = onSnapshot(
        notifQuery,
        (snap) => {
          const notifications: NotificationItem[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }));
          useAppStore.setState({ notifications });
        },
        (err) => console.error('Notifications listener error:', err.message),
      );

      // Live listener on groups where current user is a member
      const groupsQuery = query(
        collection(fbDb, 'groups'),
        where('memberIds', 'array-contains', fbUser.uid),
      );
      groupSubUnsub = onSnapshot(groupsQuery, (snap) => {
        const groups: Group[] = [];
        const userMap = new Map<string, UserProfile>();
        userMap.set(profile.id, profile);
        const activeGroupIds = new Set<string>();

        for (const d of snap.docs) {
          const data = d.data();
          const rawMembers = (Array.isArray(data.members) ? data.members : []) as Array<{
            userId: string;
            name?: string;
            email?: string;
            upiId?: string;
            avatarColor?: string;
            role: 'owner' | 'admin' | 'member';
            joinedAt: string;
            removedAt?: string | null;
          }>;

          for (const m of rawMembers) {
            if (!userMap.has(m.userId)) {
              userMap.set(m.userId, {
                id: m.userId,
                name: m.name || 'Member',
                email: m.email || '',
                upiId: m.upiId,
                currency: 'INR',
                avatarColor: m.avatarColor || '#FF7A00',
                createdAt: m.joinedAt,
              });
            }
          }

          activeGroupIds.add(d.id);
          groups.push({
            id: d.id,
            name: String(data.name ?? 'Group'),
            description: (data.description as string | null) ?? undefined,
            category: (data.category as Group['category']) ?? 'Other',
            currency: 'INR',
            simplifyDebts: Boolean(data.simplifyDebts ?? true),
            createdBy: String(data.createdBy ?? ''),
            members: rawMembers.map((m) => ({
              userId: m.userId,
              role: m.role,
              joinedAt: m.joinedAt,
              removedAt: m.removedAt ?? null,
            })),
            createdAt: String(data.createdAt ?? ''),
            updatedAt: String(data.updatedAt ?? ''),
          });
        }

        groups.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        useAppStore.setState({ groups, users: [...userMap.values()] });

        // Detach listeners for groups no longer active
        for (const [gid, unsubs] of subCollectionUnsubs.entries()) {
          if (!activeGroupIds.has(gid)) {
            for (const u of unsubs) u();
            subCollectionUnsubs.delete(gid);
          }
        }

        // Attach subcollection listeners for newly discovered groups
        for (const gid of activeGroupIds) {
          if (subCollectionUnsubs.has(gid)) continue;

          const expUnsub = onSnapshot(
            collection(fbDb, 'groups', gid, 'expenses'),
            (expSnap) => {
              const groupExpenses: Expense[] = expSnap.docs
                .map((ed) => ({ id: ed.id, ...(ed.data() as Omit<Expense, 'id'>) }))
                .filter((e) => !e.deletedAt);
              useAppStore.setState((s) => ({
                expenses: [...s.expenses.filter((e) => e.groupId !== gid), ...groupExpenses].sort((a, b) =>
                  b.expenseDate.localeCompare(a.expenseDate),
                ),
              }));
            },
          );

          const stUnsub = onSnapshot(
            collection(fbDb, 'groups', gid, 'settlements'),
            (stSnap) => {
              const groupSettlements: Settlement[] = stSnap.docs.map((sd) => ({
                id: sd.id,
                ...(sd.data() as Omit<Settlement, 'id'>),
              }));
              useAppStore.setState((s) => ({
                settlements: [...s.settlements.filter((x) => x.groupId !== gid), ...groupSettlements].sort(
                  (a, b) => b.createdAt.localeCompare(a.createdAt),
                ),
              }));
            },
          );

          const logUnsub = onSnapshot(
            query(collection(fbDb, 'groups', gid, 'activityLogs'), orderBy('createdAt', 'desc')),
            (logSnap) => {
              const groupLogs: ActivityLog[] = logSnap.docs.map((ld) => ({
                id: ld.id,
                ...(ld.data() as Omit<ActivityLog, 'id'>),
              }));
              useAppStore.setState((s) => ({
                activityLogs: [...s.activityLogs.filter((x) => x.groupId !== gid), ...groupLogs].sort(
                  (a, b) => b.createdAt.localeCompare(a.createdAt),
                ),
              }));
            },
          );

          subCollectionUnsubs.set(gid, [expUnsub, stUnsub, logUnsub]);
        }
      });
    });

    return () => {
      unsubAuth();
      groupSubUnsub?.();
      notifUnsub?.();
      cleanupSubCollections();
    };
  }, []);
}

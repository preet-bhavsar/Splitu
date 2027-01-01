"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendGroupInviteEmail = exports.createGroupWithMembers = exports.lookupUserByEmail = exports.sendPaymentReminder = exports.removeGroupMemberAtomic = exports.respondSettlementAtomic = exports.recordSettlementAtomic = exports.deleteExpenseAtomic = exports.saveExpenseAtomic = exports.acceptGroupInvitation = exports.previewGroupInvitation = exports.revokeGroupInvitation = exports.createGroupInvitation = void 0;
const node_crypto_1 = require("node:crypto");
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const firebase_functions_1 = require("firebase-functions");
const params_1 = require("firebase-functions/params");
const https_1 = require("firebase-functions/v2/https");
const resend_1 = require("resend");
const emailTemplate_1 = require("./emailTemplate");
admin.initializeApp();
const db = admin.firestore();
const REGION = 'asia-south1';
// Stored securely in Firebase Secret Manager — NEVER exposed to frontend code.
const resendApiKey = (0, params_1.defineSecret)('RESEND_API_KEY');
// Configure via `firebase functions:config` / `.env.<projectId>` parameters.
const resendFromEmail = (0, params_1.defineString)('RESEND_FROM_EMAIL', {
    default: 'Splitu <onboarding@resend.dev>',
});
const appBaseUrl = (0, params_1.defineString)('APP_BASE_URL', {
    default: 'https://splitu.vercel.app',
});
function sha256Hex(value) {
    return (0, node_crypto_1.createHash)('sha256').update(value).digest('hex');
}
function assertAuth(auth) {
    if (!auth?.uid) {
        throw new https_1.HttpsError('unauthenticated', 'Please sign in to perform this action.');
    }
    return auth.uid;
}
function assertSafePositiveInt(val, label) {
    if (typeof val !== 'number' || !Number.isSafeInteger(val) || val <= 0) {
        throw new https_1.HttpsError('invalid-argument', `${label} must be a positive integer (paise).`);
    }
    return val;
}
function assertSafeNonNegInt(val, label) {
    if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < 0) {
        throw new https_1.HttpsError('invalid-argument', `${label} must be a non-negative integer (paise).`);
    }
    return val;
}
// ---------------------------------------------------------------------------
// 1. Admin-only: Create cryptographically secure group invitation
//    Raw token is returned ONCE; only SHA-256 tokenHash is persisted in Firestore.
// ---------------------------------------------------------------------------
exports.createGroupInvitation = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, ttlHours = 168, maxUses = 25 } = request.data;
    if (!groupId || typeof groupId !== 'string') {
        throw new https_1.HttpsError('invalid-argument', 'groupId is required.');
    }
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 2160) {
        throw new https_1.HttpsError('invalid-argument', 'Expiration must be between 1 hour and 90 days.');
    }
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 500) {
        throw new https_1.HttpsError('invalid-argument', 'maxUses must be between 1 and 500.');
    }
    const groupSnap = await db.collection('groups').doc(groupId).get();
    if (!groupSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Group not found.');
    }
    const group = groupSnap.data();
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    const memberRoles = group.memberRoles ?? {};
    if (!memberIds.includes(uid) || !['owner', 'admin'].includes(memberRoles[uid] ?? '')) {
        throw new https_1.HttpsError('permission-denied', 'Only group owners and admins can create invitations.');
    }
    const rawToken = (0, node_crypto_1.randomBytes)(24).toString('hex'); // 192 bits entropy
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
    const ref = db.collection('groupInvitations').doc();
    const docData = {
        groupId,
        tokenHash,
        createdBy: uid,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
        maxUses,
        usesCount: 0,
        status: 'active',
        revokedAt: null,
    };
    await ref.set(docData);
    await db.collection('groups').doc(groupId).collection('activityLogs').add({
        groupId,
        actorId: uid,
        entityType: 'invite',
        entityId: ref.id,
        action: 'created',
        summary: 'Created a new shareable invitation link',
        createdAt: nowIso,
    });
    return {
        id: ref.id,
        groupId,
        token: rawToken,
        createdBy: uid,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
        maxUses,
        usesCount: 0,
        status: 'active',
        revokedAt: null,
    };
});
// ---------------------------------------------------------------------------
// 2. Admin-only: Revoke invitation link
// ---------------------------------------------------------------------------
exports.revokeGroupInvitation = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { inviteId } = request.data;
    if (!inviteId) {
        throw new https_1.HttpsError('invalid-argument', 'inviteId is required.');
    }
    const invRef = db.collection('groupInvitations').doc(inviteId);
    const invSnap = await invRef.get();
    if (!invSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Invitation not found.');
    }
    const inv = invSnap.data();
    const groupSnap = await db.collection('groups').doc(inv.groupId).get();
    const group = groupSnap.data();
    const memberRoles = group?.memberRoles ?? {};
    if (!['owner', 'admin'].includes(memberRoles[uid] ?? '')) {
        throw new https_1.HttpsError('permission-denied', 'Only group owners and admins can revoke invitations.');
    }
    await invRef.update({
        status: 'revoked',
        revokedAt: new Date().toISOString(),
    });
    return { ok: true };
});
// ---------------------------------------------------------------------------
// 3. Safe public preview (callable signed-out or signed-in; zero PII leaks)
// ---------------------------------------------------------------------------
exports.previewGroupInvitation = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const rawToken = String(request.data?.token ?? '').trim();
    if (rawToken.length < 6 || rawToken.length > 128) {
        return { status: 'invalid', message: 'Invitation link is invalid.' };
    }
    const tokenHash = sha256Hex(rawToken);
    const querySnap = await db
        .collection('groupInvitations')
        .where('tokenHash', '==', tokenHash)
        .limit(1)
        .get();
    if (querySnap.empty) {
        return { status: 'invalid', message: 'This invitation link does not exist.' };
    }
    const inv = querySnap.docs[0].data();
    const groupSnap = await db.collection('groups').doc(inv.groupId).get();
    if (!groupSnap.exists) {
        return { status: 'invalid', message: 'The group for this invitation no longer exists.' };
    }
    const group = groupSnap.data();
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    const inviterSnap = await db.collection('users').doc(inv.createdBy).get();
    const inviterName = inviterSnap.data()?.name ?? 'A Splitu member';
    const uid = request.auth?.uid;
    let status = 'valid';
    if (uid && memberIds.includes(uid)) {
        status = 'already_member';
    }
    else if (inv.status === 'revoked') {
        status = 'revoked';
    }
    else if (new Date(inv.expiresAt).getTime() < Date.now()) {
        status = 'expired';
    }
    else if (inv.status === 'exhausted' || Number(inv.usesCount) >= Number(inv.maxUses)) {
        status = 'exhausted';
    }
    return {
        status,
        group_id: groupSnap.id,
        group_name: group.name,
        group_description: group.description ?? null,
        group_type: group.category,
        currency: group.currency ?? 'INR',
        member_count: memberIds.length,
        inviter_name: inviterName,
        expires_at: inv.expiresAt,
        max_uses: inv.maxUses,
        uses_count: inv.usesCount,
        created_at: inv.createdAt,
    };
});
// ---------------------------------------------------------------------------
// 4. Race-condition-safe atomic invitation acceptance (Firestore transaction)
// ---------------------------------------------------------------------------
exports.acceptGroupInvitation = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const rawToken = String(request.data?.token ?? '').trim();
    if (!rawToken) {
        return { ok: false, status: 'invalid', message: 'Missing invitation token.' };
    }
    const tokenHash = sha256Hex(rawToken);
    const querySnap = await db
        .collection('groupInvitations')
        .where('tokenHash', '==', tokenHash)
        .limit(1)
        .get();
    if (querySnap.empty) {
        return { ok: false, status: 'invalid', message: 'Invalid invitation link.' };
    }
    const invRef = querySnap.docs[0].ref;
    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.data() ?? {};
    const displayName = userData.name || request.auth?.token.name || 'Splitu Member';
    const email = userData.email || request.auth?.token.email || '';
    const upiId = userData.upiId ?? null;
    const avatarColor = userData.avatarColor || '#059669';
    return db.runTransaction(async (tx) => {
        const freshInvSnap = await tx.get(invRef);
        if (!freshInvSnap.exists) {
            return { ok: false, status: 'invalid', message: 'Invitation not found.' };
        }
        const inv = freshInvSnap.data();
        const groupRef = db.collection('groups').doc(inv.groupId);
        const groupSnap = await tx.get(groupRef);
        if (!groupSnap.exists) {
            return { ok: false, status: 'invalid', message: 'Group not found.' };
        }
        const group = groupSnap.data();
        const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
        if (memberIds.includes(uid)) {
            return {
                ok: true,
                status: 'already_member',
                group_id: groupRef.id,
                group_name: group.name,
                message: 'You are already a member of this group.',
            };
        }
        if (inv.status === 'revoked') {
            return { ok: false, status: 'revoked', message: 'This invitation has been revoked.' };
        }
        if (new Date(inv.expiresAt).getTime() < Date.now()) {
            return { ok: false, status: 'expired', message: 'This invitation has expired.' };
        }
        const usesCount = Number(inv.usesCount ?? 0);
        const maxUses = Number(inv.maxUses ?? 25);
        if (inv.status === 'exhausted' || usesCount >= maxUses) {
            tx.update(invRef, { status: 'exhausted' });
            return { ok: false, status: 'exhausted', message: 'This invitation has reached its max uses.' };
        }
        const nowIso = new Date().toISOString();
        const existingMembers = Array.isArray(group.members)
            ? group.members
            : [];
        const filteredMembers = existingMembers.filter((m) => m.userId !== uid);
        filteredMembers.push({
            userId: uid,
            name: displayName,
            email,
            ...(upiId ? { upiId } : {}),
            avatarColor,
            role: 'member',
            joinedAt: nowIso,
            removedAt: null,
        });
        tx.update(groupRef, {
            memberIds: firestore_1.FieldValue.arrayUnion(uid),
            [`memberRoles.${uid}`]: 'member',
            members: filteredMembers,
            updatedAt: nowIso,
        });
        tx.update(invRef, {
            usesCount: usesCount + 1,
            status: usesCount + 1 >= maxUses ? 'exhausted' : 'active',
        });
        const logRef = groupRef.collection('activityLogs').doc();
        tx.set(logRef, {
            groupId: groupRef.id,
            actorId: uid,
            entityType: 'member',
            entityId: uid,
            action: 'joined',
            summary: `${displayName} joined via invitation link`,
            createdAt: nowIso,
        });
        // Notify existing active group members
        for (const memberUid of memberIds) {
            if (memberUid === uid)
                continue;
            const notifRef = db.collection('notifications').doc();
            tx.set(notifRef, {
                userId: memberUid,
                groupId: groupRef.id,
                type: 'group_activity',
                title: String(group.name),
                body: `${displayName} joined your group via invitation link.`,
                href: `/groups/${groupRef.id}`,
                readAt: null,
                createdAt: nowIso,
            });
        }
        return {
            ok: true,
            status: 'accepted',
            group_id: groupRef.id,
            group_name: group.name,
            message: `Welcome to ${String(group.name)}!`,
        };
    });
});
function validateExpensePayload(totalAmountMinor, payers, splits, memberIds) {
    const total = assertSafePositiveInt(totalAmountMinor, 'totalAmountMinor');
    const payerSum = payers.reduce((acc, p) => acc + assertSafeNonNegInt(p.paidAmountMinor, 'payer'), 0);
    if (payerSum !== total) {
        throw new https_1.HttpsError('invalid-argument', `Payer sum (${payerSum}) must equal total (${total}).`);
    }
    const splitSum = splits.reduce((acc, s) => acc + assertSafeNonNegInt(s.owedAmountMinor, 'split'), 0);
    if (splitSum !== total) {
        throw new https_1.HttpsError('invalid-argument', `Split sum (${splitSum}) must equal total (${total}).`);
    }
    for (const uid of [...payers.map((p) => p.userId), ...splits.map((s) => s.userId)]) {
        if (!memberIds.includes(uid)) {
            throw new https_1.HttpsError('permission-denied', 'All payers and split participants must belong to the group.');
        }
    }
}
exports.saveExpenseAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { expenseId, groupId, title, totalAmountMinor, category, splitType, payers, splits, expenseDate, notes, receipt, } = request.data;
    if (!groupId || !title?.trim()) {
        throw new https_1.HttpsError('invalid-argument', 'groupId and title are required.');
    }
    const groupRef = db.collection('groups').doc(groupId);
    const userSnap = await db.collection('users').doc(uid).get();
    const actorName = userSnap.data()?.name ?? 'Member';
    return db.runTransaction(async (tx) => {
        const groupSnap = await tx.get(groupRef);
        if (!groupSnap.exists)
            throw new https_1.HttpsError('not-found', 'Group not found.');
        const group = groupSnap.data();
        const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
        if (!memberIds.includes(uid)) {
            throw new https_1.HttpsError('permission-denied', 'Must be an active group member.');
        }
        validateExpensePayload(totalAmountMinor, payers ?? [], splits ?? [], memberIds);
        const nowIso = new Date().toISOString();
        const isUpdate = Boolean(expenseId);
        const expRef = expenseId
            ? groupRef.collection('expenses').doc(expenseId)
            : groupRef.collection('expenses').doc();
        let nextVersion = 1;
        if (isUpdate) {
            const prev = await tx.get(expRef);
            if (!prev.exists)
                throw new https_1.HttpsError('not-found', 'Expense not found.');
            nextVersion = Number(prev.data()?.version ?? 1) + 1;
            tx.update(expRef, {
                title: title.trim(),
                totalAmountMinor,
                category,
                splitType,
                payers,
                splits,
                expenseDate,
                notes: notes?.trim() || null,
                receipt: receipt ?? prev.data()?.receipt ?? null,
                updatedBy: uid,
                version: nextVersion,
                updatedAt: nowIso,
            });
        }
        else {
            tx.set(expRef, {
                groupId,
                title: title.trim(),
                totalAmountMinor,
                currency: 'INR',
                category,
                splitType,
                payers,
                splits,
                expenseDate,
                notes: notes?.trim() || null,
                receipt: receipt ?? null,
                createdBy: uid,
                updatedBy: uid,
                version: 1,
                deletedAt: null,
                createdAt: nowIso,
                updatedAt: nowIso,
            });
        }
        tx.update(groupRef, { updatedAt: nowIso });
        tx.set(groupRef.collection('activityLogs').doc(), {
            groupId,
            actorId: uid,
            entityType: 'expense',
            entityId: expRef.id,
            action: isUpdate ? 'updated' : 'created',
            summary: `${actorName} ${isUpdate ? 'updated' : 'added'} "${title.trim()}" (${splitType} split)`,
            amountMinor: totalAmountMinor,
            createdAt: nowIso,
        });
        for (const memberUid of memberIds) {
            if (memberUid === uid)
                continue;
            tx.set(db.collection('notifications').doc(), {
                userId: memberUid,
                groupId,
                entityId: expRef.id,
                type: isUpdate ? 'expense_updated' : 'expense_added',
                title: String(group.name),
                body: `${actorName} ${isUpdate ? 'updated' : 'added'} "${title.trim()}"`,
                href: `/expenses/${expRef.id}`,
                readAt: null,
                createdAt: nowIso,
            });
        }
        return { id: expRef.id, version: nextVersion };
    });
});
exports.deleteExpenseAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, expenseId } = request.data;
    if (!groupId || !expenseId)
        throw new https_1.HttpsError('invalid-argument', 'groupId and expenseId required.');
    const groupRef = db.collection('groups').doc(groupId);
    const expRef = groupRef.collection('expenses').doc(expenseId);
    const nowIso = new Date().toISOString();
    await db.runTransaction(async (tx) => {
        const [groupSnap, expSnap] = await Promise.all([tx.get(groupRef), tx.get(expRef)]);
        if (!groupSnap.exists || !expSnap.exists)
            throw new https_1.HttpsError('not-found', 'Record not found.');
        const group = groupSnap.data();
        const exp = expSnap.data();
        const role = (group.memberRoles ?? {})[uid];
        if (exp.createdBy !== uid && !['owner', 'admin'].includes(role)) {
            throw new https_1.HttpsError('permission-denied', 'Only the creator or admin can delete this expense.');
        }
        tx.update(expRef, { deletedAt: nowIso, updatedBy: uid, updatedAt: nowIso });
        tx.set(groupRef.collection('activityLogs').doc(), {
            groupId,
            actorId: uid,
            entityType: 'expense',
            entityId: expenseId,
            action: 'deleted',
            summary: `Deleted expense "${String(exp.title)}"`,
            amountMinor: Number(exp.totalAmountMinor),
            createdAt: nowIso,
        });
    });
    return { ok: true };
});
// ---------------------------------------------------------------------------
// 6. Atomic Settlements (record + confirm/reject/cancel with audit history)
// ---------------------------------------------------------------------------
exports.recordSettlementAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, fromUserId, toUserId, amountMinor, method, note, upiRefTr, upiUtr } = request.data;
    assertSafePositiveInt(amountMinor, 'amountMinor');
    if (fromUserId === toUserId) {
        throw new https_1.HttpsError('invalid-argument', 'Payer and recipient must be different members.');
    }
    const groupRef = db.collection('groups').doc(groupId);
    const nowIso = new Date().toISOString();
    return db.runTransaction(async (tx) => {
        const groupSnap = await tx.get(groupRef);
        if (!groupSnap.exists)
            throw new https_1.HttpsError('not-found', 'Group not found.');
        const group = groupSnap.data();
        const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
        if (!memberIds.includes(uid) || !memberIds.includes(fromUserId) || !memberIds.includes(toUserId)) {
            throw new https_1.HttpsError('permission-denied', 'All users must belong to the group.');
        }
        const immediate = uid === toUserId;
        const status = immediate ? 'confirmed' : 'pending';
        const ref = groupRef.collection('settlements').doc();
        tx.set(ref, {
            groupId,
            fromUserId,
            toUserId,
            amountMinor,
            currency: 'INR',
            method,
            status,
            upiRefTr: upiRefTr ?? null,
            upiUtr: upiUtr ?? null,
            note: note?.trim() || null,
            createdBy: uid,
            confirmedBy: immediate ? uid : null,
            paidAt: nowIso,
            confirmedAt: immediate ? nowIso : null,
            cancelledAt: null,
            createdAt: nowIso,
        });
        tx.set(groupRef.collection('activityLogs').doc(), {
            groupId,
            actorId: uid,
            entityType: 'settlement',
            entityId: ref.id,
            action: immediate ? 'confirmed' : 'created',
            summary: `Recorded ${method.toUpperCase()} settlement (${status})`,
            amountMinor,
            createdAt: nowIso,
        });
        const notifyTarget = immediate ? fromUserId : toUserId;
        tx.set(db.collection('notifications').doc(), {
            userId: notifyTarget,
            groupId,
            entityId: ref.id,
            type: immediate ? 'settlement_confirmed' : 'settlement_pending',
            title: String(group.name),
            body: immediate ? 'Your payment was confirmed.' : 'A payment was recorded — please confirm receipt.',
            href: '/settle',
            readAt: null,
            createdAt: nowIso,
        });
        return { id: ref.id, status };
    });
});
exports.respondSettlementAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, settlementId, action } = request.data;
    const groupRef = db.collection('groups').doc(groupId);
    const stRef = groupRef.collection('settlements').doc(settlementId);
    const nowIso = new Date().toISOString();
    await db.runTransaction(async (tx) => {
        const [groupSnap, stSnap] = await Promise.all([tx.get(groupRef), tx.get(stRef)]);
        if (!groupSnap.exists || !stSnap.exists)
            throw new https_1.HttpsError('not-found', 'Settlement not found.');
        const st = stSnap.data();
        const role = (groupSnap.data()?.memberRoles ?? {})[uid];
        if (action === 'confirm' || action === 'reject') {
            if (st.status !== 'pending')
                throw new https_1.HttpsError('failed-precondition', 'Only pending settlements can be confirmed or rejected.');
            if (st.toUserId !== uid)
                throw new https_1.HttpsError('permission-denied', 'Only the recipient can confirm or reject.');
            tx.update(stRef, {
                status: action === 'confirm' ? 'confirmed' : 'rejected',
                confirmedBy: uid,
                confirmedAt: nowIso,
            });
        }
        else if (action === 'cancel') {
            if (st.createdBy !== uid && st.fromUserId !== uid && !['owner', 'admin'].includes(role)) {
                throw new https_1.HttpsError('permission-denied', 'Not authorized to cancel this settlement.');
            }
            tx.update(stRef, { status: 'cancelled', cancelledAt: nowIso });
        }
        else {
            throw new https_1.HttpsError('invalid-argument', 'Invalid action.');
        }
        tx.set(groupRef.collection('activityLogs').doc(), {
            groupId,
            actorId: uid,
            entityType: 'settlement',
            entityId: settlementId,
            action: action === 'confirm' ? 'confirmed' : action === 'reject' ? 'rejected' : 'cancelled',
            summary: `Settlement ${action}ed (audit logged)`,
            amountMinor: Number(st.amountMinor),
            createdAt: nowIso,
        });
    });
    return { ok: true };
});
// ---------------------------------------------------------------------------
// 7. Admin-only: Soft-remove group member (preserves financial history)
// ---------------------------------------------------------------------------
exports.removeGroupMemberAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, targetUserId } = request.data;
    if (!groupId || !targetUserId) {
        throw new https_1.HttpsError('invalid-argument', 'groupId and targetUserId are required.');
    }
    if (targetUserId === uid) {
        throw new https_1.HttpsError('invalid-argument', 'Use leave flow instead of removing yourself.');
    }
    const groupRef = db.collection('groups').doc(groupId);
    const nowIso = new Date().toISOString();
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(groupRef);
        if (!snap.exists)
            throw new https_1.HttpsError('not-found', 'Group not found.');
        const group = snap.data();
        const roles = group.memberRoles ?? {};
        if (!['owner', 'admin'].includes(roles[uid] ?? '')) {
            throw new https_1.HttpsError('permission-denied', 'Only group owners and admins can remove members.');
        }
        if (roles[targetUserId] === 'owner') {
            throw new https_1.HttpsError('failed-precondition', 'Cannot remove the group owner.');
        }
        const members = Array.isArray(group.members) ? group.members : [];
        const targetName = String(members.find((m) => m.userId === targetUserId)?.name ?? 'Member');
        const updatedMembers = members.map((m) => m.userId === targetUserId ? { ...m, removedAt: nowIso } : m);
        tx.update(groupRef, {
            memberIds: firestore_1.FieldValue.arrayRemove(targetUserId),
            [`memberRoles.${targetUserId}`]: firestore_1.FieldValue.delete(),
            members: updatedMembers,
            updatedAt: nowIso,
        });
        tx.set(groupRef.collection('activityLogs').doc(), {
            groupId,
            actorId: uid,
            entityType: 'member',
            entityId: targetUserId,
            action: 'removed',
            summary: `${targetName} was removed (historical records preserved)`,
            createdAt: nowIso,
        });
    });
    return { ok: true };
});
// ---------------------------------------------------------------------------
// 8. Payment reminder notification (rate-limited via activityLogs)
// ---------------------------------------------------------------------------
exports.sendPaymentReminder = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, toUserId, amountMinor } = request.data;
    if (!groupId || !toUserId || toUserId === uid) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid reminder request.');
    }
    const safeAmount = assertSafePositiveInt(amountMinor, 'amountMinor');
    const groupSnap = await db.collection('groups').doc(groupId).get();
    if (!groupSnap.exists)
        throw new https_1.HttpsError('not-found', 'Group not found.');
    const group = groupSnap.data();
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    if (!memberIds.includes(uid) || !memberIds.includes(toUserId)) {
        throw new https_1.HttpsError('permission-denied', 'Both users must be active group members.');
    }
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await db
        .collection('groups')
        .doc(groupId)
        .collection('activityLogs')
        .where('createdAt', '>=', sinceIso)
        .get();
    const alreadySent = recent.docs.some((d) => {
        const data = d.data();
        return data.actorId === uid && data.entityId === toUserId && data.action === 'reminder_sent';
    });
    if (alreadySent) {
        throw new https_1.HttpsError('resource-exhausted', 'A reminder was already sent in the last 24 hours.');
    }
    const actorSnap = await db.collection('users').doc(uid).get();
    const actorName = actorSnap.data()?.name ?? 'A friend';
    const amountLabel = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(safeAmount / 100);
    const nowIso = new Date().toISOString();
    await Promise.all([
        db.collection('notifications').add({
            userId: toUserId,
            groupId,
            type: 'payment_request',
            title: String(group.name),
            body: `${actorName} sent a gentle payment reminder for ${amountLabel}.`,
            href: '/settle',
            readAt: null,
            createdAt: nowIso,
        }),
        db.collection('groups').doc(groupId).collection('activityLogs').add({
            groupId,
            actorId: uid,
            entityType: 'member',
            entityId: toUserId,
            action: 'reminder_sent',
            summary: `${actorName} sent a payment reminder for ${amountLabel}`,
            amountMinor: safeAmount,
            createdAt: nowIso,
        }),
    ]);
    return { ok: true };
});
// ---------------------------------------------------------------------------
// 9. Secure user lookup by email (minimal public profile; zero PII leaks)
// ---------------------------------------------------------------------------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
exports.lookupUserByEmail = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const rawEmail = String(request.data?.email ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(rawEmail)) {
        throw new https_1.HttpsError('invalid-argument', 'Please enter a valid email address.');
    }
    // First check Firestore users profile collection
    const snap = await db.collection('users').where('email', '==', rawEmail).limit(1).get();
    if (!snap.empty) {
        const docSnap = snap.docs[0];
        if (docSnap.id === uid) {
            throw new https_1.HttpsError('already-exists', 'You are already added as the group creator.');
        }
        const d = docSnap.data();
        return {
            exists: true,
            user: {
                uid: docSnap.id,
                name: String(d.name ?? rawEmail.split('@')[0]),
                email: rawEmail,
                avatarColor: String(d.avatarColor ?? '#059669'),
            },
        };
    }
    // Fallback: check Firebase Auth directly in case user signed up without profile doc yet
    try {
        const authUser = await admin.auth().getUserByEmail(rawEmail);
        if (authUser.uid === uid) {
            throw new https_1.HttpsError('already-exists', 'You are already added as the group creator.');
        }
        return {
            exists: true,
            user: {
                uid: authUser.uid,
                name: authUser.displayName || rawEmail.split('@')[0],
                email: rawEmail,
                avatarColor: '#059669',
            },
        };
    }
    catch (err) {
        if (err instanceof https_1.HttpsError)
            throw err;
        return { exists: false, email: rawEmail };
    }
});
// ---------------------------------------------------------------------------
// 10. Atomic group creation with existing members + pending email invitations
// ---------------------------------------------------------------------------
exports.createGroupWithMembers = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, name, description, category = 'Friends', simplifyDebts = true, existingMemberUids = [], pendingEmails = [], } = request.data;
    if (!name || name.trim().length < 2) {
        throw new https_1.HttpsError('invalid-argument', 'Group name must be at least 2 characters.');
    }
    const nowIso = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const ownerSnap = await db.collection('users').doc(uid).get();
    const ownerData = ownerSnap.data() ?? {};
    const ownerName = String(ownerData.name ?? request.auth?.token.name ?? 'Owner');
    const ownerEmail = String(ownerData.email ?? request.auth?.token.email ?? '');
    const ownerColor = String(ownerData.avatarColor ?? '#059669');
    const uniqueMemberUids = [...new Set(existingMemberUids.filter((id) => typeof id === 'string' && id && id !== uid))];
    const memberIds = [uid];
    const memberRoles = { [uid]: 'owner' };
    const members = [
        {
            userId: uid,
            name: ownerName,
            email: ownerEmail,
            ...(ownerData.upiId ? { upiId: ownerData.upiId } : {}),
            avatarColor: ownerColor,
            role: 'owner',
            joinedAt: nowIso,
            removedAt: null,
        },
    ];
    // Fetch verified profiles for existing members
    for (const mUid of uniqueMemberUids) {
        const mSnap = await db.collection('users').doc(mUid).get();
        if (mSnap.exists) {
            const md = mSnap.data();
            memberIds.push(mUid);
            memberRoles[mUid] = 'member';
            members.push({
                userId: mUid,
                name: String(md.name ?? 'Member'),
                email: String(md.email ?? ''),
                ...(md.upiId ? { upiId: md.upiId } : {}),
                avatarColor: String(md.avatarColor ?? '#0284C7'),
                role: 'member',
                joinedAt: nowIso,
                removedAt: null,
            });
        }
        else {
            try {
                const authUser = await admin.auth().getUser(mUid);
                memberIds.push(mUid);
                memberRoles[mUid] = 'member';
                members.push({
                    userId: mUid,
                    name: authUser.displayName || authUser.email?.split('@')[0] || 'Member',
                    email: authUser.email ?? '',
                    avatarColor: '#0284C7',
                    role: 'member',
                    joinedAt: nowIso,
                    removedAt: null,
                });
            }
            catch {
                // Skip invalid UID
            }
        }
    }
    const groupRef = groupId ? db.collection('groups').doc(groupId) : db.collection('groups').doc();
    const batch = db.batch();
    batch.set(groupRef, {
        name: name.trim(),
        description: description?.trim() || null,
        category,
        currency: 'INR',
        simplifyDebts: Boolean(simplifyDebts),
        smartSettlementEnabled: Boolean(simplifyDebts),
        createdBy: uid,
        memberIds,
        memberRoles,
        members,
        createdAt: nowIso,
        updatedAt: nowIso,
    });
    batch.set(groupRef.collection('activityLogs').doc(), {
        groupId: groupRef.id,
        actorId: uid,
        entityType: 'group',
        entityId: groupRef.id,
        action: 'created',
        summary: `${ownerName} created group "${name.trim()}"`,
        createdAt: nowIso,
    });
    // Notify added existing users
    for (const mUid of memberIds) {
        if (mUid === uid)
            continue;
        batch.set(db.collection('notifications').doc(), {
            userId: mUid,
            groupId: groupRef.id,
            type: 'group_activity',
            title: name.trim(),
            body: `${ownerName} added you to "${name.trim()}".`,
            href: `/groups/${groupRef.id}`,
            readAt: null,
            createdAt: nowIso,
        });
    }
    // Create secure single-use SHA-256 hashed invitations for unregistered emails
    const normalizedPending = [
        ...new Set(pendingEmails
            .map((e) => String(e).trim().toLowerCase())
            .filter((e) => EMAIL_RE.test(e) && e !== ownerEmail.toLowerCase())),
    ];
    const createdInvitations = [];
    for (const email of normalizedPending) {
        const rawToken = (0, node_crypto_1.randomBytes)(24).toString('hex');
        const tokenHash = sha256Hex(rawToken);
        const invRef = db.collection('groupInvitations').doc();
        batch.set(invRef, {
            groupId: groupRef.id,
            tokenHash,
            invitedEmail: email,
            createdBy: uid,
            createdAt: nowIso,
            expiresAt: expiresAtIso,
            maxUses: 1,
            usesCount: 0,
            status: 'active',
            revokedAt: null,
        });
        createdInvitations.push({
            id: invRef.id,
            email,
            token: rawToken,
            expiresAt: expiresAtIso,
        });
    }
    await batch.commit();
    return {
        groupId: groupRef.id,
        invitations: createdInvitations,
    };
});
// ---------------------------------------------------------------------------
// 11. Send Group Invitation Email via Resend API (Firebase Secret Manager)
//     NEVER marks an invitation as 'sent' unless Resend confirms acceptance.
// ---------------------------------------------------------------------------
exports.sendGroupInviteEmail = (0, https_1.onCall)({ region: REGION, secrets: [resendApiKey] }, async (request) => {
    const uid = assertAuth(request.auth);
    const { groupId, recipientEmail, ttlHours = 168, } = request.data;
    if (!groupId || typeof groupId !== 'string') {
        throw new https_1.HttpsError('invalid-argument', 'groupId is required.');
    }
    const email = String(recipientEmail ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
        throw new https_1.HttpsError('invalid-argument', 'Please enter a valid recipient email address.');
    }
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > 2160) {
        throw new https_1.HttpsError('invalid-argument', 'Expiration must be between 1 hour and 90 days.');
    }
    const apiKey = resendApiKey.value();
    if (!apiKey) {
        firebase_functions_1.logger.error('RESEND_API_KEY secret is missing or empty');
        throw new https_1.HttpsError('failed-precondition', 'Email service is not configured yet. Set RESEND_API_KEY in Firebase Functions secrets.');
    }
    const [groupSnap, inviterSnap] = await Promise.all([
        db.collection('groups').doc(groupId).get(),
        db.collection('users').doc(uid).get(),
    ]);
    if (!groupSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Group not found.');
    }
    const group = groupSnap.data();
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    const memberRoles = group.memberRoles ?? {};
    const members = Array.isArray(group.members) ? group.members : [];
    if (!memberIds.includes(uid) || !['owner', 'admin'].includes(memberRoles[uid] ?? '')) {
        throw new https_1.HttpsError('permission-denied', 'Only group owners and admins can send email invitations.');
    }
    // Reject if recipient is already an active member of this group
    const alreadyMember = members.some((m) => !m.removedAt && String(m.email ?? '').toLowerCase() === email);
    if (alreadyMember) {
        throw new https_1.HttpsError('already-exists', `${email} is already an active member of this group.`);
    }
    // Prevent duplicate active unexpired email invitations for the same recipient
    const existingInvSnap = await db
        .collection('groupInvitations')
        .where('groupId', '==', groupId)
        .where('invitedEmail', '==', email)
        .get();
    const nowMs = Date.now();
    const hasActiveDuplicate = existingInvSnap.docs.some((d) => {
        const inv = d.data();
        return (inv.status === 'active' &&
            inv.emailStatus === 'sent' &&
            new Date(String(inv.expiresAt)).getTime() > nowMs &&
            Number(inv.usesCount ?? 0) < Number(inv.maxUses ?? 1));
    });
    if (hasActiveDuplicate) {
        throw new https_1.HttpsError('already-exists', `An active invitation email was already sent to ${email}. Revoke it first to send a new one.`);
    }
    const inviterName = String(inviterSnap.data()?.name ?? request.auth?.token.name ?? 'A Splitu member');
    const groupName = String(group.name ?? 'Splitu Group');
    const groupCategory = String(group.category ?? 'Shared Expenses');
    const rawToken = (0, node_crypto_1.randomBytes)(24).toString('hex'); // 192 bits entropy
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + ttlHours * 60 * 60 * 1000).toISOString();
    const cleanOrigin = appBaseUrl.value().replace(/\/+$/, '');
    const inviteUrl = `${cleanOrigin}/invite/${encodeURIComponent(rawToken)}`;
    const invRef = db.collection('groupInvitations').doc();
    await invRef.set({
        groupId,
        tokenHash,
        invitedEmail: email,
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
        revokedAt: null,
    });
    const { subject, html, text } = (0, emailTemplate_1.renderGroupInviteEmail)({
        groupName,
        inviterName,
        recipientEmail: email,
        inviteUrl,
        expiresAtIso,
        groupCategory,
    });
    const resend = new resend_1.Resend(apiKey);
    try {
        const result = await resend.emails.send({
            from: resendFromEmail.value(),
            to: [email],
            subject,
            html,
            text,
        });
        if (result.error || !result.data?.id) {
            const errMsg = result.error?.message || 'Resend did not return a message ID.';
            firebase_functions_1.logger.error('Resend rejected invitation email', {
                groupId,
                inviteId: invRef.id,
                recipientEmail: email,
                error: result.error,
            });
            await invRef.update({
                emailStatus: 'failed',
                emailError: errMsg,
            });
            throw new https_1.HttpsError('internal', `Email delivery failed: ${errMsg}`);
        }
        const sentAtIso = new Date().toISOString();
        await invRef.update({
            emailStatus: 'sent',
            emailId: result.data.id,
            emailError: null,
            sentAt: sentAtIso,
        });
        await db.collection('groups').doc(groupId).collection('activityLogs').add({
            groupId,
            actorId: uid,
            entityType: 'invite',
            entityId: invRef.id,
            action: 'created',
            summary: `${inviterName} sent an invitation email to ${email}`,
            createdAt: sentAtIso,
        });
        return {
            id: invRef.id,
            groupId,
            token: rawToken,
            shareUrl: inviteUrl,
            invitedEmail: email,
            createdBy: uid,
            createdAt: nowIso,
            expiresAt: expiresAtIso,
            maxUses: 1,
            usesCount: 0,
            status: 'active',
            emailStatus: 'sent',
            emailId: result.data.id,
            sentAt: sentAtIso,
            revokedAt: null,
        };
    }
    catch (err) {
        if (err instanceof https_1.HttpsError)
            throw err;
        const errMsg = err instanceof Error ? err.message : 'Unexpected email delivery error.';
        firebase_functions_1.logger.error('Failed to send invitation email via Resend', {
            groupId,
            inviteId: invRef.id,
            recipientEmail: email,
            error: errMsg,
        });
        await invRef.update({
            emailStatus: 'failed',
            emailError: errMsg,
        });
        throw new https_1.HttpsError('internal', `Could not send invitation email: ${errMsg}`);
    }
});
//# sourceMappingURL=index.js.map
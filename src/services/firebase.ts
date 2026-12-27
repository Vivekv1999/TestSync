import {
  FirebaseAuthTypes,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged as fbOnAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from '@react-native-firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import {getMessaging, getToken} from '@react-native-firebase/messaging';
import {
  AccountType,
  Campaign,
  CampaignTester,
  FeedbackEntry,
  RuleStatusSnapshot,
  UserProfile,
} from '../types/models';
import {
  addDaysDateKey,
  computeStreak,
  generateInviteCode,
  todayDateKey,
} from '../utils/format';

const authInstance = () => getAuth();
const db = () => getFirestore();

function docExists(snap: {exists: boolean | (() => boolean)}): boolean {
  return typeof snap.exists === 'function' ? snap.exists() : Boolean(snap.exists);
}

export interface CreateCampaignInput {
  ownerUid: string;
  ownerName: string;
  appName: string;
  packageName: string;
  playStoreUrl: string;
  dailyMinutes: number;
  durationDays: number;
  triggerHour: number;
  triggerMinute: number;
  triggerOnFirstUnlock: boolean;
  snoozeMinutes: number;
  dailyMission: string;
}

export const FirebaseService = {
  onAuthStateChanged(cb: (user: FirebaseAuthTypes.User | null) => void) {
    return fbOnAuthStateChanged(authInstance(), cb);
  },

  async signUp(
    email: string,
    password: string,
    displayName: string,
    accountType: AccountType,
  ): Promise<UserProfile> {
    const cred = await createUserWithEmailAndPassword(authInstance(), email.trim(), password);
    const cleanName = displayName.trim() || email.split('@')[0];
    await updateProfile(cred.user, {displayName: cleanName});

    const fcmToken = await this.tryGetFcmToken();
    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cleanName,
      accountType,
      fcmToken,
      createdAt: Date.now(),
    };
    await setDoc(doc(db(), 'users', profile.uid), profile, {merge: true});
    return profile;
  },

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const snap = await getDoc(doc(db(), 'users', uid));
    return docExists(snap) ? (snap.data() as UserProfile) : null;
  },

  async updateAccountType(uid: string, accountType: AccountType): Promise<void> {
    await setDoc(doc(db(), 'users', uid), {accountType}, {merge: true});
  },

  async signIn(email: string, password: string): Promise<UserProfile> {
    const cred = await signInWithEmailAndPassword(authInstance(), email.trim(), password);
    const userRef = doc(db(), 'users', cred.user.uid);
    const snap = await getDoc(userRef);
    const fcmToken = await this.tryGetFcmToken();

    if (docExists(snap)) {
      const data = snap.data() as UserProfile;
      if (fcmToken && fcmToken !== data.fcmToken) {
        await setDoc(userRef, {fcmToken}, {merge: true});
      }
      return {...data, fcmToken: fcmToken ?? data.fcmToken};
    }

    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName || (cred.user.email?.split('@')[0] ?? 'User'),
      fcmToken,
      createdAt: Date.now(),
    };
    await setDoc(userRef, profile, {merge: true});
    return profile;
  },

  async signOut(): Promise<void> {
    await fbSignOut(authInstance());
  },

  async deleteAccount(uid: string): Promise<void> {
    const membershipsSnap = await getDocs(
      collection(db(), 'users', uid, 'memberships'),
    );
    const batch = writeBatch(db());
    membershipsSnap.docs.forEach(d => batch.delete(d.ref));
    batch.delete(doc(db(), 'users', uid));
    await batch.commit();

    const currentUser = authInstance().currentUser;
    if (currentUser) {
      await currentUser.delete();
    }
  },

  async tryGetFcmToken(): Promise<string | undefined> {
    try {
      const token = await getToken(getMessaging());
      return token || undefined;
    } catch {
      return undefined;
    }
  },

  async createCampaign(input: CreateCampaignInput): Promise<Campaign> {
    const startDate = todayDateKey();
    const duration = Math.max(1, input.durationDays || 14);
    const endDate = addDaysDateKey(startDate, duration - 1);
    const ref = doc(collection(db(), 'campaigns'));

    const campaign: Campaign = {
      id: ref.id,
      ownerUid: input.ownerUid,
      ownerName: input.ownerName,
      inviteCode: generateInviteCode(6),
      appName: input.appName.trim(),
      packageName: input.packageName.trim(),
      playStoreUrl:
        input.playStoreUrl.trim() ||
        `https://play.google.com/store/apps/details?id=${input.packageName.trim()}`,
      dailyMinutes: Math.max(1, input.dailyMinutes || 2),
      durationDays: duration,
      triggerHour: input.triggerHour,
      triggerMinute: input.triggerMinute,
      triggerOnFirstUnlock: input.triggerOnFirstUnlock,
      snoozeMinutes: Math.max(1, input.snoozeMinutes || 5),
      dailyMission: input.dailyMission.trim(),
      startDate,
      endDate,
      testerCount: 0,
      createdAt: Date.now(),
    };

    await setDoc(ref, campaign);
    return campaign;
  },

  async updateCampaignSettings(
    campaignId: string,
    updates: {
      dailyMinutes: number;
      triggerHour: number;
      triggerMinute: number;
      triggerOnFirstUnlock: boolean;
      dailyMission: string;
    },
  ): Promise<void> {
    await setDoc(
      doc(db(), 'campaigns', campaignId),
      {
        dailyMinutes: Math.max(1, updates.dailyMinutes || 2),
        triggerHour: Math.max(0, Math.min(23, updates.triggerHour)),
        triggerMinute: Math.max(0, Math.min(59, updates.triggerMinute)),
        triggerOnFirstUnlock: Boolean(updates.triggerOnFirstUnlock),
        dailyMission: updates.dailyMission.trim(),
      },
      {merge: true},
    );
  },

  async deleteCampaign(campaignId: string): Promise<void> {
    const testersSnap = await getDocs(
      collection(db(), 'campaigns', campaignId, 'testers'),
    );
    const feedbackSnap = await getDocs(
      collection(db(), 'campaigns', campaignId, 'feedback'),
    );

    const batch = writeBatch(db());
    testersSnap.docs.forEach(d => batch.delete(d.ref));
    feedbackSnap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();

    await deleteDoc(doc(db(), 'campaigns', campaignId));
  },

  async updateCampaignRule(
    campaignId: string,
    patch: Partial<
      Pick<
        Campaign,
        | 'dailyMinutes'
        | 'triggerHour'
        | 'triggerMinute'
        | 'triggerOnFirstUnlock'
        | 'dailyMission'
        | 'snoozeMinutes'
      >
    >,
  ): Promise<void> {
    await updateDoc(doc(db(), 'campaigns', campaignId), patch);
  },

  async joinCampaignByCode(
    inviteCode: string,
    profile: UserProfile,
  ): Promise<Campaign> {
    const normalized = inviteCode.trim().toUpperCase();
    const q = query(
      collection(db(), 'campaigns'),
      where('inviteCode', '==', normalized),
      limit(1),
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      throw new Error(`No campaign found for invite code "${normalized}".`);
    }

    const campaignDoc = snap.docs[0];
    const campaign = campaignDoc.data() as Campaign;
    const now = Date.now();

    const testerRef = doc(db(), 'campaigns', campaign.id, 'testers', profile.uid);
    const existing = await getDoc(testerRef);

    const batch = writeBatch(db());
    if (!docExists(existing)) {
      const tester: CampaignTester = {
        uid: profile.uid,
        displayName: profile.displayName,
        email: profile.email,
        joinedAt: now,
        membershipStatus: 'ACTIVE',
        consentAcceptedAt: now,
        permissionRevoked: false,
        lastSeenAt: now,
        currentStreak: 0,
        totalCompletedDays: 0,
        latestState: 'PENDING',
        latestDateKey: todayDateKey(),
        latestUsedMs: 0,
        dailyLogs: {},
      };
      batch.set(testerRef, tester);
      batch.update(doc(db(), 'campaigns', campaign.id), {
        testerCount: increment(1),
      });
    } else {
      batch.set(
        testerRef,
        {
          membershipStatus: 'ACTIVE',
          consentAcceptedAt: now,
          lastSeenAt: now,
        },
        {merge: true},
      );
    }

    batch.set(doc(db(), 'users', profile.uid, 'memberships', campaign.id), {
      campaignId: campaign.id,
      membershipStatus: 'ACTIVE',
      joinedAt: now,
    });

    await batch.commit();
    return campaign;
  },

  async leaveCampaign(campaignId: string, uid: string): Promise<void> {
    const now = Date.now();
    const batch = writeBatch(db());
    batch.set(
      doc(db(), 'campaigns', campaignId, 'testers', uid),
      {
        membershipStatus: 'LEFT',
        lastSeenAt: now,
        latestState: 'IDLE',
      },
      {merge: true},
    );
    batch.delete(doc(db(), 'users', uid, 'memberships', campaignId));
    await batch.commit();
  },

  async syncTesterDailyProgress(
    campaignId: string,
    uid: string,
    snapshot: RuleStatusSnapshot,
  ): Promise<void> {
    if (!campaignId || !uid) return;
    const testerRef = doc(db(), 'campaigns', campaignId, 'testers', uid);
    const snap = await getDoc(testerRef);
    if (!docExists(snap)) return;

    const current = snap.data() as CampaignTester;
    const updatedLogs = {
      ...(current.dailyLogs ?? {}),
      [snapshot.dateKey]: {
        state: snapshot.state,
        usedMs: snapshot.usedMs,
        targetMs: snapshot.targetMs,
        skipUsedToday: snapshot.skipUsedToday,
        urgentPauseUsedToday: Boolean(snapshot.urgentPauseUsedToday),
        urgentPauseReason: snapshot.urgentPauseReason ?? '',
        completedAtMs: snapshot.completedAtMs,
        permissionRevoked: snapshot.permissionRevoked,
      },
    };

    const {currentStreak, totalCompletedDays} = computeStreak(updatedLogs, snapshot.dateKey);

    await setDoc(
      testerRef,
      {
        lastSeenAt: Date.now(),
        targetInstalled: Boolean(snapshot.targetInstalled),
        permissionRevoked: snapshot.permissionRevoked,
        latestState: snapshot.state,
        latestDateKey: snapshot.dateKey,
        latestUsedMs: snapshot.usedMs,
        currentStreak,
        totalCompletedDays,
        dailyLogs: updatedLogs,
      },
      {merge: true},
    );
  },

  async deleteCampaign(campaignId: string): Promise<void> {
    const testersSnap = await getDocs(
      collection(db(), 'campaigns', campaignId, 'testers'),
    );
    const feedbackSnap = await getDocs(
      collection(db(), 'campaigns', campaignId, 'feedback'),
    );

    const batch = writeBatch(db());
    testersSnap.docs.forEach(d => batch.delete(d.ref));
    feedbackSnap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();

    await deleteDoc(doc(db(), 'campaigns', campaignId));
  },

  async submitFeedback(
    campaignId: string,
    profile: UserProfile,
    category: 'OK' | 'BUG' | 'IDEA',
    message: string,
  ): Promise<void> {
    const ref = doc(collection(db(), 'campaigns', campaignId, 'feedback'));
    const entry: FeedbackEntry = {
      id: ref.id,
      campaignId,
      uid: profile.uid,
      displayName: profile.displayName,
      dateKey: todayDateKey(),
      category,
      message: message.trim(),
      createdAt: Date.now(),
    };
    await setDoc(ref, entry);
  },

  subscribeOwnedCampaigns(
    ownerUid: string,
    onUpdate: (campaigns: Campaign[]) => void,
  ) {
    const q = query(collection(db(), 'campaigns'), where('ownerUid', '==', ownerUid));
    return onSnapshot(q, snap => {
      const list = snap.docs
        .map(d => d.data() as Campaign)
        .sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(list);
    });
  },

  subscribeJoinedCampaigns(
    uid: string,
    onUpdate: (campaigns: Campaign[]) => void,
  ) {
    const membershipsRef = collection(db(), 'users', uid, 'memberships');
    let campaignUnsubs: Array<() => void> = [];
    const campaignMap: Record<string, Campaign> = {};

    const emitSorted = () => {
      onUpdate(
        Object.values(campaignMap).sort((a, b) => b.createdAt - a.createdAt),
      );
    };

    const unsubMemberships = onSnapshot(membershipsRef, snap => {
      campaignUnsubs.forEach(u => u());
      campaignUnsubs = [];
      Object.keys(campaignMap).forEach(k => delete campaignMap[k]);

      const ids = snap.docs
        .filter(d => d.data()?.membershipStatus !== 'LEFT')
        .map(d => d.id);

      if (ids.length === 0) {
        onUpdate([]);
        return;
      }

      campaignUnsubs = ids.map(id =>
        onSnapshot(doc(db(), 'campaigns', id), cSnap => {
          if (docExists(cSnap)) {
            campaignMap[id] = cSnap.data() as Campaign;
          } else {
            delete campaignMap[id];
          }
          emitSorted();
        }),
      );
    });

    return () => {
      campaignUnsubs.forEach(u => u());
      unsubMemberships();
    };
  },

  subscribeCampaignTesters(
    campaignId: string,
    onUpdate: (testers: CampaignTester[]) => void,
  ) {
    const testersRef = collection(db(), 'campaigns', campaignId, 'testers');
    return onSnapshot(testersRef, snap => {
      const list = snap.docs
        .map(d => d.data() as CampaignTester)
        .sort((a, b) => {
          if (a.membershipStatus !== b.membershipStatus) {
            return a.membershipStatus === 'ACTIVE' ? -1 : 1;
          }
          return b.lastSeenAt - a.lastSeenAt;
        });
      onUpdate(list);
    });
  },

  subscribeCampaignFeedback(
    campaignId: string,
    onUpdate: (feedback: FeedbackEntry[]) => void,
  ) {
    const q = query(
      collection(db(), 'campaigns', campaignId, 'feedback'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    return onSnapshot(q, snap => {
      onUpdate(snap.docs.map(d => d.data() as FeedbackEntry));
    });
  },
};

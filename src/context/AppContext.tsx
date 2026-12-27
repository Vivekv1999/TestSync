import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccountType,
  Campaign,
  CampaignTester,
  PermissionStatuses,
  RuleStatusSnapshot,
  UserProfile,
} from '../types/models';
import {FirebaseService, CreateCampaignInput} from '../services/firebase';
import {TestSyncNative} from '../native/TestSyncNative';
import {todayDateKey} from '../utils/format';

const ACTIVE_CAMPAIGN_KEY = '@testsync_active_campaign_id';
const USER_ROLE_KEY = '@testsync_user_role';
const ACCOUNT_TYPE_KEY = '@testsync_account_type';
const DEV_ALERT_KEY = '@testsync_dev_alert_settings';

export interface DevAlertSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

export type UserRole = AccountType;

interface AppContextValue {
  authLoading: boolean;
  user: UserProfile | null;
  role: UserRole | null;
  canSwitchToDeveloper: boolean;
  selectInitialRole: (role: UserRole) => Promise<void>;
  setRole: (role: UserRole | null) => Promise<void>;
  ownedCampaigns: Campaign[];
  joinedCampaigns: Campaign[];
  activeCampaign: Campaign | null;
  isTargetInstalled: boolean;
  ruleStatus: RuleStatusSnapshot;
  ruleStatusesByCampaign: Record<string, RuleStatusSnapshot>;
  permissions: PermissionStatuses;
  allCorePermissionsGranted: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName: string,
    accountType: AccountType,
  ) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshPermissions: () => Promise<PermissionStatuses>;
  refreshRuleStatus: () => Promise<void>;
  refreshTargetInstalled: () => Promise<boolean>;
  selectActiveCampaign: (campaign: Campaign | null) => Promise<void>;
  createCampaign: (input: Omit<CreateCampaignInput, 'ownerUid' | 'ownerName'>) => Promise<Campaign>;
  joinCampaign: (inviteCode: string) => Promise<Campaign>;
  leaveCampaign: (campaignId: string) => Promise<void>;
  triggerSkipOnce: () => Promise<boolean>;
  triggerUrgentPause: (reason: string) => Promise<boolean>;
  triggerRuleNow: () => Promise<void>;
  openTargetApp: (campaign: Campaign) => Promise<void>;
  submitFeedback: (
    campaignId: string,
    category: 'OK' | 'BUG' | 'IDEA',
    message: string,
  ) => Promise<void>;
  devAlertSettings: DevAlertSettings;
  saveDevAlertSettings: (
    enabled: boolean,
    hour: number,
    minute: number,
  ) => Promise<void>;
  testDevAlertNow: () => Promise<void>;
}

const emptyPermissions: PermissionStatuses = {
  usageAccess: false,
  overlay: false,
  batteryExempt: false,
  notifications: false,
  phoneState: false,
  exactAlarms: true,
};

const emptySnapshot: RuleStatusSnapshot = {
  dateKey: new Date().toISOString().slice(0, 10),
  state: 'IDLE',
  skipUsedToday: false,
  snoozeUntilMs: 0,
  usedMs: 0,
  targetMs: 120_000,
  triggeredAtMs: 0,
  completedAtMs: 0,
  permissionRevoked: false,
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [role, setRoleState] = useState<UserRole | null>(null);
  const [accountType, setAccountType] = useState<UserRole | null>(null);
  const [ownedCampaigns, setOwnedCampaigns] = useState<Campaign[]>([]);
  const [joinedCampaigns, setJoinedCampaigns] = useState<Campaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [isTargetInstalled, setIsTargetInstalled] = useState(false);
  const [ruleStatusesByCampaign, setRuleStatusesByCampaign] = useState<
    Record<string, RuleStatusSnapshot>
  >({});
  const [permissions, setPermissions] = useState<PermissionStatuses>(emptyPermissions);
  const [devAlertSettings, setDevAlertSettings] = useState<DevAlertSettings>({
    enabled: false,
    hour: 21,
    minute: 0,
  });

  const lastSyncedRef = useRef<Record<string, string>>({});

  const activeCampaign =
    joinedCampaigns.find(c => c.id === activeCampaignId) ??
    joinedCampaigns[0] ??
    null;

  const ruleStatus =
    (activeCampaign && ruleStatusesByCampaign[activeCampaign.id]) || emptySnapshot;

  const allCorePermissionsGranted =
    permissions.usageAccess && permissions.overlay;

  const autoRequestedPermsRef = useRef(false);
  useEffect(() => {
    if (!user || autoRequestedPermsRef.current) return;
    autoRequestedPermsRef.current = true;
    (async () => {
      await TestSyncNative.requestRuntimeNotificationPermission().catch(() => {});
      await TestSyncNative.requestPhoneStatePermission().catch(() => {});
      const status = await TestSyncNative.getPermissionStatuses().catch(() => null);
      if (status) setPermissions(status);
    })();
  }, [user]);

  // Restore saved active campaign ID and role
  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_CAMPAIGN_KEY).then(id => {
      if (id) setActiveCampaignId(id);
    });
    AsyncStorage.getItem(USER_ROLE_KEY).then(savedRole => {
      if (savedRole === 'tester' || savedRole === 'developer') {
        setRoleState(savedRole);
      }
    });
    AsyncStorage.getItem(ACCOUNT_TYPE_KEY).then(savedType => {
      if (savedType === 'tester' || savedType === 'developer') {
        setAccountType(savedType);
      }
    });
    AsyncStorage.getItem(DEV_ALERT_KEY).then(raw => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as DevAlertSettings;
        const next: DevAlertSettings = {
          enabled: Boolean(parsed.enabled),
          hour: Math.max(0, Math.min(23, Number(parsed.hour) || 21)),
          minute: Math.max(0, Math.min(59, Number(parsed.minute) || 0)),
        };
        setDevAlertSettings(next);
        TestSyncNative.configureDeveloperAlert(
          next.enabled,
          next.hour,
          next.minute,
        ).catch(() => {});
      } catch {
        // Ignore malformed saved settings
      }
    });
  }, []);

  const setRole = useCallback(async (nextRole: UserRole | null) => {
    setRoleState(nextRole);
    if (nextRole) {
      await AsyncStorage.setItem(USER_ROLE_KEY, nextRole);
    } else {
      await AsyncStorage.removeItem(USER_ROLE_KEY);
    }
  }, []);

  const selectInitialRole = useCallback(
    async (chosen: UserRole) => {
      setAccountType(chosen);
      await AsyncStorage.setItem(ACCOUNT_TYPE_KEY, chosen);
      if (user) {
        await FirebaseService.updateAccountType(user.uid, chosen).catch(() => {});
        setUser(prev => (prev ? {...prev, accountType: chosen} : prev));
      }
      await setRole(chosen);
    },
    [setRole, user],
  );

  const canSwitchToDeveloper =
    accountType === 'developer' ||
    user?.accountType === 'developer' ||
    ownedCampaigns.length > 0;

  // Auth listener (also loads Firestore user profile & accountType)
  useEffect(() => {
    const unsub = FirebaseService.onAuthStateChanged(async fbUser => {
      if (fbUser) {
        const baseUser: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || (fbUser.email?.split('@')[0] ?? 'User'),
          createdAt: Date.now(),
        };
        setUser(baseUser);
        const fsProfile = await FirebaseService.getUserProfile(fbUser.uid).catch(() => null);
        if (fsProfile) {
          setUser(fsProfile);
          if (fsProfile.accountType === 'tester' || fsProfile.accountType === 'developer') {
            setAccountType(fsProfile.accountType);
            await AsyncStorage.setItem(ACCOUNT_TYPE_KEY, fsProfile.accountType);
            setRoleState(prev => prev ?? fsProfile.accountType!);
            await AsyncStorage.setItem(USER_ROLE_KEY, fsProfile.accountType);
          }
        }
      } else {
        setUser(null);
        setOwnedCampaigns([]);
        setJoinedCampaigns([]);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Subscribe to owned & joined campaigns
  useEffect(() => {
    if (!user) return;
    const unsubOwned = FirebaseService.subscribeOwnedCampaigns(user.uid, setOwnedCampaigns);
    const unsubJoined = FirebaseService.subscribeJoinedCampaigns(user.uid, setJoinedCampaigns);
    return () => {
      unsubOwned();
      unsubJoined();
    };
  }, [user]);

  const refreshPermissions = useCallback(async (): Promise<PermissionStatuses> => {
    const statuses = await TestSyncNative.getPermissionStatuses();
    setPermissions(statuses);
    return statuses;
  }, []);

  const refreshTargetInstalled = useCallback(async (): Promise<boolean> => {
    if (!activeCampaign?.packageName) {
      setIsTargetInstalled(false);
      return false;
    }
    const installed = await TestSyncNative.isAppInstalled(activeCampaign.packageName);
    setIsTargetInstalled(installed);
    return installed;
  }, [activeCampaign?.packageName]);

  const pushAllSnapshotsToFirestore = useCallback(
    async (snapshots: RuleStatusSnapshot[]) => {
      if (!user || snapshots.length === 0) return;

      const map: Record<string, RuleStatusSnapshot> = {};
      snapshots.forEach(s => {
        if (s.campaignId) map[s.campaignId] = s;
      });
      setRuleStatusesByCampaign(map);

      await Promise.all(
        snapshots.map(async snap => {
          if (!snap.campaignId) return;
          const dedupeKey = `${snap.campaignId}:${snap.dateKey}:${snap.state}:${Math.floor(
            snap.usedMs / 15_000,
          )}:${Boolean(snap.targetInstalled)}:${snap.permissionRevoked}:${
            snap.skipUsedToday
          }:${Boolean(snap.urgentPauseUsedToday)}`;
          if (dedupeKey === lastSyncedRef.current[snap.campaignId]) return;
          lastSyncedRef.current[snap.campaignId] = dedupeKey;
          try {
            await FirebaseService.syncTesterDailyProgress(
              snap.campaignId,
              user.uid,
              snap,
            );
          } catch (e) {
            console.warn('Progress sync failed:', e);
          }
        }),
      );
    },
    [user],
  );

  const refreshRuleStatus = useCallback(async () => {
    const snaps = await TestSyncNative.getAllRuleStatuses();
    await pushAllSnapshotsToFirestore(snaps);
  }, [pushAllSnapshotsToFirestore]);

  // Sync ALL joined campaigns into Kotlin RuleStore whenever joinedCampaigns changes
  useEffect(() => {
    if (!user || joinedCampaigns.length === 0) {
      TestSyncNative.clearRule();
      setRuleStatusesByCampaign({});
      setIsTargetInstalled(false);
      return;
    }

    refreshTargetInstalled();

    const payloads = joinedCampaigns.map(c => ({
      campaignId: c.id,
      appName: c.appName,
      packageName: c.packageName,
      playStoreUrl: c.playStoreUrl,
      dailyMinutes: c.dailyMinutes,
      triggerHour: c.triggerHour,
      triggerMinute: c.triggerMinute,
      triggerOnFirstUnlock: c.triggerOnFirstUnlock,
      snoozeMinutes: c.snoozeMinutes || 5,
      dailyMission: c.dailyMission,
      enabled: true,
      startDate: c.startDate,
      endDate: c.endDate,
    }));

    TestSyncNative.syncRules(payloads).then(snaps => {
      pushAllSnapshotsToFirestore(snaps);
    });
  }, [user, joinedCampaigns, pushAllSnapshotsToFirestore, refreshTargetInstalled]);

  // Listen to native multi-rule state change events
  useEffect(() => {
    const sub = TestSyncNative.subscribeRuleStatesChanged(snaps => {
      pushAllSnapshotsToFirestore(snaps);
    });
    return () => sub?.remove();
  }, [pushAllSnapshotsToFirestore]);

  // Refresh permissions, install status & usage whenever app returns to foreground
  useEffect(() => {
    refreshPermissions();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshPermissions();
        refreshTargetInstalled();
        refreshRuleStatus();
      }
    });
    return () => sub.remove();
  }, [refreshPermissions, refreshTargetInstalled, refreshRuleStatus]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const profile = await FirebaseService.signIn(email, password);
      setUser(profile);
      if (profile.accountType === 'tester' || profile.accountType === 'developer') {
        setAccountType(profile.accountType);
        await AsyncStorage.setItem(ACCOUNT_TYPE_KEY, profile.accountType);
        await setRole(profile.accountType);
      }
    },
    [setRole],
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
      chosenType: AccountType,
    ) => {
      const profile = await FirebaseService.signUp(
        email,
        password,
        displayName,
        chosenType,
      );
      setUser(profile);
      setAccountType(chosenType);
      await AsyncStorage.setItem(ACCOUNT_TYPE_KEY, chosenType);
      await setRole(chosenType);
    },
    [setRole],
  );

  const signOut = useCallback(async () => {
    await TestSyncNative.clearRule();
    setAccountType(null);
    await AsyncStorage.removeItem(ACCOUNT_TYPE_KEY);
    await setRole(null);
    await FirebaseService.signOut();
  }, [setRole]);

  const deleteAccount = useCallback(async () => {
    if (!user) return;
    await TestSyncNative.clearRule();
    await FirebaseService.deleteAccount(user.uid);
    setAccountType(null);
    await AsyncStorage.removeItem(ACCOUNT_TYPE_KEY);
    await setRole(null);
  }, [user, setRole]);

  const selectActiveCampaign = useCallback(async (campaign: Campaign | null) => {
    setActiveCampaignId(campaign ? campaign.id : null);
    if (campaign) {
      await AsyncStorage.setItem(ACTIVE_CAMPAIGN_KEY, campaign.id);
    } else {
      await AsyncStorage.removeItem(ACTIVE_CAMPAIGN_KEY);
    }
  }, []);

  const createCampaign = useCallback(
    async (input: Omit<CreateCampaignInput, 'ownerUid' | 'ownerName'>) => {
      if (!user) throw new Error('You must be signed in.');
      return FirebaseService.createCampaign({
        ...input,
        ownerUid: user.uid,
        ownerName: user.displayName,
      });
    },
    [user],
  );

  const joinCampaign = useCallback(
    async (inviteCode: string) => {
      if (!user) throw new Error('You must be signed in.');
      const campaign = await FirebaseService.joinCampaignByCode(inviteCode, user);
      await selectActiveCampaign(campaign);
      return campaign;
    },
    [user, selectActiveCampaign],
  );

  const leaveCampaign = useCallback(
    async (campaignId: string) => {
      if (!user) return;
      await FirebaseService.leaveCampaign(campaignId, user.uid);
      if (activeCampaign?.id === campaignId) {
        await TestSyncNative.clearRule();
        await selectActiveCampaign(null);
      }
    },
    [user, activeCampaign, selectActiveCampaign],
  );

  const triggerSkipOnce = useCallback(async (): Promise<boolean> => {
    const res = await TestSyncNative.triggerSkipOnce();
    await pushAllSnapshotsToFirestore(res.statuses);
    return res.granted;
  }, [pushAllSnapshotsToFirestore]);

  const triggerUrgentPause = useCallback(
    async (reason: string): Promise<boolean> => {
      const res = await TestSyncNative.triggerUrgentPause(reason);
      await pushAllSnapshotsToFirestore(res.statuses);
      return res.granted;
    },
    [pushAllSnapshotsToFirestore],
  );

  const triggerRuleNow = useCallback(async () => {
    await TestSyncNative.triggerRuleNow();
    await refreshRuleStatus();
  }, [refreshRuleStatus]);

  const openTargetApp = useCallback(async (campaign: Campaign) => {
    await TestSyncNative.launchApp(campaign.packageName, campaign.playStoreUrl);
  }, []);

  const submitFeedback = useCallback(
    async (campaignId: string, category: 'OK' | 'BUG' | 'IDEA', message: string) => {
      if (!user) throw new Error('You must be signed in.');
      await FirebaseService.submitFeedback(campaignId, user, category, message);
    },
    [user],
  );

  // Sync developer end-of-day alert summary whenever running owned campaigns' testers update
  useEffect(() => {
    if (!canSwitchToDeveloper || ownedCampaigns.length === 0) {
      TestSyncNative.updateDeveloperAlertSummary(0, '').catch(() => {});
      return;
    }

    const today = todayDateKey();
    const running = ownedCampaigns.filter(
      c => today >= c.startDate && today <= c.endDate,
    );
    if (running.length === 0) {
      TestSyncNative.updateDeveloperAlertSummary(0, '').catch(() => {});
      return;
    }

    const testersByCampaign: Record<string, CampaignTester[]> = {};
    const updateSummary = () => {
      const currentToday = todayDateKey();
      let totalNotUsed = 0;
      const parts: string[] = [];

      running.forEach(c => {
        const list = testersByCampaign[c.id] ?? [];
        const notUsed = list.filter(t => {
          if (t.membershipStatus !== 'ACTIVE') return false;
          const log = t.dailyLogs?.[currentToday];
          return (log?.usedMs ?? 0) === 0 && log?.state !== 'COMPLETED';
        }).length;
        if (notUsed > 0) {
          totalNotUsed += notUsed;
          parts.push(`${c.appName}: ${notUsed}`);
        }
      });

      let summary = '';
      if (totalNotUsed > 0) {
        if (parts.length === 1 && running.length === 1) {
          const app = running[0].appName;
          const noun = totalNotUsed === 1 ? 'user has' : 'users have';
          summary = `${totalNotUsed} ${noun} not used ${app} today and the day is about to end.`;
        } else {
          const noun = totalNotUsed === 1 ? 'user has' : 'users have';
          summary = `${totalNotUsed} ${noun} not used your apps today (${parts.join(', ')}) before the day ends.`;
        }
      }
      TestSyncNative.updateDeveloperAlertSummary(totalNotUsed, summary).catch(() => {});
    };

    const unsubs = running.map(c =>
      FirebaseService.subscribeCampaignTesters(c.id, list => {
        testersByCampaign[c.id] = list;
        updateSummary();
      }),
    );

    return () => {
      unsubs.forEach(u => u());
    };
  }, [canSwitchToDeveloper, ownedCampaigns]);

  const saveDevAlertSettings = useCallback(
    async (enabled: boolean, hour: number, minute: number) => {
      const next: DevAlertSettings = {
        enabled,
        hour: Math.max(0, Math.min(23, hour)),
        minute: Math.max(0, Math.min(59, minute)),
      };
      setDevAlertSettings(next);
      await AsyncStorage.setItem(DEV_ALERT_KEY, JSON.stringify(next));
      await TestSyncNative.configureDeveloperAlert(
        next.enabled,
        next.hour,
        next.minute,
      );
    },
    [],
  );

  const testDevAlertNow = useCallback(async () => {
    await TestSyncNative.triggerDeveloperAlertTest();
  }, []);

  return (
    <AppContext.Provider
      value={{
        authLoading,
        user,
        role,
        canSwitchToDeveloper,
        selectInitialRole,
        setRole,
        ownedCampaigns,
        joinedCampaigns,
        activeCampaign,
        isTargetInstalled,
        ruleStatus,
        ruleStatusesByCampaign,
        permissions,
        allCorePermissionsGranted,
        signIn,
        signUp,
        signOut,
        deleteAccount,
        refreshPermissions,
        refreshRuleStatus,
        refreshTargetInstalled,
        selectActiveCampaign,
        createCampaign,
        joinCampaign,
        leaveCampaign,
        triggerSkipOnce,
        triggerUrgentPause,
        triggerRuleNow,
        openTargetApp,
        submitFeedback,
        devAlertSettings,
        saveDevAlertSettings,
        testDevAlertNow,
      }}>
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

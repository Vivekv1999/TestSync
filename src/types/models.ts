export type DailyRuleState =
  | 'IDLE'
  | 'PENDING'
  | 'TRIGGERED'
  | 'SNOOZED'
  | 'STRICT_LOCK'
  | 'COMPLETED';

export type MembershipStatus = 'ACTIVE' | 'LEFT';

export type PermissionKey =
  | 'usageAccess'
  | 'overlay'
  | 'batteryExempt'
  | 'notifications'
  | 'phoneState'
  | 'exactAlarms';

export interface PermissionStatuses {
  usageAccess: boolean;
  overlay: boolean;
  batteryExempt: boolean;
  notifications: boolean;
  phoneState: boolean;
  exactAlarms: boolean;
}

export interface RuleStatusSnapshot {
  dateKey: string;
  state: DailyRuleState;
  targetInstalled?: boolean;
  skipUsedToday: boolean;
  urgentPauseUsedToday?: boolean;
  urgentPauseReason?: string;
  snoozeUntilMs: number;
  usedMs: number;
  targetMs: number;
  triggeredAtMs: number;
  completedAtMs: number;
  permissionRevoked: boolean;
  campaignId?: string;
  packageName?: string;
  appName?: string;
  enabled?: boolean;
  snoozeMinutes?: number;
}

export interface ActiveRulePayload {
  campaignId: string;
  appName: string;
  packageName: string;
  playStoreUrl: string;
  dailyMinutes: number;
  triggerHour: number;
  triggerMinute: number;
  triggerOnFirstUnlock: boolean;
  snoozeMinutes: number;
  dailyMission: string;
  enabled: boolean;
  startDate: string; // yyyy-MM-dd
  endDate: string; // yyyy-MM-dd
}

export type AccountType = 'tester' | 'developer';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string;
  accountType?: AccountType;
  fcmToken?: string;
  createdAt: number;
}

export interface Campaign {
  id: string;
  ownerUid: string;
  ownerName: string;
  inviteCode: string;
  appName: string;
  packageName: string;
  playStoreUrl: string;
  dailyMinutes: number;
  durationDays: number;
  triggerHour: number;
  triggerMinute: number;
  triggerOnFirstUnlock: boolean;
  snoozeMinutes: number; // Default 5
  dailyMission: string;
  startDate: string; // yyyy-MM-dd
  endDate: string; // yyyy-MM-dd
  testerCount: number;
  createdAt: number;
}

export interface CampaignTester {
  uid: string;
  displayName: string;
  email: string | null;
  joinedAt: number;
  membershipStatus: MembershipStatus;
  consentAcceptedAt: number;
  targetInstalled?: boolean;
  permissionRevoked: boolean;
  lastSeenAt: number;
  currentStreak: number;
  totalCompletedDays: number;
  latestState: DailyRuleState;
  latestDateKey: string;
  latestUsedMs: number;
  dailyLogs: Record<
    string,
    {
      state: DailyRuleState;
      usedMs: number;
      targetMs: number;
      skipUsedToday: boolean;
      urgentPauseUsedToday?: boolean;
      urgentPauseReason?: string;
      completedAtMs: number;
      permissionRevoked: boolean;
    }
  >;
}

export interface FeedbackEntry {
  id: string;
  campaignId: string;
  uid: string;
  displayName: string;
  dateKey: string;
  category: 'OK' | 'BUG' | 'IDEA';
  message: string;
  createdAt: number;
}

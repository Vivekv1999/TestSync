import {
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  EmitterSubscription,
} from 'react-native';
import {
  ActiveRulePayload,
  PermissionKey,
  PermissionStatuses,
  RuleStatusSnapshot,
} from '../types/models';
import pkg from '../../package.json';

const native = NativeModules.TestSyncNative;
const isAndroidNativeReady = Platform.OS === 'android' && Boolean(native);

const eventEmitter = isAndroidNativeReady ? new NativeEventEmitter(native) : null;

const defaultPermissions: PermissionStatuses = {
  usageAccess: false,
  overlay: false,
  batteryExempt: false,
  notifications: false,
  phoneState: false,
  exactAlarms: true,
};

export const TestSyncNative = {
  isAvailable(): boolean {
    return isAndroidNativeReady;
  },

  async syncRules(rules: ActiveRulePayload[]): Promise<RuleStatusSnapshot[]> {
    if (!isAndroidNativeReady) return [];
    return native.syncRules(rules);
  },

  async clearRule(): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.clearRule();
  },

  async getAllRuleStatuses(): Promise<RuleStatusSnapshot[]> {
    if (!isAndroidNativeReady) return [];
    return native.getAllRuleStatuses();
  },

  async triggerSkipOnce(): Promise<{granted: boolean; statuses: RuleStatusSnapshot[]}> {
    if (!isAndroidNativeReady) {
      return {granted: false, statuses: []};
    }
    return native.triggerSkipOnce();
  },

  async triggerUrgentPause(
    reason: string,
  ): Promise<{granted: boolean; statuses: RuleStatusSnapshot[]}> {
    if (!isAndroidNativeReady) {
      return {granted: false, statuses: []};
    }
    return native.triggerUrgentPause(reason);
  },

  async triggerRuleNow(): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.triggerRuleNow();
  },

  async getTodayUsageMs(packageName: string): Promise<number> {
    if (!isAndroidNativeReady) return 0;
    return native.getTodayUsageMs(packageName);
  },

  async isAppInstalled(packageName: string): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.isAppInstalled(packageName);
  },

  async launchApp(packageName: string, fallbackUrl = ''): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.launchApp(packageName, fallbackUrl);
  },

  async getPermissionStatuses(): Promise<PermissionStatuses> {
    if (!isAndroidNativeReady) return defaultPermissions;
    return native.getPermissionStatuses();
  },

  async openPermissionSettings(key: PermissionKey): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.openPermissionSettings(key);
  },

  async requestRuntimeNotificationPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    if (Platform.Version < 33) return true;
    const res = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return res === PermissionsAndroid.RESULTS.GRANTED;
  },

  async requestPhoneStatePermission(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const res = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      {
        title: 'Allow Phone Call Detection',
        message:
          'Test Sync uses call state only to immediately hide the reminder screen during incoming or active calls. It never reads phone numbers or call logs.',
        buttonPositive: 'Allow',
        buttonNegative: 'Skip',
      },
    );
    return res === PermissionsAndroid.RESULTS.GRANTED;
  },

  subscribeRuleStatesChanged(
    listener: (snapshots: RuleStatusSnapshot[]) => void,
  ): EmitterSubscription | null {
    if (!eventEmitter) return null;
    return eventEmitter.addListener('TestSyncRuleStatesChanged', listener);
  },

  async configureDeveloperAlert(
    enabled: boolean,
    hour: number,
    minute: number,
  ): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.configureDeveloperAlert(enabled, hour, minute);
  },

  async updateDeveloperAlertSummary(
    pendingCount: number,
    summaryText: string,
  ): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.updateDeveloperAlertSummary(pendingCount, summaryText);
  },

  async triggerDeveloperAlertTest(): Promise<boolean> {
    if (!isAndroidNativeReady) return false;
    return native.triggerDeveloperAlertTest();
  },

  async getAppVersion(): Promise<{versionName: string; versionCode: number}> {
    if (!isAndroidNativeReady || typeof native.getAppVersion !== 'function') {
      return {
        versionName: pkg.version || '1.0.0',
        versionCode: pkg.versionCode || 1,
      };
    }
    return native.getAppVersion();
  },

  async copyToClipboard(text: string): Promise<boolean> {
    if (!isAndroidNativeReady || typeof native.copyToClipboard !== 'function') {
      return false;
    }
    return native.copyToClipboard(text);
  },
};

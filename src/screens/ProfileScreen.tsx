import React, {useEffect, useState} from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {colors} from '../theme/colors';
import {formatDuration, formatTimeHM} from '../utils/format';

interface ProfileScreenProps {
  onOpenTester: () => void;
  onOpenDeveloper: () => void;
  onOpenPermissions: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onOpenTester,
  onOpenDeveloper,
  onOpenPermissions,
}) => {
  const {
    user,
    role,
    canSwitchToDeveloper,
    setRole,
    joinedCampaigns,
    ownedCampaigns,
    activeCampaign,
    selectActiveCampaign,
    ruleStatus,
    permissions,
    allCorePermissionsGranted,
    devAlertSettings,
    saveDevAlertSettings,
    testDevAlertNow,
    signOut,
  } = useApp();

  const [alertEnabled, setAlertEnabled] = useState(devAlertSettings.enabled);
  const [alertHour, setAlertHour] = useState(String(devAlertSettings.hour));
  const [alertMinute, setAlertMinute] = useState(
    String(devAlertSettings.minute).padStart(2, '0'),
  );
  const [savingAlert, setSavingAlert] = useState(false);

  useEffect(() => {
    setAlertEnabled(devAlertSettings.enabled);
    setAlertHour(String(devAlertSettings.hour));
    setAlertMinute(String(devAlertSettings.minute).padStart(2, '0'));
  }, [devAlertSettings]);

  const handleSaveDevAlert = async (nextEnabled = alertEnabled) => {
    const h = Math.max(0, Math.min(23, Number(alertHour) || 0));
    const m = Math.max(0, Math.min(59, Number(alertMinute) || 0));
    setSavingAlert(true);
    try {
      await saveDevAlertSettings(nextEnabled, h, m);
      Alert.alert(
        'Saved',
        nextEnabled
          ? `You will get a daily alert at ${formatTimeHM(h, m)} if any active testers have not used your app.`
          : 'End-of-day tester alert turned off.',
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save alert settings.');
    } finally {
      setSavingAlert(false);
    }
  };

  const initials = (user?.displayName || user?.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const accountRoleLabel = canSwitchToDeveloper ? 'Developer' : 'Tester';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* User Identity Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={{flex: 1}}>
          <Text style={styles.name}>{user?.displayName ?? 'User'}</Text>
          <Text style={styles.email}>{user?.email ?? 'No email'}</Text>
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.roleBadge,
                {
                  backgroundColor: canSwitchToDeveloper
                    ? colors.primarySoft
                    : colors.successBg,
                },
              ]}>
              <Text
                style={[
                  styles.roleBadgeText,
                  {color: canSwitchToDeveloper ? colors.primary : colors.success},
                ]}>
                {accountRoleLabel}
              </Text>
            </View>
            {canSwitchToDeveloper && (
              <Text style={styles.modeNote}>
                Active view: {role === 'developer' ? 'Developer' : 'Tester'}
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Role Switcher (Developers only) */}
      {canSwitchToDeveloper && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Switch Workspace</Text>
          <Text style={styles.cardSub}>
            As a developer, you can manage your campaigns and also test apps as a tester.
          </Text>
          <View style={styles.switchRow}>
            <TouchableOpacity
              style={[styles.switchBtn, role === 'developer' && styles.switchBtnActive]}
              onPress={() => {
                setRole('developer');
                onOpenDeveloper();
              }}>
              <Text
                style={[
                  styles.switchBtnText,
                  role === 'developer' && styles.switchBtnTextActive,
                ]}>
                Developer View
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchBtn, role === 'tester' && styles.switchBtnActive]}
              onPress={() => {
                setRole('tester');
                onOpenTester();
              }}>
              <Text
                style={[
                  styles.switchBtnText,
                  role === 'tester' && styles.switchBtnTextActive,
                ]}>
                Tester View
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Apps Tested */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Apps You Are Testing ({joinedCampaigns.length})
        </Text>
        {joinedCampaigns.length === 0 ? (
          <Text style={styles.emptyText}>
            You haven't joined any beta tests yet.
          </Text>
        ) : (
          joinedCampaigns.map(c => {
            const isCurrent = c.id === activeCampaign?.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={styles.listItem}
                onPress={async () => {
                  await selectActiveCampaign(c);
                  setRole('tester');
                  onOpenTester();
                }}>
                <View style={{flex: 1}}>
                  <Text style={styles.itemTitle}>
                    {c.appName} {isCurrent ? '• Active' : ''}
                  </Text>
                  <Text style={styles.itemSub}>{c.packageName}</Text>
                  <Text style={styles.itemMeta}>
                    {c.startDate} → {c.endDate} • {c.dailyMinutes} min/day
                    {isCurrent
                      ? ` • Today ${formatDuration(ruleStatus.usedMs)}`
                      : ''}
                  </Text>
                </View>
                <Text style={styles.openLink}>Open →</Text>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {/* Developer Settings: End-of-Day Tester Alert */}
      {canSwitchToDeveloper && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Developer Alert Settings</Text>
          <Text style={styles.cardSub}>
            Get a notification at your chosen time if active testers still have not used your app before the day ends.
          </Text>

          <View style={styles.alertToggleRow}>
            <Text style={styles.alertToggleLabel}>End-of-day tester alert</Text>
            <Switch
              value={alertEnabled}
              onValueChange={val => {
                setAlertEnabled(val);
                handleSaveDevAlert(val);
              }}
              trackColor={{false: colors.surfaceAlt, true: colors.primary}}
            />
          </View>

          <View style={styles.alertTimeRow}>
            <View style={{flex: 1}}>
              <Text style={styles.alertInputLabel}>Alert Hour (0–23)</Text>
              <TextInput
                style={styles.alertInput}
                value={alertHour}
                onChangeText={setAlertHour}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.alertInputLabel}>Alert Min (0–59)</Text>
              <TextInput
                style={styles.alertInput}
                value={alertMinute}
                onChangeText={setAlertMinute}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
          </View>

          <View style={styles.alertBtnRow}>
            <TouchableOpacity
              style={styles.saveAlertBtn}
              disabled={savingAlert}
              onPress={() => handleSaveDevAlert(alertEnabled)}>
              <Text style={styles.saveAlertBtnText}>
                {savingAlert ? 'Saving...' : 'Save Time'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.testAlertBtn}
              onPress={() => testDevAlertNow().catch(() => {})}>
              <Text style={styles.testAlertBtnText}>Test Notification</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Apps Created (Developers only) */}
      {canSwitchToDeveloper && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Your Developer Campaigns ({ownedCampaigns.length})
          </Text>
          {ownedCampaigns.length === 0 ? (
            <Text style={styles.emptyText}>No campaigns created yet.</Text>
          ) : (
            ownedCampaigns.map(c => (
              <TouchableOpacity
                key={c.id}
                style={styles.listItem}
                onPress={() => {
                  setRole('developer');
                  onOpenDeveloper();
                }}>
                <View style={{flex: 1}}>
                  <Text style={styles.itemTitle}>{c.appName}</Text>
                  <Text style={styles.itemSub}>{c.packageName}</Text>
                  <Text style={styles.itemMeta}>
                    Code: {c.inviteCode} • {c.startDate} → {c.endDate}
                  </Text>
                </View>
                <Text style={styles.openLink}>Manage →</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {/* Device & Permissions Summary */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Device Permissions</Text>
        <View style={styles.permSummaryRow}>
          <Text style={styles.permSummaryText}>
            Core tracking:{' '}
            <Text
              style={{
                fontWeight: '700',
                color: allCorePermissionsGranted ? colors.success : colors.warning,
              }}>
              {allCorePermissionsGranted ? 'Ready' : 'Action needed'}
            </Text>
          </Text>
          <TouchableOpacity onPress={onOpenPermissions}>
            <Text style={styles.openLink}>Manage →</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.permDetails}>
          Usage Access: {permissions.usageAccess ? 'ON' : 'OFF'} • Display Over Other Apps:{' '}
          {permissions.overlay ? 'ON' : 'OFF'}
        </Text>
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 36},
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {color: '#FFFFFF', fontSize: 20, fontWeight: '800'},
  name: {color: colors.text, fontSize: 18, fontWeight: '800'},
  email: {color: colors.textMuted, fontSize: 13, marginTop: 2},
  badgeRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8},
  roleBadge: {paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20},
  roleBadgeText: {fontSize: 11.5, fontWeight: '700'},
  modeNote: {color: colors.textSubtle, fontSize: 11.5},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardTitle: {color: colors.text, fontSize: 15.5, fontWeight: '700', marginBottom: 6},
  cardSub: {color: colors.textMuted, fontSize: 12.5, lineHeight: 18, marginBottom: 12},
  switchRow: {flexDirection: 'row', gap: 8},
  switchBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  switchBtnActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  switchBtnText: {color: colors.textMuted, fontSize: 13, fontWeight: '700'},
  switchBtnTextActive: {color: '#FFFFFF'},
  emptyText: {color: colors.textMuted, fontSize: 13},
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 11,
    marginTop: 10,
    gap: 8,
  },
  itemTitle: {color: colors.text, fontSize: 14, fontWeight: '700'},
  itemSub: {color: colors.textSubtle, fontSize: 12, marginTop: 1},
  itemMeta: {color: colors.textMuted, fontSize: 12, marginTop: 3},
  openLink: {color: colors.primary, fontSize: 13, fontWeight: '700'},
  permSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  permSummaryText: {color: colors.text, fontSize: 13.5},
  permDetails: {color: colors.textSubtle, fontSize: 12, marginTop: 8, lineHeight: 18},
  alertToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  alertToggleLabel: {color: colors.text, fontSize: 13.5, fontWeight: '600'},
  alertTimeRow: {flexDirection: 'row', gap: 10, marginBottom: 12},
  alertInputLabel: {color: colors.textMuted, fontSize: 11.5, fontWeight: '600', marginBottom: 4},
  alertInput: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  alertBtnRow: {flexDirection: 'row', gap: 8},
  saveAlertBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveAlertBtnText: {color: '#FFFFFF', fontSize: 13, fontWeight: '700'},
  testAlertBtn: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  testAlertBtnText: {color: colors.text, fontSize: 13, fontWeight: '700'},
  signOutBtn: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  signOutText: {color: colors.danger, fontSize: 14, fontWeight: '700'},
});

import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {TestSyncNative} from '../native/TestSyncNative';
import {PermissionKey} from '../types/models';
import {colors, shadows} from '../theme/colors';

interface PermItem {
  key: PermissionKey;
  title: string;
  subtitle: string;
  actionLabel: string;
  symbol: string;
}

const ITEMS: PermItem[] = [
  {
    key: 'usageAccess',
    title: 'Usage Access',
    subtitle: 'Counts daily test minutes in joined apps',
    actionLabel: 'Enable Usage Access',
    symbol: '⏱',
  },
  {
    key: 'overlay',
    title: 'Display Over Other Apps',
    subtitle: 'Select Test Sync in the list and turn Allow ON',
    actionLabel: 'Enable Overlay',
    symbol: '◫',
  },
];

export const PermissionsScreen: React.FC = () => {
  const {permissions, refreshPermissions, allCorePermissionsGranted} = useApp();

  const grantedCount = ITEMS.filter(i => permissions[i.key]).length;
  const pct = Math.round((grantedCount / ITEMS.length) * 100);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.heading}>Permissions</Text>
          <Text style={styles.subHeading}>Required for tracking & reminders</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshChip}
          activeOpacity={0.75}
          onPress={refreshPermissions}>
          <Text style={styles.refreshChipText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View
            style={[
              styles.summaryBadge,
              {
                backgroundColor: allCorePermissionsGranted
                  ? colors.successBg
                  : colors.warningBg,
              },
            ]}>
            <Text
              style={[
                styles.summaryBadgeText,
                {
                  color: allCorePermissionsGranted
                    ? colors.success
                    : colors.warning,
                },
              ]}>
              {allCorePermissionsGranted ? '✓' : '!'}
            </Text>
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.summaryTitle}>
              {allCorePermissionsGranted ? 'All Set' : 'Setup Needed'}
            </Text>
            <Text style={styles.summarySub}>
              {grantedCount} of {ITEMS.length} required permissions enabled
            </Text>
          </View>
          <Text
            style={[
              styles.summaryPct,
              {color: allCorePermissionsGranted ? colors.success : colors.warning},
            ]}>
            {pct}%
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${pct}%`,
                backgroundColor: allCorePermissionsGranted
                  ? colors.success
                  : colors.warning,
              },
            ]}
          />
        </View>
      </View>

      {ITEMS.map(item => {
        const granted = permissions[item.key];
        return (
          <View
            key={item.key}
            style={[
              styles.permCard,
              !granted && styles.permCardPending,
            ]}>
            <View style={styles.permTop}>
              <View
                style={[
                  styles.permIconBox,
                  {
                    backgroundColor: granted
                      ? colors.successBg
                      : colors.primarySoft,
                  },
                ]}>
                <Text
                  style={[
                    styles.permIconText,
                    {color: granted ? colors.success : colors.primary},
                  ]}>
                  {granted ? '✓' : item.symbol}
                </Text>
              </View>

              <View style={{flex: 1, marginRight: 8}}>
                <Text style={styles.permTitle}>{item.title}</Text>
                <Text style={styles.permSub}>{item.subtitle}</Text>
              </View>

              <View
                style={[
                  styles.pill,
                  {
                    backgroundColor: granted
                      ? colors.successBg
                      : colors.warningBg,
                  },
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    {color: granted ? colors.success : colors.warning},
                  ]}>
                  {granted ? 'Enabled' : 'Off'}
                </Text>
              </View>
            </View>

            {!granted && (
              <TouchableOpacity
                style={styles.actionBtn}
                activeOpacity={0.85}
                onPress={() => TestSyncNative.openPermissionSettings(item.key)}>
                <Text style={styles.actionBtnText}>{item.actionLabel} →</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 32},
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: {color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3},
  subHeading: {color: colors.textMuted, fontSize: 12.5, marginTop: 1},
  refreshChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    ...shadows.card,
  },
  refreshChipText: {color: colors.primary, fontSize: 12.5, fontWeight: '700'},
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 14,
    ...shadows.card,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  summaryBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBadgeText: {fontSize: 18, fontWeight: '800'},
  summaryTitle: {color: colors.text, fontSize: 16, fontWeight: '800'},
  summarySub: {color: colors.textMuted, fontSize: 12, marginTop: 1},
  summaryPct: {fontSize: 15, fontWeight: '800'},
  progressTrack: {
    height: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {height: '100%', borderRadius: 4},
  permCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  permCardPending: {
    borderColor: '#FDE68A',
  },
  permTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  permIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permIconText: {fontSize: 17, fontWeight: '800'},
  permTitle: {color: colors.text, fontSize: 15, fontWeight: '700'},
  permSub: {color: colors.textMuted, fontSize: 12, marginTop: 2},
  pill: {paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8},
  pillText: {fontSize: 11, fontWeight: '800'},
  actionBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 14,
  },
  actionBtnText: {color: '#FFFFFF', fontSize: 13.5, fontWeight: '700'},
});

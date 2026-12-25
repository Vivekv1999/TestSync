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
import {colors} from '../theme/colors';

interface PermItem {
  key: PermissionKey;
  title: string;
  actionLabel: string;
}

const ITEMS: PermItem[] = [
  {
    key: 'usageAccess',
    title: 'Usage Access',
    actionLabel: 'Open Usage Access',
  },
  {
    key: 'overlay',
    title: 'Display Over Other Apps',
    actionLabel: 'Allow Display Over Other Apps',
  },
];

export const PermissionsScreen: React.FC = () => {
  const {permissions, refreshPermissions, allCorePermissionsGranted} = useApp();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.summaryCard}>
        <Text style={styles.title}>Required Permissions</Text>
        <View
          style={[
            styles.statusRow,
            {
              backgroundColor: allCorePermissionsGranted
                ? colors.successBg
                : colors.warningBg,
            },
          ]}>
          <Text
            style={[
              styles.statusText,
              {color: allCorePermissionsGranted ? colors.success : colors.warning},
            ]}>
            {allCorePermissionsGranted
              ? '✓ Required permissions enabled'
              : 'Enable the 2 required permissions below in Settings'}
          </Text>
        </View>
      </View>

      {ITEMS.map(item => {
        const granted = permissions[item.key];
        return (
          <View key={item.key} style={styles.permCard}>
            <View style={styles.permTop}>
              <View style={{flex: 1, marginRight: 10}}>
                <Text style={styles.permTitle}>{item.title}</Text>
                <Text style={styles.permTag}>Required</Text>
              </View>
              <View
                style={[
                  styles.pill,
                  {backgroundColor: granted ? colors.successBg : colors.surfaceAlt},
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    {color: granted ? colors.success : colors.textSubtle},
                  ]}>
                  {granted ? 'Enabled' : 'Off'}
                </Text>
              </View>
            </View>
            {!granted && (
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => TestSyncNative.openPermissionSettings(item.key)}>
                <Text style={styles.actionBtnText}>{item.actionLabel}</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      <TouchableOpacity style={styles.refreshBtn} onPress={refreshPermissions}>
        <Text style={styles.refreshText}>↻ Refresh Status</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 32},
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  title: {color: colors.text, fontSize: 19, fontWeight: '700'},
  statusRow: {borderRadius: 10, padding: 10, marginTop: 12},
  statusText: {fontSize: 12.5, fontWeight: '600'},
  permCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  permTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  permTitle: {color: colors.text, fontSize: 15, fontWeight: '700'},
  permTag: {color: colors.textSubtle, fontSize: 11.5, marginTop: 2},
  pill: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  pillText: {fontSize: 12, fontWeight: '700'},
  actionBtn: {
    backgroundColor: colors.primarySoft,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  actionBtnText: {color: colors.primary, fontSize: 13, fontWeight: '700'},
  refreshBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  refreshText: {color: colors.textMuted, fontSize: 13.5, fontWeight: '600'},
});

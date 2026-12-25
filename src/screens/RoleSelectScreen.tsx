import React from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useApp} from '../context/AppContext';
import {colors} from '../theme/colors';

export const RoleSelectScreen: React.FC = () => {
  const {user, joinedCampaigns, ownedCampaigns, selectInitialRole, signOut} = useApp();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.greeting}>Hi, {user?.displayName ?? 'there'}</Text>
            <Text style={styles.subGreeting}>Choose how you want to use Test Sync</Text>
          </View>
          <TouchableOpacity onPress={signOut} style={styles.signOutBtn}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.roleCard}
          activeOpacity={0.85}
          onPress={() => selectInitialRole('tester')}>
          <View style={styles.roleHeader}>
            <View style={[styles.iconBox, {backgroundColor: colors.primarySoft}]}>
              <Text style={[styles.iconText, {color: colors.primary}]}>✓</Text>
            </View>
            {joinedCampaigns.length > 0 && (
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>
                  {joinedCampaigns.length} active
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.roleTitle}>I'm a Tester</Text>
          <Text style={styles.roleDesc}>
            Join a 14-day closed test with an invite code, see the exact app you need to
            install, complete your daily check-in, and send bug notes.
          </Text>
          <View style={styles.roleCta}>
            <Text style={styles.roleCtaText}>Continue as Tester →</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.roleCard}
          activeOpacity={0.85}
          onPress={() => selectInitialRole('developer')}>
          <View style={styles.roleHeader}>
            <View style={[styles.iconBox, {backgroundColor: colors.successBg}]}>
              <Text style={[styles.iconText, {color: colors.success}]}>⚡</Text>
            </View>
            {ownedCampaigns.length > 0 && (
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>
                  {ownedCampaigns.length} campaign{ownedCampaigns.length > 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.roleTitle}>I'm a Developer</Text>
          <Text style={styles.roleDesc}>
            Set up your app's 14-day closed test rule, share an invite code with 12+
            testers, monitor daily streaks, and export your Play Console report.
          </Text>
          <View style={styles.roleCta}>
            <Text style={[styles.roleCtaText, {color: colors.success}]}>
              Continue as Developer →
            </Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.footerNote}>
          Developers can also switch to Tester mode anytime.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 20, paddingBottom: 32, flexGrow: 1, justifyContent: 'center'},
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  greeting: {fontSize: 26, fontWeight: '700', color: colors.text, letterSpacing: -0.4},
  subGreeting: {fontSize: 14, color: colors.textMuted, marginTop: 4},
  signOutBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  signOutText: {fontSize: 12, fontWeight: '600', color: colors.textMuted},
  roleCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 2,
  },
  roleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {fontSize: 18, fontWeight: '800'},
  countPill: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  countPillText: {fontSize: 12, fontWeight: '600', color: colors.textMuted},
  roleTitle: {fontSize: 19, fontWeight: '700', color: colors.text, marginBottom: 6},
  roleDesc: {fontSize: 13.5, color: colors.textMuted, lineHeight: 20},
  roleCta: {marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border},
  roleCtaText: {fontSize: 14, fontWeight: '700', color: colors.primary},
  footerNote: {
    fontSize: 12,
    color: colors.textSubtle,
    textAlign: 'center',
    marginTop: 10,
  },
});

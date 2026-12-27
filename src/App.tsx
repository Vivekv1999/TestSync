import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {AppProvider, useApp} from './context/AppContext';
import {DialogProvider} from './components/AppDialog';
import {LaunchIllustration} from './components/LaunchIllustration';
import {AuthScreen} from './screens/AuthScreen';
import {OnboardingScreen} from './screens/OnboardingScreen';
import {TesterScreen} from './screens/TesterScreen';
import {AdminScreen} from './screens/AdminScreen';
import {ActivityFeedScreen} from './screens/ActivityFeedScreen';
import {PermissionsScreen} from './screens/PermissionsScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {colors} from './theme/colors';

const ONBOARDING_KEY = '@testsync_onboarding_done';

type TabKey = 'tester' | 'developer' | 'permissions' | 'profile' | 'activity';

const MainShell: React.FC = () => {
  const {
    authLoading,
    user,
    role,
    canSwitchToDeveloper,
    setRole,
    allCorePermissionsGranted,
  } = useApp();
  const [tab, setTab] = useState<TabKey | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const prevGrantedRef = useRef(allCorePermissionsGranted);

  useEffect(() => {
    if (!user) {
      setTab(null);
    }
  }, [user]);

  const effectiveRole = role ?? (canSwitchToDeveloper ? 'developer' : 'tester');

  useEffect(() => {
    if (!prevGrantedRef.current && allCorePermissionsGranted && user) {
      setTab(canSwitchToDeveloper && effectiveRole === 'developer' ? 'developer' : 'tester');
    }
    prevGrantedRef.current = allCorePermissionsGranted;
  }, [allCorePermissionsGranted, user, effectiveRole, canSwitchToDeveloper]);

  const defaultHomeTab: TabKey = !allCorePermissionsGranted
    ? 'permissions'
    : canSwitchToDeveloper && effectiveRole === 'developer'
    ? 'developer'
    : 'tester';

  const activeTab: TabKey =
    tab === 'profile' || tab === 'permissions' || tab === 'activity'
      ? tab
      : tab ?? defaultHomeTab;

  useEffect(() => {
    if (!user) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const homeTab: TabKey =
        canSwitchToDeveloper && effectiveRole === 'developer' ? 'developer' : 'tester';
      if (
        activeTab === 'profile' ||
        activeTab === 'activity' ||
        activeTab === 'permissions'
      ) {
        setTab(homeTab);
        return true;
      }
      if (canSwitchToDeveloper && effectiveRole === 'developer' && activeTab !== 'developer') {
        setTab('developer');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [user, effectiveRole, activeTab, canSwitchToDeveloper]);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then(val => {
        setShowOnboarding(val !== '1');
        setOnboardingChecked(true);
      })
      .catch(() => {
        setOnboardingChecked(true);
      });
  }, []);

  if (authLoading || !onboardingChecked) {
    return (
      <View style={styles.splash}>
        <StatusBar barStyle="light-content" backgroundColor={colors.primary} />
        <LaunchIllustration dark />
        <Text style={styles.splashTitle}>Test Sync</Text>
        <Text style={styles.splashSub}>1 Dev • 12 Testers • Play Store Ready</Text>
        <ActivityIndicator
          size="small"
          color="rgba(255,255,255,0.85)"
          style={{marginTop: 18}}
        />
      </View>
    );
  }

  if (showOnboarding && !user) {
    return (
      <OnboardingScreen
        onDone={() => {
          AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => {});
          setShowOnboarding(false);
        }}
      />
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const initials = (user.displayName || user.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />

      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>TS</Text>
          </View>
          <View>
            <Text style={styles.brand}>Test Sync</Text>
            <Text style={styles.userText}>
              {user.displayName} • {canSwitchToDeveloper ? 'Developer' : 'Tester'}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {canSwitchToDeveloper && (
            <TouchableOpacity
              style={[
                styles.bellBtn,
                activeTab === 'activity' && styles.bellBtnActive,
              ]}
              activeOpacity={0.75}
              onPress={() =>
                setTab(prev =>
                  prev === 'activity' ? (role === 'developer' ? 'developer' : 'tester') : 'activity',
                )
              }>
              <View style={styles.bellDome} />
              <View style={styles.bellBase} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.avatarBtn,
              activeTab === 'profile' && styles.avatarBtnActive,
            ]}
            activeOpacity={0.8}
            onPress={() =>
              setTab(prev => (prev === 'profile' ? (canSwitchToDeveloper ? role : 'tester') : 'profile'))
            }>
            <Text style={styles.avatarText}>{initials}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {activeTab === 'tester' && <TesterScreen />}
        {activeTab === 'developer' && canSwitchToDeveloper && <AdminScreen />}
        {activeTab === 'activity' && canSwitchToDeveloper && (
          <ActivityFeedScreen onBack={() => setTab('developer')} />
        )}
        {activeTab === 'permissions' && <PermissionsScreen />}
        {activeTab === 'profile' && (
          <ProfileScreen
            onOpenTester={() => setTab('tester')}
            onOpenDeveloper={() => setTab('developer')}
            onOpenPermissions={() => setTab('permissions')}
          />
        )}
      </KeyboardAvoidingView>

      <View style={styles.tabBar}>
        {canSwitchToDeveloper && (
          <TabButton
            icon="developer"
            label="Campaigns"
            active={activeTab === 'developer'}
            onPress={() => {
              setRole('developer');
              setTab('developer');
            }}
          />
        )}
        <TabButton
          icon="tester"
          label="My Test"
          active={activeTab === 'tester'}
          onPress={() => {
            setRole('tester');
            setTab('tester');
          }}
        />
        <TabButton
          icon="permissions"
          label="Permissions"
          active={activeTab === 'permissions'}
          alert={!allCorePermissionsGranted}
          onPress={() => setTab('permissions')}
        />
      </View>
    </SafeAreaView>
  );
};

type TabIconType = 'tester' | 'developer' | 'permissions';

const TabIcon: React.FC<{type: TabIconType; color: string; alert?: boolean}> = ({
  type,
  color,
  alert,
}) => {
  if (type === 'developer') {
    return (
      <View style={styles.iconWrap}>
        <View style={styles.gridRow}>
          <View style={[styles.gridCell, {backgroundColor: color}]} />
          <View style={[styles.gridCell, {backgroundColor: color}]} />
        </View>
        <View style={styles.gridRow}>
          <View style={[styles.gridCell, {backgroundColor: color}]} />
          <View style={[styles.gridCell, {backgroundColor: color, opacity: 0.55}]} />
        </View>
      </View>
    );
  }

  if (type === 'permissions') {
    return (
      <View style={styles.iconWrap}>
        <View style={[styles.lockShackle, {borderColor: color}]} />
        <View style={[styles.lockBody, {backgroundColor: color}]} />
        {alert && <View style={styles.alertDot} />}
      </View>
    );
  }

  return (
    <View style={styles.iconWrap}>
      <View style={[styles.checkCircle, {borderColor: color}]}>
        <View style={[styles.checkMark, {borderColor: color}]} />
      </View>
    </View>
  );
};

const TabButton: React.FC<{
  icon: TabIconType;
  label: string;
  active: boolean;
  alert?: boolean;
  onPress: () => void;
}> = ({icon, label, active, alert, onPress}) => {
  const tint = active
    ? colors.primary
    : alert
    ? colors.warning
    : colors.textMuted;
  return (
    <TouchableOpacity
      style={[styles.tabItem, active && styles.tabItemActive]}
      onPress={onPress}
      activeOpacity={0.75}>
      <TabIcon type={icon} color={tint} alert={alert} />
      <Text
        style={[
          styles.tabLabel,
          {color: tint},
          active && styles.tabLabelActive,
        ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <DialogProvider>
        <AppProvider>
          <MainShell />
        </AppProvider>
      </DialogProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.bg},
  splash: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashBadge: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  splashBadgeText: {color: '#FFFFFF', fontSize: 28, fontWeight: '800'},
  splashTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 10,
  },
  splashSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
  },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBtnActive: {borderColor: colors.primary, backgroundColor: colors.primarySoft},
  bellDome: {
    width: 10,
    height: 10,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    backgroundColor: colors.text,
  },
  bellBase: {
    width: 14,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.text,
    marginTop: 1,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  brandRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.surfaceDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: 0.5},
  brand: {color: colors.text, fontSize: 16.5, fontWeight: '800', letterSpacing: -0.3},
  userText: {color: colors.textMuted, fontSize: 11.5, marginTop: 1},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 8},
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtnActive: {
    borderWidth: 2,
    borderColor: colors.text,
  },
  avatarText: {color: '#FFFFFF', fontSize: 13, fontWeight: '800'},
  body: {flex: 1},
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabItemActive: {backgroundColor: colors.primarySoft},
  tabLabel: {color: colors.textMuted, fontSize: 11, fontWeight: '600'},
  tabLabelActive: {color: colors.primary, fontWeight: '700'},
  iconWrap: {
    width: 22,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridRow: {flexDirection: 'row', gap: 2.5, marginVertical: 1},
  gridCell: {width: 7, height: 7, borderRadius: 2},
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    width: 8,
    height: 4.5,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{rotate: '-45deg'}, {translateY: -1}],
  },
  lockShackle: {
    width: 10,
    height: 7,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderWidth: 2,
    borderBottomWidth: 0,
    marginBottom: -1,
  },
  lockBody: {
    width: 15,
    height: 10,
    borderRadius: 3,
  },
  alertDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.warning,
    borderWidth: 1,
    borderColor: colors.surface,
  },
});

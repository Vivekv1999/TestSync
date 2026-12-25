import React, {useState} from 'react';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {AppProvider, useApp} from './context/AppContext';
import {DialogProvider} from './components/AppDialog';
import {AuthScreen} from './screens/AuthScreen';
import {RoleSelectScreen} from './screens/RoleSelectScreen';
import {TesterScreen} from './screens/TesterScreen';
import {AdminScreen} from './screens/AdminScreen';
import {PermissionsScreen} from './screens/PermissionsScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {colors} from './theme/colors';

type TabKey = 'tester' | 'developer' | 'permissions' | 'profile';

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

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!role) {
    return <RoleSelectScreen />;
  }

  const activeTab: TabKey =
    tab === 'profile' || tab === 'permissions'
      ? tab
      : canSwitchToDeveloper
      ? tab ?? (role === 'developer' ? 'developer' : 'tester')
      : 'tester';

  const initials = (user.displayName || user.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />

      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Test Sync</Text>
          <Text style={styles.userText}>
            {user.displayName} • {canSwitchToDeveloper ? 'Developer' : 'Tester'}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {canSwitchToDeveloper && (
            <TouchableOpacity
              style={styles.rolePill}
              onPress={() => {
                const next = activeTab === 'developer' ? 'tester' : 'developer';
                setRole(next);
                setTab(next);
              }}>
              <Text style={styles.rolePillText}>
                {activeTab === 'developer' ? 'Dev ⇄ Test' : 'Test ⇄ Dev'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.avatarBtn,
              activeTab === 'profile' && styles.avatarBtnActive,
            ]}
            onPress={() =>
              setTab(prev => (prev === 'profile' ? (canSwitchToDeveloper ? role : 'tester') : 'profile'))
            }>
            <Text style={styles.avatarText}>{initials}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.body}>
        {activeTab === 'tester' && <TesterScreen />}
        {activeTab === 'developer' && canSwitchToDeveloper && <AdminScreen />}
        {activeTab === 'permissions' && <PermissionsScreen />}
        {activeTab === 'profile' && (
          <ProfileScreen
            onOpenTester={() => setTab('tester')}
            onOpenDeveloper={() => setTab('developer')}
            onOpenPermissions={() => setTab('permissions')}
          />
        )}
      </View>

      <View style={styles.tabBar}>
        <TabButton
          icon="tester"
          label="My Test"
          active={activeTab === 'tester'}
          onPress={() => {
            setRole('tester');
            setTab('tester');
          }}
        />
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
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brand: {color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3},
  userText: {color: colors.textSubtle, fontSize: 12},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 10},
  rolePill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  rolePillText: {color: colors.primary, fontSize: 12, fontWeight: '700'},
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

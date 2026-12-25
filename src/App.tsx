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
          label="My Test"
          active={activeTab === 'tester'}
          onPress={() => {
            setRole('tester');
            setTab('tester');
          }}
        />
        {canSwitchToDeveloper && (
          <TabButton
            label="Campaigns"
            active={activeTab === 'developer'}
            onPress={() => {
              setRole('developer');
              setTab('developer');
            }}
          />
        )}
        <TabButton
          label={allCorePermissionsGranted ? 'Permissions' : 'Permissions •'}
          active={activeTab === 'permissions'}
          alert={!allCorePermissionsGranted}
          onPress={() => setTab('permissions')}
        />
      </View>
    </SafeAreaView>
  );
};

const TabButton: React.FC<{
  label: string;
  active: boolean;
  alert?: boolean;
  onPress: () => void;
}> = ({label, active, alert, onPress}) => (
  <TouchableOpacity
    style={[styles.tabItem, active && styles.tabItemActive]}
    onPress={onPress}>
    <Text
      style={[
        styles.tabLabel,
        active && styles.tabLabelActive,
        alert && !active && {color: colors.warning},
      ]}>
      {label}
    </Text>
  </TouchableOpacity>
);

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
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabItemActive: {backgroundColor: colors.primarySoft},
  tabLabel: {color: colors.textMuted, fontSize: 13.5, fontWeight: '700'},
  tabLabelActive: {color: colors.primary},
});

import React, {useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useApp} from '../context/AppContext';
import {AccountType} from '../types/models';
import {colors} from '../theme/colors';

export const AuthScreen: React.FC = () => {
  const {signIn, signUp} = useApp();
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('tester');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Check your details', 'Enter a valid email and a password with 6+ characters.');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) {
        await signUp(email, password, displayName, accountType);
      } else {
        await signIn(email, password);
      }
    } catch (e: any) {
      Alert.alert('Authentication failed', e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brandBox}>
          <Text style={styles.title}>Test Sync</Text>
          <Text style={styles.subtitle}>
            14-day closed beta tracker for Android teams and testers.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {isRegister ? 'Create account' : 'Sign in'}
          </Text>

          {isRegister && (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Your name"
                  placeholderTextColor={colors.textSubtle}
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>I am registering as</Text>
                <View style={styles.roleRow}>
                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      accountType === 'tester' && styles.roleOptionActive,
                    ]}
                    onPress={() => setAccountType('tester')}>
                    <Text
                      style={[
                        styles.roleOptionTitle,
                        accountType === 'tester' && styles.roleOptionTitleActive,
                      ]}>
                      Tester
                    </Text>
                    <Text style={styles.roleOptionSub}>Test apps (14 days)</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      accountType === 'developer' && styles.roleOptionActive,
                    ]}
                    onPress={() => setAccountType('developer')}>
                    <Text
                      style={[
                        styles.roleOptionTitle,
                        accountType === 'developer' && styles.roleOptionTitleActive,
                      ]}>
                      Developer
                    </Text>
                    <Text style={styles.roleOptionSub}>Publish & also test</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSubtle}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Minimum 6 characters"
              placeholderTextColor={colors.textSubtle}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleSubmit}
            disabled={busy}>
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {isRegister ? 'Create Account' : 'Sign In'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => setIsRegister(v => !v)}>
            <Text style={styles.switchText}>
              {isRegister
                ? 'Already have an account? Sign in'
                : "Don't have an account? Sign up"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  scroll: {flexGrow: 1, justifyContent: 'center', padding: 20},
  brandBox: {marginBottom: 20},
  title: {color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5},
  subtitle: {color: colors.textMuted, fontSize: 14, marginTop: 4, lineHeight: 20},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 2,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 16,
  },
  field: {marginBottom: 14},
  label: {color: colors.textMuted, fontSize: 12.5, fontWeight: '600', marginBottom: 6},
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
  switchBtn: {paddingTop: 14, paddingBottom: 4, alignItems: 'center'},
  switchText: {color: colors.primary, fontSize: 13.5, fontWeight: '600'},
  roleRow: {flexDirection: 'row', gap: 10},
  roleOption: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 11,
  },
  roleOptionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  roleOptionTitle: {color: colors.text, fontSize: 14, fontWeight: '700'},
  roleOptionTitleActive: {color: colors.primary},
  roleOptionSub: {color: colors.textSubtle, fontSize: 11.5, marginTop: 2},
});

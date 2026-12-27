import React, {useState} from 'react';
import {
  ActivityIndicator,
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
import {useDialog} from '../components/AppDialog';
import {AccountType} from '../types/models';
import {colors, shadows} from '../theme/colors';

export const AuthScreen: React.FC = () => {
  const {signIn, signUp} = useApp();
  const {showDialog} = useDialog();
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<AccountType | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const nameError =
    submitted && isRegister && !displayName.trim() ? 'Name is required.' : '';
  const roleError =
    submitted && isRegister && !accountType
      ? 'Please select Tester or Developer.'
      : '';
  const emailError =
    submitted && !email.trim() ? 'Email is required.' : '';
  const passwordError =
    submitted && password.length < 6
      ? 'Password must be at least 6 characters.'
      : '';

  const handleSubmit = async () => {
    setSubmitted(true);
    if (
      (isRegister && (!displayName.trim() || !accountType)) ||
      !email.trim() ||
      password.length < 6
    ) {
      return;
    }
    setBusy(true);
    try {
      if (isRegister && accountType) {
        await signUp(email, password, displayName, accountType);
      } else {
        await signIn(email, password);
      }
    } catch (e: any) {
      const code = e?.code || '';
      if (
        !isRegister &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        showDialog({
          title: 'Account Not Found',
          message:
            'No account matched that email/password. If this is your first time, tap "Create Account" below.',
          tone: 'warning',
          buttons: [
            {text: 'Try Again', style: 'cancel'},
            {text: 'Create Account', onPress: () => setIsRegister(true)},
          ],
        });
      } else {
        showDialog({
          title: 'Authentication Failed',
          message: e?.message ?? 'Please try again.',
          tone: 'error',
        });
      }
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
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>TS</Text>
          </View>
          <Text style={styles.title}>Test Sync</Text>
          <Text style={styles.subtitle}>
            Closed beta tracker for Android teams and testers.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.authTabRow}>
            <TouchableOpacity
              style={[styles.authTab, !isRegister && styles.authTabActive]}
              onPress={() => {
                setIsRegister(false);
                setSubmitted(false);
              }}>
              <Text style={[styles.authTabText, !isRegister && styles.authTabTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.authTab, isRegister && styles.authTabActive]}
              onPress={() => {
                setIsRegister(true);
                setSubmitted(false);
              }}>
              <Text style={[styles.authTabText, isRegister && styles.authTabTextActive]}>
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {isRegister && (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>Name *</Text>
                <TextInput
                  style={[styles.input, !!nameError && styles.inputError]}
                  placeholder="Your name"
                  placeholderTextColor={colors.textSubtle}
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoCapitalize="words"
                />
                {!!nameError && <Text style={styles.errorText}>{nameError}</Text>}
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>I am registering as *</Text>
                <View style={styles.roleRow}>
                  <TouchableOpacity
                    style={[
                      styles.roleOption,
                      accountType === 'tester' && styles.roleOptionActive,
                      !!roleError && styles.inputError,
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
                      !!roleError && styles.inputError,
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
                {!!roleError && <Text style={styles.errorText}>{roleError}</Text>}
              </View>
            </>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Email *</Text>
            <TextInput
              style={[styles.input, !!emailError && styles.inputError]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSubtle}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password *</Text>
            <TextInput
              style={[styles.input, !!passwordError && styles.inputError]}
              placeholder="Minimum 6 characters"
              placeholderTextColor={colors.textSubtle}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            {!!passwordError && (
              <Text style={styles.errorText}>{passwordError}</Text>
            )}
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
  brandBox: {marginBottom: 22},
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.surfaceDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...shadows.card,
  },
  brandMarkText: {color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.6},
  title: {color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5},
  subtitle: {color: colors.textMuted, fontSize: 14, marginTop: 4, lineHeight: 20},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    ...shadows.elevated,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 16,
  },
  authTabRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  authTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  authTabActive: {backgroundColor: colors.primary},
  authTabText: {color: colors.textMuted, fontSize: 13.5, fontWeight: '700'},
  authTabTextActive: {color: '#FFFFFF'},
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
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBg,
  },
  errorText: {
    color: colors.danger,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 5,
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

import React, {useRef, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {useDialog} from '../components/AppDialog';
import {Campaign} from '../types/models';
import {colors} from '../theme/colors';
import {formatTimeHM} from '../utils/format';

type Meridiem = 'AM' | 'PM';

function to24Hour(hour12Input: string | number, period: Meridiem): number {
  const h = Math.max(1, Math.min(12, Number(hour12Input) || 12));
  if (period === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

function sanitizeHour12(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (num > 12) return '12';
  return digits;
}

function sanitizeMinute(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (num > 59) return '59';
  return digits;
}

function extractPackageNameFromUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)/);
  if (idMatch?.[1]) return idMatch[1];
  const testingMatch = trimmed.match(
    /\/apps\/testing\/([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)/,
  );
  if (testingMatch?.[1]) return testingMatch[1];
  return null;
}

interface CreateCampaignScreenProps {
  onCancel: () => void;
  onCreated: (campaign: Campaign) => void;
}

export const CreateCampaignScreen: React.FC<CreateCampaignScreenProps> = ({
  onCancel,
  onCreated,
}) => {
  const {createCampaign} = useApp();
  const {showDialog} = useDialog();
  const scrollRef = useRef<ScrollView>(null);

  const [appName, setAppName] = useState('');
  const [playStoreUrl, setPlayStoreUrl] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState('2');
  const [durationDays, setDurationDays] = useState('14');
  const [triggerHour12, setTriggerHour12] = useState('11');
  const [triggerMinute, setTriggerMinute] = useState('00');
  const [triggerPeriod, setTriggerPeriod] = useState<Meridiem>('AM');
  const [triggerOnFirstUnlock, setTriggerOnFirstUnlock] = useState(false);
  const [creating, setCreating] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const hour24 = to24Hour(triggerHour12, triggerPeriod);
  const minNum = Math.max(0, Math.min(59, Number(triggerMinute) || 0));
  const minsPerDay = Math.max(1, Number(dailyMinutes) || 2);
  const daysNum = Math.max(1, Number(durationDays) || 14);
  const extractedPkg = extractPackageNameFromUrl(playStoreUrl);

  const appNameError =
    submitted && !appName.trim() ? 'App name is required.' : '';
  const playStoreError =
    submitted && !playStoreUrl.trim()
      ? 'Play Store link is required.'
      : submitted && !extractedPkg
      ? 'Link must include package ID (e.g. .../testing/com.example.app or ?id=com.example.app).'
      : '';

  const handleCreate = async () => {
    setSubmitted(true);
    if (!appName.trim() || !extractedPkg) {
      scrollRef.current?.scrollTo({y: 0, animated: true});
      return;
    }
    setCreating(true);
    try {
      const c = await createCampaign({
        appName,
        packageName: extractedPkg,
        playStoreUrl,
        dailyMinutes: minsPerDay,
        durationDays: daysNum,
        triggerHour: hour24,
        triggerMinute: minNum,
        triggerOnFirstUnlock,
        snoozeMinutes: 5,
        dailyMission: '',
      });
      showDialog({
        title: 'Campaign Created',
        message: `Share invite code ${c.inviteCode} with your testers.`,
        tone: 'success',
        buttons: [{text: 'Done', onPress: () => onCreated(c)}],
      });
    } catch (e: any) {
      showDialog({
        title: 'Could Not Create',
        message: e?.message ?? 'Could not create campaign.',
        tone: 'error',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onCancel}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>New App Campaign</Text>
        <View style={{width: 60}} />
      </View>

      {/* Section 1: App Details */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>1. App Details</Text>

        <Text style={styles.label}>App Name *</Text>
        <Text style={styles.hint}>
          Display name shown to testers on their dashboard and lock screen.
        </Text>
        <TextInput
          style={[styles.input, appNameError && styles.inputError]}
          placeholder="e.g. BudgetBuddy"
          placeholderTextColor={colors.textSubtle}
          value={appName}
          onChangeText={setAppName}
        />
        {!!appNameError && <Text style={styles.errorText}>{appNameError}</Text>}

        <Text style={styles.label}>Play Store Closed Test Opt-In Link *</Text>
        <Text style={styles.hint}>
          Testers tap this link to opt in and install your app from Google Play.
        </Text>
        <TextInput
          style={[styles.input, playStoreError && styles.inputError]}
          placeholder="https://play.google.com/apps/testing/com.example.app"
          placeholderTextColor={colors.textSubtle}
          value={playStoreUrl}
          onChangeText={setPlayStoreUrl}
          autoCapitalize="none"
        />
        {!!playStoreError && <Text style={styles.errorText}>{playStoreError}</Text>}
      </View>

      {/* Section 2: Daily Goal & Duration */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>2. Testing Goal & Duration</Text>
        <View style={styles.row}>
          <View style={{flex: 1}}>
            <Text style={styles.label}>Daily Usage (Min/day)</Text>
            <Text style={styles.hint}>
              Minimum minutes tester must use your app each day.
            </Text>
            <TextInput
              style={styles.input}
              value={dailyMinutes}
              onChangeText={setDailyMinutes}
              keyboardType="number-pad"
            />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.label}>Campaign Days</Text>
            <Text style={styles.hint}>
              Total days the campaign runs (e.g. 14 days).
            </Text>
            <TextInput
              style={styles.input}
              value={durationDays}
              onChangeText={setDurationDays}
              keyboardType="number-pad"
            />
          </View>
        </View>
      </View>

      {/* Section 3: Daily Lock / Reminder Time */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>3. Daily Block / Reminder Time</Text>
        <Text style={styles.hint}>
          After this time each day, if a tester has not completed their minimum minutes, opening any other app will show the block screen until they test your app.
        </Text>

        <View style={styles.row}>
          <View style={{flex: 1}}>
            <Text style={styles.label}>Hour (1–12)</Text>
            <TextInput
              style={styles.input}
              value={triggerHour12}
              onChangeText={t => setTriggerHour12(sanitizeHour12(t))}
              onBlur={() =>
                setTriggerHour12(v => String(Math.max(1, Math.min(12, Number(v) || 12))))
              }
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.label}>Min (0–59)</Text>
            <TextInput
              style={styles.input}
              value={triggerMinute}
              onChangeText={t => setTriggerMinute(sanitizeMinute(t))}
              onBlur={() =>
                setTriggerMinute(v =>
                  String(Math.max(0, Math.min(59, Number(v) || 0))).padStart(2, '0'),
                )
              }
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.label}>AM / PM</Text>
            <TouchableOpacity
              style={[styles.ampmBtn, styles.ampmBtnActive]}
              onPress={() => setTriggerPeriod(p => (p === 'AM' ? 'PM' : 'AM'))}>
              <Text style={styles.ampmTextActive}>{triggerPeriod} ⇄</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.switchBox}>
          <View style={{flex: 1, marginRight: 10}}>
            <Text style={styles.switchTitle}>Also trigger on first phone unlock</Text>
            <Text style={styles.switchSub}>
              ON: Block/remind as soon as tester unlocks phone each morning.{'\n'}
              OFF: Only block after the deadline time above.
            </Text>
          </View>
          <Switch
            value={triggerOnFirstUnlock}
            onValueChange={setTriggerOnFirstUnlock}
            trackColor={{false: '#CBD5E1', true: '#93C5FD'}}
            thumbColor={triggerOnFirstUnlock ? colors.primary : '#64748B'}
          />
        </View>
      </View>

      {/* Live Rule Preview */}
      <View style={styles.previewBox}>
        <Text style={styles.previewTitle}>Rule Summary</Text>
        <Text style={styles.previewText}>
          For <Text style={styles.previewStrong}>{daysNum} days</Text>, testers must use{' '}
          <Text style={styles.previewStrong}>{appName.trim() || 'your app'}</Text> for{' '}
          <Text style={styles.previewStrong}>{minsPerDay} min/day</Text>.{' '}
          {triggerOnFirstUnlock
            ? `Block screen triggers on first unlock and after ${formatTimeHM(hour24, minNum)}.`
            : `After ${formatTimeHM(hour24, minNum)}, opening any other app shows the block screen until today's test is done.`}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={handleCreate}
        disabled={creating}>
        <Text style={styles.primaryBtnText}>
          {creating ? 'Creating Campaign...' : 'Create Campaign'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 36},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backBtnText: {color: colors.primary, fontSize: 13, fontWeight: '700'},
  heading: {color: colors.text, fontSize: 18, fontWeight: '800'},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  sectionTitle: {color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 4},
  label: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 2,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBg,
  },
  errorText: {
    color: colors.danger,
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 4,
  },
  row: {flexDirection: 'row', gap: 10},
  ampmBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ampmBtnActive: {backgroundColor: colors.primary},
  ampmTextActive: {color: '#FFFFFF', fontSize: 12.5, fontWeight: '700'},
  switchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 11,
    marginTop: 12,
  },
  switchTitle: {color: colors.text, fontSize: 13, fontWeight: '700'},
  switchSub: {color: colors.textMuted, fontSize: 11.5, lineHeight: 16, marginTop: 2},
  previewBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 12,
  },
  previewTitle: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  previewText: {color: colors.text, fontSize: 12.5, lineHeight: 18},
  previewStrong: {color: colors.primary, fontWeight: '700'},
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
});

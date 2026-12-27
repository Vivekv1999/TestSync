import React, {useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {FirebaseService} from '../services/firebase';
import {useDialog} from '../components/AppDialog';
import {Campaign} from '../types/models';
import {colors, shadows} from '../theme/colors';
import {formatTimeHM} from '../utils/format';

type Meridiem = 'AM' | 'PM';

function to12Hour(hour24: number): {hour12: number; period: Meridiem} {
  const h = Math.max(0, Math.min(23, hour24));
  return {
    hour12: h % 12 === 0 ? 12 : h % 12,
    period: h >= 12 ? 'PM' : 'AM',
  };
}

function to24Hour(hour12Input: string | number, period: Meridiem): number {
  const h = Math.max(1, Math.min(12, Number(hour12Input) || 12));
  if (period === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

function sanitizeHour12(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return parseInt(digits, 10) > 12 ? '12' : digits;
}

function sanitizeMinute(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return parseInt(digits, 10) > 59 ? '59' : digits;
}

interface EditCampaignScreenProps {
  campaign: Campaign;
  onBack: () => void;
}

export const EditCampaignScreen: React.FC<EditCampaignScreenProps> = ({
  campaign,
  onBack,
}) => {
  const {showDialog} = useDialog();
  const initial12 = to12Hour(campaign.triggerHour);

  const [hour12, setHour12] = useState(String(initial12.hour12));
  const [minute, setMinute] = useState(
    String(campaign.triggerMinute).padStart(2, '0'),
  );
  const [period, setPeriod] = useState<Meridiem>(initial12.period);
  const [minutesPerDay, setMinutesPerDay] = useState(String(campaign.dailyMinutes));
  const [firstUnlock, setFirstUnlock] = useState(
    Boolean(campaign.triggerOnFirstUnlock),
  );
  const [saving, setSaving] = useState(false);

  const hour24 = to24Hour(hour12, period);
  const minNum = Math.max(0, Math.min(59, Number(minute) || 0));
  const minsVal = Math.max(1, Number(minutesPerDay) || 2);

  const handleSave = async () => {
    setSaving(true);
    try {
      await FirebaseService.updateCampaignSettings(campaign.id, {
        dailyMinutes: minsVal,
        triggerHour: hour24,
        triggerMinute: minNum,
        triggerOnFirstUnlock: firstUnlock,
        dailyMission: campaign.dailyMission || '',
      });
      showDialog({
        title: 'Rules Updated',
        message: 'Changes saved and synced to all active testers.',
        tone: 'success',
        buttons: [{text: 'Done', onPress: onBack}],
      });
    } catch (e: any) {
      showDialog({
        title: 'Update Failed',
        message: e?.message ?? 'Could not update campaign rules.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Edit Rules</Text>
        <View style={{width: 60}} />
      </View>

      <View style={styles.appBanner}>
        <Text style={styles.appBannerName}>{campaign.appName}</Text>
        <Text style={styles.appBannerPkg}>{campaign.packageName}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Daily Block / Reminder Time</Text>
        <Text style={styles.hint}>
          After this time each day, testers who haven't reached their daily minutes will see the block screen on other apps.
        </Text>

        <View style={styles.row}>
          <View style={{flex: 0.9}}>
            <Text style={styles.label}>Hour</Text>
            <TextInput
              style={styles.input}
              value={hour12}
              onChangeText={t => setHour12(sanitizeHour12(t))}
              onBlur={() =>
                setHour12(v => String(Math.max(1, Math.min(12, Number(v) || 12))))
              }
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <View style={{flex: 0.9}}>
            <Text style={styles.label}>Min</Text>
            <TextInput
              style={styles.input}
              value={minute}
              onChangeText={t => setMinute(sanitizeMinute(t))}
              onBlur={() =>
                setMinute(v =>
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
              style={styles.ampmBtn}
              onPress={() => setPeriod(p => (p === 'AM' ? 'PM' : 'AM'))}>
              <Text style={styles.ampmText}>{period} ⇄</Text>
            </TouchableOpacity>
          </View>
          <View style={{flex: 1}}>
            <Text style={styles.label}>Min / day</Text>
            <TextInput
              style={styles.input}
              value={minutesPerDay}
              onChangeText={setMinutesPerDay}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <View style={styles.switchBox}>
          <View style={{flex: 1, marginRight: 10}}>
            <Text style={styles.switchTitle}>Trigger on first phone unlock</Text>
            <Text style={styles.switchSub}>
              ON: Block/remind as soon as tester unlocks phone each day.{'\n'}
              OFF: Only block after the deadline time above.
            </Text>
          </View>
          <Switch
            value={firstUnlock}
            onValueChange={setFirstUnlock}
            trackColor={{false: '#CBD5E1', true: '#93C5FD'}}
            thumbColor={firstUnlock ? colors.primary : '#64748B'}
          />
        </View>
      </View>

      <View style={styles.previewBox}>
        <Text style={styles.previewTitle}>Rule Summary</Text>
        <Text style={styles.previewText}>
          After{' '}
          <Text style={styles.previewStrong}>{formatTimeHM(hour24, minNum)}</Text>, if
          a tester has not used{' '}
          <Text style={styles.previewStrong}>{campaign.appName}</Text> for at least{' '}
          <Text style={styles.previewStrong}>{minsVal} min</Text>, opening any other
          app will show the block screen until they test {campaign.appName}.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        activeOpacity={0.85}
        onPress={handleSave}
        disabled={saving}>
        <Text style={styles.primaryBtnText}>
          {saving ? 'Saving...' : 'Save Rule Changes'}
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
  heading: {color: colors.text, fontSize: 17, fontWeight: '800'},
  appBanner: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  appBannerName: {color: colors.text, fontSize: 17, fontWeight: '800'},
  appBannerPkg: {color: colors.textMuted, fontSize: 12, marginTop: 2},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  sectionTitle: {color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 4},
  hint: {color: colors.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 10},
  row: {flexDirection: 'row', gap: 8},
  label: {color: colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 4},
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  ampmBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ampmText: {color: '#FFFFFF', fontSize: 12.5, fontWeight: '700'},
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
    borderColor: '#C7D2FE',
    marginBottom: 14,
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
    ...shadows.card,
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
});

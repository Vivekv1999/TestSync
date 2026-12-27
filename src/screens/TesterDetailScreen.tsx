import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Campaign, CampaignTester, FeedbackEntry} from '../types/models';
import {colors, shadows} from '../theme/colors';
import {formatDuration, getDateRangeKeys, todayDateKey} from '../utils/format';

interface TesterDetailScreenProps {
  campaign: Campaign;
  tester: CampaignTester;
  feedback: FeedbackEntry[];
  onBack: () => void;
}

export const TesterDetailScreen: React.FC<TesterDetailScreenProps> = ({
  campaign,
  tester,
  feedback,
  onBack,
}) => {
  const today = todayDateKey();
  const dateKeys = getDateRangeKeys(campaign.startDate, campaign.durationDays);
  const testerFeedback = feedback.filter(f => f.uid === tester.uid);
  const isLeft = tester.membershipStatus === 'LEFT';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Tester Details</Text>
        <View style={{width: 60}} />
      </View>

      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={{flex: 1}}>
            <Text style={styles.name}>{tester.displayName}</Text>
            {!!tester.email && <Text style={styles.email}>{tester.email}</Text>}
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isLeft
                  ? colors.dangerBg
                  : tester.permissionRevoked
                  ? colors.warningBg
                  : colors.successBg,
              },
            ]}>
            <Text
              style={[
                styles.badgeText,
                {
                  color: isLeft
                    ? colors.danger
                    : tester.permissionRevoked
                    ? colors.warning
                    : colors.success,
                },
              ]}>
              {isLeft
                ? 'Left'
                : tester.targetInstalled === false
                ? 'Not Installed'
                : tester.permissionRevoked
                ? 'Perms Off'
                : 'Active'}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statVal}>{tester.currentStreak}d</Text>
            <Text style={styles.statLbl}>Streak</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.success}]}>
              {tester.totalCompletedDays}/{campaign.durationDays}
            </Text>
            <Text style={styles.statLbl}>Days Done</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.primary}]}>
              {testerFeedback.length}
            </Text>
            <Text style={styles.statLbl}>Notes</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Daily Log ({campaign.appName})</Text>
        {dateKeys.map((dk, idx) => {
          const log = tester.dailyLogs?.[dk];
          const isFuture = dk > today;
          const used = log?.usedMs ?? 0;
          const target = log?.targetMs || campaign.dailyMinutes * 60 * 1000;
          const state = log?.state ?? (isFuture ? 'UPCOMING' : 'NO_DATA');

          let pillBg = colors.surfaceAlt;
          let pillFg = colors.textMuted;
          if (state === 'COMPLETED') {
            pillBg = colors.successBg;
            pillFg = colors.success;
          } else if (state === 'STRICT_LOCK' || log?.permissionRevoked) {
            pillBg = colors.dangerBg;
            pillFg = colors.danger;
          } else if (state === 'TRIGGERED' || state === 'SNOOZED') {
            pillBg = colors.warningBg;
            pillFg = colors.warning;
          }

          return (
            <View key={dk} style={styles.dayRow}>
              <View>
                <Text style={styles.dayTitle}>
                  Day {idx + 1} {dk === today ? '• Today' : ''}
                </Text>
                <Text style={styles.dayDate}>{dk}</Text>
              </View>
              <View style={styles.dayRight}>
                <Text style={styles.dayTime}>
                  {formatDuration(used)} / {formatDuration(target)}
                </Text>
                <View style={[styles.statePill, {backgroundColor: pillBg}]}>
                  <Text style={[styles.statePillText, {color: pillFg}]}>
                    {log?.permissionRevoked ? 'PERM OFF' : state}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Feedback from {tester.displayName} ({testerFeedback.length})
        </Text>
        {testerFeedback.length === 0 ? (
          <Text style={styles.emptyText}>No feedback submitted by this tester yet.</Text>
        ) : (
          testerFeedback.map(item => (
            <View key={item.id} style={styles.fbItem}>
              <View style={styles.fbTop}>
                <Text style={styles.fbDate}>{item.dateKey}</Text>
                <Text
                  style={[
                    styles.fbCat,
                    {
                      color:
                        item.category === 'BUG'
                          ? colors.danger
                          : item.category === 'IDEA'
                          ? colors.info
                          : colors.success,
                    },
                  ]}>
                  {item.category}
                </Text>
              </View>
              <Text style={styles.fbMsg}>{item.message}</Text>
            </View>
          ))
        )}
      </View>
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  topRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  name: {color: colors.text, fontSize: 19, fontWeight: '800'},
  email: {color: colors.textMuted, fontSize: 12.5, marginTop: 2},
  badge: {paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8},
  badgeText: {fontSize: 11, fontWeight: '700'},
  statsRow: {flexDirection: 'row', gap: 8, marginTop: 14},
  statTile: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: {color: colors.text, fontSize: 17, fontWeight: '800'},
  statLbl: {color: colors.textMuted, fontSize: 11, marginTop: 2, fontWeight: '600'},
  sectionTitle: {color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 8},
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingVertical: 9,
  },
  dayTitle: {color: colors.text, fontSize: 13, fontWeight: '700'},
  dayDate: {color: colors.textSubtle, fontSize: 11, marginTop: 1},
  dayRight: {flexDirection: 'row', alignItems: 'center', gap: 8},
  dayTime: {color: colors.textMuted, fontSize: 12, fontWeight: '600'},
  statePill: {paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6},
  statePillText: {fontSize: 10, fontWeight: '800'},
  emptyText: {color: colors.textMuted, fontSize: 13},
  fbItem: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 9,
    marginTop: 8,
  },
  fbTop: {flexDirection: 'row', justifyContent: 'space-between'},
  fbDate: {color: colors.textSubtle, fontSize: 11.5, fontWeight: '600'},
  fbCat: {fontSize: 11, fontWeight: '800'},
  fbMsg: {color: colors.text, fontSize: 13, marginTop: 3},
});

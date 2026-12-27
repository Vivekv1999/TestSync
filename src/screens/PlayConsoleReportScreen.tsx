import React, {useState} from 'react';
import {
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import {TestSyncNative} from '../native/TestSyncNative';
import {Campaign, CampaignTester, FeedbackEntry} from '../types/models';
import {colors, shadows} from '../theme/colors';
import {buildQuestionnaireReport} from '../utils/format';

interface PlayConsoleReportScreenProps {
  campaign: Campaign;
  testers: CampaignTester[];
  feedback: FeedbackEntry[];
  onBack: () => void;
}

export const PlayConsoleReportScreen: React.FC<PlayConsoleReportScreenProps> = ({
  campaign,
  testers,
  feedback,
  onBack,
}) => {
  const [copied, setCopied] = useState(false);

  const activeTesters = testers.filter(t => t.membershipStatus === 'ACTIVE');
  const totalCheckIns = testers.reduce((sum, t) => sum + t.totalCompletedDays, 0);
  const bugCount = feedback.filter(f => f.category === 'BUG').length;
  const ideaCount = feedback.filter(f => f.category === 'IDEA').length;
  const reportText = buildQuestionnaireReport(campaign, testers, feedback);

  const handleCopy = async () => {
    await TestSyncNative.copyToClipboard(reportText);
    setCopied(true);
    if (Platform.OS === 'android') {
      ToastAndroid.show('Report copied', ToastAndroid.SHORT);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    await Share.share({message: reportText});
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Play Console Report</Text>
        <View style={{width: 60}} />
      </View>

      <View style={styles.card}>
        <Text style={styles.appName}>{campaign.appName}</Text>
        <Text style={styles.windowText}>
          {campaign.startDate} → {campaign.endDate} ({campaign.durationDays} days)
        </Text>

        <View style={styles.statsGrid}>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.primary}]}>
              {activeTesters.length}
            </Text>
            <Text style={styles.statLbl}>Active Testers</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.success}]}>
              {totalCheckIns}
            </Text>
            <Text style={styles.statLbl}>Check-Ins</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.danger}]}>
              {bugCount}
            </Text>
            <Text style={styles.statLbl}>Bugs</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={[styles.statVal, {color: colors.info}]}>
              {ideaCount}
            </Text>
            <Text style={styles.statLbl}>Ideas</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Formatted Summary</Text>
        <Text style={styles.reportBox}>{reportText}</Text>

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleCopy}>
            <Text style={styles.secondaryBtnText}>
              {copied ? '✓ Copied' : 'Copy Report'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleShare}>
            <Text style={styles.primaryBtnText}>Share</Text>
          </TouchableOpacity>
        </View>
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
  appName: {color: colors.text, fontSize: 19, fontWeight: '800'},
  windowText: {color: colors.textMuted, fontSize: 12.5, marginTop: 2},
  statsGrid: {flexDirection: 'row', gap: 8, marginTop: 14},
  statTile: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: {fontSize: 18, fontWeight: '800'},
  statLbl: {color: colors.textMuted, fontSize: 10.5, marginTop: 2, fontWeight: '600'},
  sectionTitle: {color: colors.text, fontSize: 15, fontWeight: '800', marginBottom: 8},
  reportBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 12,
    color: colors.text,
    fontSize: 12.5,
    lineHeight: 19,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnRow: {flexDirection: 'row', gap: 10, marginTop: 14},
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {color: colors.text, fontSize: 14, fontWeight: '700'},
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
});

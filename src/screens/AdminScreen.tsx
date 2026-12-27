import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  LayoutAnimation,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {useDialog} from '../components/AppDialog';
import {FirebaseService} from '../services/firebase';
import {TestSyncNative} from '../native/TestSyncNative';
import {CreateCampaignScreen} from './CreateCampaignScreen';
import {EditCampaignScreen} from './EditCampaignScreen';
import {TesterDetailScreen} from './TesterDetailScreen';
import {PlayConsoleReportScreen} from './PlayConsoleReportScreen';
import {Campaign, CampaignTester, FeedbackEntry} from '../types/models';
import {colors, getAppAccent, shadows} from '../theme/colors';
import {
  buildQuestionnaireReport,
  formatDuration,
  formatTimeHM,
  getDateRangeKeys,
  todayDateKey,
} from '../utils/format';

type TesterFilter =
  | 'ALL'
  | 'DONE'
  | 'PERM_OFF'
  | 'NOT_INSTALLED'
  | 'LEFT';

type AccordionTab = 'overview' | 'testers' | 'feedback';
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

export const AdminScreen: React.FC = () => {
  const {ownedCampaigns} = useApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreateScreen, setShowCreateScreen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [detailTester, setDetailTester] = useState<{
    campaign: Campaign;
    tester: CampaignTester;
    feedback: FeedbackEntry[];
  } | null>(null);
  const [reportData, setReportData] = useState<{
    campaign: Campaign;
    testers: CampaignTester[];
    feedback: FeedbackEntry[];
  } | null>(null);

  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (ownedCampaigns.length > 0) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -7,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [ownedCampaigns.length, floatAnim]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (editingCampaign) {
        setEditingCampaign(null);
        return true;
      }
      if (detailTester) {
        setDetailTester(null);
        return true;
      }
      if (reportData) {
        setReportData(null);
        return true;
      }
      if (showCreateScreen) {
        setShowCreateScreen(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [editingCampaign, detailTester, reportData, showCreateScreen]);

  if (editingCampaign) {
    return (
      <EditCampaignScreen
        campaign={editingCampaign}
        onBack={() => setEditingCampaign(null)}
      />
    );
  }

  if (detailTester) {
    return (
      <TesterDetailScreen
        campaign={detailTester.campaign}
        tester={detailTester.tester}
        feedback={detailTester.feedback}
        onBack={() => setDetailTester(null)}
      />
    );
  }

  if (reportData) {
    return (
      <PlayConsoleReportScreen
        campaign={reportData.campaign}
        testers={reportData.testers}
        feedback={reportData.feedback}
        onBack={() => setReportData(null)}
      />
    );
  }

  if (showCreateScreen) {
    return (
      <CreateCampaignScreen
        onCancel={() => setShowCreateScreen(false)}
        onCreated={c => {
          setShowCreateScreen(false);
          setExpandedId(c.id);
        }}
      />
    );
  }

  if (ownedCampaigns.length === 0) {
    return (
      <View style={styles.emptyScreen}>
        <Animated.View
          style={[
            styles.emptyIllustrationWrap,
            {transform: [{translateY: floatAnim}]},
          ]}>
          <View style={styles.emptyOuterRing}>
            <View style={styles.emptyInnerCircle}>
              <View style={styles.emptyBoxIcon}>
                <View style={styles.emptyBoxBar} />
                <View style={styles.emptyBoxBarShort} />
                <View style={styles.emptyPlusBadge}>
                  <Text style={styles.emptyPlusText}>+</Text>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>

        <Text style={styles.emptyTitle}>Launch Your First Test</Text>
        <Text style={styles.emptyText}>
          Add your app, share a quick invite code, and track every tester's daily progress in real time.
        </Text>

        <View style={styles.emptyStepsRow}>
          <View style={styles.emptyStepPill}>
            <Text style={styles.emptyStepText}>1. Add App</Text>
          </View>
          <Text style={styles.emptyStepArrow}>→</Text>
          <View style={styles.emptyStepPill}>
            <Text style={styles.emptyStepText}>2. Share Code</Text>
          </View>
          <Text style={styles.emptyStepArrow}>→</Text>
          <View style={styles.emptyStepPill}>
            <Text style={styles.emptyStepText}>3. Track Daily</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.emptyCtaBtn}
          activeOpacity={0.85}
          onPress={() => setShowCreateScreen(true)}>
          <Text style={styles.emptyCtaText}>+ Create Campaign</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const today = todayDateKey();
  const runningCount = ownedCampaigns.filter(
    c => today >= c.startDate && today <= c.endDate,
  ).length;
  const totalTesters = ownedCampaigns.reduce(
    (sum, c) => sum + (c.testerCount ?? 0),
    0,
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.topHeaderRow}>
        <View>
          <Text style={styles.heading}>Campaigns</Text>
          <Text style={styles.subHeading}>Manage your app tests</Text>
        </View>
        <TouchableOpacity
          style={styles.newBtn}
          activeOpacity={0.85}
          onPress={() => setShowCreateScreen(true)}>
          <Text style={styles.newBtnText}>+ New App</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.overviewCard}>
        <View style={styles.overviewStat}>
          <Text style={[styles.overviewVal, {color: colors.text}]}>
            {ownedCampaigns.length}
          </Text>
          <Text style={styles.overviewLbl}>Total Apps</Text>
        </View>
        <View style={styles.overviewDivider} />
        <View style={styles.overviewStat}>
          <Text style={[styles.overviewVal, {color: colors.success}]}>
            {runningCount}
          </Text>
          <Text style={styles.overviewLbl}>In Use</Text>
        </View>
        <View style={styles.overviewDivider} />
        <View style={styles.overviewStat}>
          <Text style={[styles.overviewVal, {color: colors.primary}]}>
            {totalTesters}
          </Text>
          <Text style={styles.overviewLbl}>Testers</Text>
        </View>
      </View>

      {ownedCampaigns.map(campaign => (
        <CampaignAccordionItem
          key={campaign.id}
          campaign={campaign}
          expanded={expandedId === campaign.id}
          onToggle={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setExpandedId(prev => (prev === campaign.id ? null : campaign.id));
          }}
          onOpenTester={(tester, fb) =>
            setDetailTester({campaign, tester, feedback: fb})
          }
          onOpenReport={(tList, fb) =>
            setReportData({campaign, testers: tList, feedback: fb})
          }
          onEditRules={() => setEditingCampaign(campaign)}
        />
      ))}
    </ScrollView>
  );
};

const CampaignAccordionItem: React.FC<{
  campaign: Campaign;
  expanded: boolean;
  onToggle: () => void;
  onOpenTester: (tester: CampaignTester, feedback: FeedbackEntry[]) => void;
  onOpenReport: (testers: CampaignTester[], feedback: FeedbackEntry[]) => void;
  onEditRules: () => void;
}> = ({campaign, expanded, onToggle, onOpenTester, onOpenReport, onEditRules}) => {
  const {devAlertSettings} = useApp();
  const {showDialog} = useDialog();
  const [testers, setTesters] = useState<CampaignTester[]>([]);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [innerTab, setInnerTab] = useState<AccordionTab>('overview');
  const [testerFilter, setTesterFilter] = useState<TesterFilter>('ALL');
  const [copiedCode, setCopiedCode] = useState(false);
  const [alertDismissedDate, setAlertDismissedDate] = useState<string | null>(null);
  const rangTodayRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubT = FirebaseService.subscribeCampaignTesters(campaign.id, setTesters);
    return () => unsubT();
  }, [campaign.id]);

  useEffect(() => {
    if (!expanded) return;
    const unsubF = FirebaseService.subscribeCampaignFeedback(campaign.id, setFeedback);
    return () => unsubF();
  }, [campaign.id, expanded]);

  const today = todayDateKey();
  const dateKeys = getDateRangeKeys(campaign.startDate, campaign.durationDays);

  const isRunning = today >= campaign.startDate && today <= campaign.endDate;
  const isEnded = today > campaign.endDate;

  const dayIndex =
    today < campaign.startDate
      ? 0
      : isEnded
      ? campaign.durationDays
      : Math.max(1, dateKeys.indexOf(today) + 1);
  const daysLeft = isEnded
    ? 0
    : today < campaign.startDate
    ? campaign.durationDays
    : Math.max(0, campaign.durationDays - dayIndex);
  const campaignPct = Math.min(
    100,
    Math.round((dayIndex / Math.max(1, campaign.durationDays)) * 100),
  );

  const activeTesters = testers.filter(t => t.membershipStatus === 'ACTIVE');
  const usedTodayCount = activeTesters.filter(t => {
    const log = t.dailyLogs?.[today];
    return (log?.usedMs ?? 0) > 0 || log?.state === 'COMPLETED';
  }).length;
  const completedTodayList = activeTesters.filter(
    t => t.dailyLogs?.[today]?.state === 'COMPLETED',
  );
  const revokedList = activeTesters.filter(t => t.permissionRevoked);
  const notInstalledList = activeTesters.filter(t => t.targetInstalled === false);
  const leftList = testers.filter(t => t.membershipStatus === 'LEFT');

  const completedToday = completedTodayList.length;
  const revokedCount = revokedList.length;
  const notInstalledCount = notInstalledList.length;
  const leftCount = leftList.length;

  const filteredTesters =
    testerFilter === 'DONE'
      ? completedTodayList
      : testerFilter === 'PERM_OFF'
      ? revokedList
      : testerFilter === 'NOT_INSTALLED'
      ? notInstalledList
      : testerFilter === 'LEFT'
      ? leftList
      : testers;

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await FirebaseService.updateCampaignSettings(campaign.id, {
        dailyMinutes: Math.max(1, Number(editMinutesPerDay) || 2),
        triggerHour: to24Hour(editHour12, editPeriod),
        triggerMinute: Math.max(0, Math.min(59, Number(editMinute) || 0)),
        triggerOnFirstUnlock: editFirstUnlock,
        dailyMission: editMission,
      });
      setEditingSettings(false);
      showDialog({
        title: 'Rules Updated',
        message: 'Campaign rules updated for all testers.',
        tone: 'success',
      });
    } catch (e: any) {
      showDialog({
        title: 'Update Failed',
        message: e?.message ?? 'Could not update settings.',
        tone: 'error',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyInvite = async () => {
    await TestSyncNative.copyToClipboard(campaign.inviteCode);
    setCopiedCode(true);
    if (Platform.OS === 'android') {
      ToastAndroid.show(`Copied ${campaign.inviteCode}`, ToastAndroid.SHORT);
    }
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const pendingTodayCount = Math.max(0, activeTesters.length - completedToday);
  const nowObj = new Date();
  const nowMins = nowObj.getHours() * 60 + nowObj.getMinutes();
  const alertMins = devAlertSettings.hour * 60 + devAlertSettings.minute;
  const isFireAlertActive =
    devAlertSettings.enabled &&
    isRunning &&
    nowMins >= alertMins &&
    pendingTodayCount > 0 &&
    alertDismissedDate !== today;

  useEffect(() => {
    if (isFireAlertActive && rangTodayRef.current !== today) {
      rangTodayRef.current = today;
      Vibration.vibrate([0, 350, 150, 350]);
    }
  }, [isFireAlertActive, today]);

  const topTesters = [...activeTesters]
    .sort((a, b) => b.totalCompletedDays - a.totalCompletedDays || b.currentStreak - a.currentStreak)
    .slice(0, 3);

  const handleCopyNudge = async () => {
    const msg = `Hey! Quick reminder to open ${campaign.appName} for ${campaign.dailyMinutes} min today in Test Sync so your testing streak stays active.`;
    await TestSyncNative.copyToClipboard(msg);
    if (Platform.OS === 'android') {
      ToastAndroid.show('Reminder message copied!', ToastAndroid.SHORT);
    }
  };

  const handleShareInvite = async () => {
    await Share.share({
      message: `Join ${campaign.appName} beta test (${campaign.durationDays}d):\nPlay Store: ${campaign.playStoreUrl}\nInvite Code: ${campaign.inviteCode}`,
    });
  };

  const handleExportReport = async () => {
    const report = buildQuestionnaireReport(campaign, testers, feedback);
    await Share.share({message: report});
  };

  const handleDeleteCampaign = () => {
    showDialog({
      title: 'Delete Campaign?',
      message: `This will permanently delete "${campaign.appName}" and immediately stop tracking on all testers' phones.`,
      tone: 'warning',
      buttons: [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirebaseService.deleteCampaign(campaign.id);
              showDialog({
                title: 'Deleted',
                message: `"${campaign.appName}" has been deleted.`,
                tone: 'success',
              });
            } catch (e: any) {
              showDialog({
                title: 'Delete Failed',
                message: e?.message ?? 'Could not delete campaign.',
                tone: 'error',
              });
            }
          },
        },
      ],
    });
  };

  const openFilteredTesters = (filter: TesterFilter) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTesterFilter(filter);
    setInnerTab('testers');
  };

  const accent = getAppAccent(campaign.appName);
  const initial = (campaign.appName || 'A').trim().charAt(0).toUpperCase();
  const allDoneToday =
    activeTesters.length > 0 && completedToday === activeTesters.length;
  const isSuccessCard = isEnded;

  return (
    <View
      style={[
        styles.accordionCard,
        isFireAlertActive
          ? styles.accordionCardFire
          : isSuccessCard
          ? styles.accordionCardSuccess
          : revokedCount > 0 && styles.accordionCardWarn,
        expanded && styles.accordionCardOpen,
      ]}>
      <TouchableOpacity
        style={styles.accordionHeader}
        activeOpacity={0.78}
        onPress={onToggle}>
        {/* Full-card day-by-day battery fill */}
        {!isFireAlertActive && (
          <View
            pointerEvents="none"
            style={[
              styles.cardBatteryFill,
              {
                width: `${campaignPct}%`,
                backgroundColor: isEnded
                  ? 'rgba(16, 185, 129, 0.16)'
                  : 'rgba(16, 185, 129, 0.12)',
              },
            ]}
          />
        )}

        <View
          style={[
            styles.appAvatar,
            {
              backgroundColor: isFireAlertActive
                ? '#FFFFFF'
                : isSuccessCard
                ? '#FFFFFF'
                : accent.bg,
            },
          ]}>
          <Text
            style={[
              styles.appAvatarText,
              {
                color: isFireAlertActive
                  ? colors.danger
                  : isSuccessCard
                  ? colors.success
                  : accent.fg,
              },
            ]}>
            {isFireAlertActive ? '🔥' : isSuccessCard ? '✓' : initial}
          </Text>
        </View>

        <View style={{flex: 1, marginRight: 8}}>
          <View style={styles.headerTitleRow}>
            <Text
              style={[
                styles.appName,
                isFireAlertActive && {color: '#7F1D1D'},
                isSuccessCard && !isFireAlertActive && {color: '#064E3B'},
              ]}
              numberOfLines={1}>
              {campaign.appName}
            </Text>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isFireAlertActive
                    ? colors.danger
                    : isEnded
                    ? colors.success
                    : allDoneToday
                    ? colors.success
                    : isRunning
                    ? colors.primarySoft
                    : colors.warningBg,
                },
              ]}>
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color:
                      isFireAlertActive || isEnded || allDoneToday
                        ? '#FFFFFF'
                        : isRunning
                        ? colors.primary
                        : colors.warning,
                  },
                ]}>
                {isFireAlertActive
                  ? '🔥 ALERT'
                  : isEnded
                  ? '✓ Goal Reached'
                  : allDoneToday
                  ? '✓ Done Today'
                  : isRunning
                  ? 'In Use'
                  : 'Soon'}
              </Text>
            </View>
          </View>

          <View style={styles.headerMetaRow}>
            <Text
              style={[
                styles.headerMetaText,
                isFireAlertActive && {color: '#991B1B', fontWeight: '600'},
                isSuccessCard && !isFireAlertActive && {color: '#065F46', fontWeight: '600'},
              ]}>
              Today {usedTodayCount}/{activeTesters.length}
            </Text>
            <Text style={styles.headerDot}>•</Text>
            <Text
              style={[
                styles.headerMetaText,
                isFireAlertActive && {color: '#991B1B', fontWeight: '600'},
                isSuccessCard && !isFireAlertActive && {color: '#065F46', fontWeight: '600'},
              ]}>
              {isEnded
                ? `${campaign.durationDays}d Complete`
                : `Day ${dayIndex}/${campaign.durationDays}`}
            </Text>
            {revokedCount > 0 && (
              <>
                <Text style={styles.headerDot}>•</Text>
                <Text style={[styles.headerMetaText, {color: colors.warning, fontWeight: '700'}]}>
                  ⚠ {revokedCount} Perms Off
                </Text>
              </>
            )}
          </View>
        </View>

        <View
          style={[
            styles.chevronCircle,
            (isSuccessCard || isFireAlertActive) && {backgroundColor: '#FFFFFF'},
            expanded && {backgroundColor: colors.primarySoft},
          ]}>
          <Text
            style={[
              styles.chevron,
              isFireAlertActive && {color: colors.danger},
              isSuccessCard && !isFireAlertActive && {color: colors.success},
              expanded && {color: colors.primary},
            ]}>
            {expanded ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>

      {isFireAlertActive && (
        <View style={styles.fireBar}>
          <Text style={styles.fireBarText}>
            🔥 {pendingTodayCount} tester{pendingTodayCount > 1 ? 's' : ''} did not test today
          </Text>
          <View style={styles.fireBtnRow}>
            <TouchableOpacity
              style={styles.fireCallBtn}
              onPress={() => {
                if (!expanded) onToggle();
                openFilteredTesters('ALL');
              }}>
              <Text style={styles.fireCallBtnText}>Check Testers</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.fireOffBtn}
              onPress={() => setAlertDismissedDate(today)}>
              <Text style={styles.fireOffBtnText}>Turn Off</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {expanded && (
        <View style={styles.accordionBody}>
          {/* Clean Segmented Tabs */}
          <View style={styles.segmentRow}>
            {(
              [
                ['overview', 'Overview'],
                ['testers', `Testers (${testers.length})`],
                ['feedback', `Feedback (${feedback.length})`],
              ] as [AccordionTab, string][]
            ).map(([key, label]) => {
              const active = innerTab === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setInnerTab(key);
                  }}>
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {innerTab === 'overview' && (
            <View>
              <View style={styles.progressWrap}>
                <View style={styles.progressTop}>
                  <Text style={styles.progressTitle}>
                    Day {dayIndex} of {campaign.durationDays}
                  </Text>
                  <Text style={styles.progressSub}>
                    {campaign.dailyMinutes}m/day •{' '}
                    {formatTimeHM(campaign.triggerHour, campaign.triggerMinute)}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {width: `${campaignPct}%`, backgroundColor: colors.primary},
                    ]}
                  />
                </View>
              </View>

              <View style={styles.inviteRow}>
                <TouchableOpacity
                  style={{flex: 1}}
                  activeOpacity={0.7}
                  onPress={handleCopyInvite}>
                  <Text style={styles.inviteLbl}>INVITE CODE • TAP TO COPY</Text>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                    <Text style={styles.inviteCode}>{campaign.inviteCode}</Text>
                    {copiedCode && (
                      <View style={styles.copiedPill}>
                        <Text style={styles.copiedPillText}>✓ Copied</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.shareBtn} onPress={handleShareInvite}>
                  <Text style={styles.shareBtnText}>Share</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.miniStatsRow}>
                <MiniStat
                  label="Joined"
                  value={testers.length}
                  color={colors.text}
                  onPress={() => openFilteredTesters('ALL')}
                />
                <MiniStat
                  label="Done"
                  value={completedToday}
                  color={colors.success}
                  onPress={() => openFilteredTesters('DONE')}
                />
                <MiniStat
                  label="Perms Off"
                  value={revokedCount}
                  color={revokedCount > 0 ? colors.warning : colors.textMuted}
                  onPress={() => openFilteredTesters('PERM_OFF')}
                />
                <MiniStat
                  label="Not Installed"
                  value={notInstalledCount}
                  color={notInstalledCount > 0 ? colors.danger : colors.textMuted}
                  onPress={() => openFilteredTesters('NOT_INSTALLED')}
                />
              </View>

              {(revokedCount > 0 || notInstalledCount > 0) && (
                <TouchableOpacity
                  style={styles.alertStrip}
                  onPress={() =>
                    openFilteredTesters(revokedCount > 0 ? 'PERM_OFF' : 'NOT_INSTALLED')
                  }>
                  <Text style={styles.alertStripText}>
                    ⚠{' '}
                    {revokedCount > 0
                      ? `${revokedCount} tester(s) have permissions off`
                      : `${notInstalledCount} tester(s) haven't installed yet`}{' '}
                    — View →
                  </Text>
                </TouchableOpacity>
              )}

              {pendingTodayCount > 0 && (
                <TouchableOpacity
                  style={styles.nudgeStrip}
                  activeOpacity={0.75}
                  onPress={handleCopyNudge}>
                  <Text style={styles.nudgeStripText}>
                    {pendingTodayCount} active tester(s) pending today • Tap to copy reminder
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={onEditRules}>
                  <Text style={styles.secondaryBtnText}>Edit Rules</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => onOpenReport(testers, feedback)}>
                  <Text style={styles.secondaryBtnText}>Report</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={handleDeleteCampaign}>
                  <Text style={styles.deleteBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {innerTab === 'testers' && (
            <View>
              {topTesters.length > 0 && (
                <View style={styles.leaderBox}>
                  <Text style={styles.leaderTitle}>Top Testers</Text>
                  <View style={styles.leaderRow}>
                    {topTesters.map((t, idx) => (
                      <TouchableOpacity
                        key={t.uid}
                        style={styles.leaderChip}
                        onPress={() => onOpenTester(t, feedback)}>
                        <Text style={styles.leaderRank}>#{idx + 1}</Text>
                        <Text style={styles.leaderName} numberOfLines={1}>
                          {t.displayName}
                        </Text>
                        <Text style={styles.leaderSub}>
                          {t.totalCompletedDays}d • {t.currentStreak}d streak
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filterRow}>
                {(
                  [
                    ['ALL', `All (${testers.length})`],
                    ['DONE', `Done (${completedToday})`],
                    ['PERM_OFF', `Perms Off (${revokedCount})`],
                    ['NOT_INSTALLED', `Not Installed (${notInstalledCount})`],
                    ['LEFT', `Left (${leftCount})`],
                  ] as [TesterFilter, string][]
                ).map(([key, label]) => {
                  const active = testerFilter === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                      onPress={() => setTesterFilter(key)}>
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.legendRow}>
                <LegendDot color={colors.success} label="Done" />
                <LegendDot color={colors.warning} label="Due" />
                <LegendDot color={colors.danger} label="Issue" />
                <LegendDot color={colors.surfaceAlt} label="Empty" />
              </View>

              {filteredTesters.length === 0 ? (
                <Text style={styles.emptyText}>No testers here yet.</Text>
              ) : (
                filteredTesters.map(t => {
                  const todayLog = t.dailyLogs?.[today];
                  const isLeft = t.membershipStatus === 'LEFT';
                  const targetMs =
                    todayLog?.targetMs || campaign.dailyMinutes * 60 * 1000;
                  const usedMs = todayLog?.usedMs ?? 0;
                  const pct =
                    targetMs > 0 ? Math.min(100, Math.round((usedMs / targetMs) * 100)) : 0;

                  let badgeText = 'OK';
                  let badgeBg = colors.surfaceAlt;
                  let badgeFg = colors.textMuted;

                  if (isLeft) {
                    badgeText = 'Left';
                    badgeBg = colors.dangerBg;
                    badgeFg = colors.danger;
                  } else if (t.targetInstalled === false) {
                    badgeText = 'Not Installed';
                    badgeBg = colors.dangerBg;
                    badgeFg = colors.danger;
                  } else if (t.permissionRevoked) {
                    badgeText = 'Perms Off';
                    badgeBg = colors.warningBg;
                    badgeFg = colors.warning;
                  } else if (todayLog?.state === 'COMPLETED') {
                    badgeText = 'Done';
                    badgeBg = colors.successBg;
                    badgeFg = colors.success;
                  }

                  return (
                    <TouchableOpacity
                      key={t.uid}
                      activeOpacity={0.75}
                      onPress={() => onOpenTester(t, feedback)}
                      style={[
                        styles.testerCard,
                        !isLeft && t.permissionRevoked && styles.testerCardWarn,
                      ]}>
                      <View style={styles.testerTop}>
                        <Text style={styles.testerName} numberOfLines={1}>
                          {t.displayName}
                        </Text>
                        <View style={[styles.badge, {backgroundColor: badgeBg}]}>
                          <Text style={[styles.badgeText, {color: badgeFg}]}>
                            {badgeText}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.testerProgressRow}>
                        <Text style={styles.testerSub}>
                          {formatDuration(usedMs)} / {formatDuration(targetMs)}
                        </Text>
                        <Text style={styles.testerSub}>
                          {t.currentStreak}d streak • {t.totalCompletedDays}/{campaign.durationDays}d
                        </Text>
                      </View>

                      <View style={[styles.progressTrack, {marginTop: 5}]}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${pct}%`,
                              backgroundColor:
                                todayLog?.state === 'COMPLETED'
                                  ? colors.success
                                  : colors.primary,
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.dayDots}>
                        {dateKeys.map((dk, idx) => {
                          const log = t.dailyLogs?.[dk];
                          let dotBg = colors.surfaceAlt;
                          let dotFg = colors.textMuted;
                          if (log?.state === 'COMPLETED') {
                            dotBg = colors.success;
                            dotFg = '#FFFFFF';
                          } else if (log?.state === 'STRICT_LOCK' || log?.permissionRevoked) {
                            dotBg = colors.danger;
                            dotFg = '#FFFFFF';
                          } else if (log?.state === 'SNOOZED' || log?.state === 'TRIGGERED') {
                            dotBg = colors.warning;
                            dotFg = '#FFFFFF';
                          }
                          return (
                            <View
                              key={dk}
                              style={[
                                styles.dot,
                                {backgroundColor: dotBg},
                                dk === today && styles.dotToday,
                              ]}>
                              <Text style={[styles.dotNum, {color: dotFg}]}>{idx + 1}</Text>
                            </View>
                          );
                        })}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          )}

          {innerTab === 'feedback' && (
            <View>
              {feedback.length === 0 ? (
                <Text style={styles.emptyText}>No feedback yet.</Text>
              ) : (
                feedback.slice(0, 15).map(item => (
                  <View key={item.id} style={styles.fbItem}>
                    <View style={styles.fbTop}>
                      <Text style={styles.fbAuthor}>
                        {item.displayName} • {item.dateKey}
                      </Text>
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
          )}
        </View>
      )}
    </View>
  );
};

const MiniStat: React.FC<{
  label: string;
  value: number;
  color: string;
  onPress: () => void;
}> = ({label, value, color, onPress}) => (
  <TouchableOpacity style={styles.miniStat} onPress={onPress} activeOpacity={0.7}>
    <Text style={[styles.miniStatVal, {color}]}>{value}</Text>
    <Text style={styles.miniStatLbl}>{label}</Text>
  </TouchableOpacity>
);

const LegendDot: React.FC<{color: string; label: string}> = ({color, label}) => (
  <View style={styles.legendItem}>
    <View style={[styles.legendSwatch, {backgroundColor: color}]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 36},
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: {color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3},
  subHeading: {color: colors.textMuted, fontSize: 12.5, marginTop: 1},
  newBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newBtnText: {color: '#FFFFFF', fontWeight: '700', fontSize: 13},
  overviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 14,
    ...shadows.card,
  },
  overviewStat: {flex: 1, alignItems: 'center'},
  overviewDivider: {width: 1, height: 28, backgroundColor: colors.border},
  overviewVal: {fontSize: 20, fontWeight: '800'},
  overviewLbl: {color: colors.textMuted, fontSize: 11.5, marginTop: 2, fontWeight: '600'},
  emptyScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  emptyIllustrationWrap: {marginBottom: 22},
  emptyOuterRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInnerCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  emptyBoxIcon: {
    width: 34,
    height: 36,
    borderRadius: 8,
    borderWidth: 2.2,
    borderColor: colors.primary,
    padding: 5,
    justifyContent: 'center',
    gap: 4,
  },
  emptyBoxBar: {
    height: 3,
    width: '100%',
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  emptyBoxBarShort: {
    height: 3,
    width: '65%',
    borderRadius: 2,
    backgroundColor: '#A5B4FC',
  },
  emptyPlusBadge: {
    position: 'absolute',
    right: -7,
    bottom: -7,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  emptyPlusText: {color: '#FFFFFF', fontSize: 12, fontWeight: '800', marginTop: -1},
  emptyTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    marginBottom: 24,
  },
  emptyStepPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  emptyStepText: {color: colors.textMuted, fontSize: 11, fontWeight: '700'},
  emptyStepArrow: {color: colors.textSubtle, fontSize: 12, fontWeight: '700'},
  emptyCtaBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 12,
    ...shadows.card,
  },
  emptyCtaText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardTitle: {color: colors.text, fontSize: 15.5, fontWeight: '700', marginBottom: 10},
  label: {color: colors.textMuted, fontSize: 11, fontWeight: '600', marginBottom: 4, marginTop: 8},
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
  twoCol: {flexDirection: 'row', gap: 8},
  ampmRow: {flexDirection: 'row', gap: 4},
  ampmBtn: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ampmBtnActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  ampmText: {color: colors.textMuted, fontSize: 12, fontWeight: '700'},
  ampmTextActive: {color: '#FFFFFF'},
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  switchLabel: {color: colors.text, fontSize: 13, fontWeight: '600', flex: 1, marginRight: 8},
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
  accordionCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    overflow: 'hidden',
    ...shadows.card,
  },
  accordionCardSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1.5,
  },
  accordionCardFire: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
    borderWidth: 1.5,
  },
  accordionCardWarn: {
    borderColor: '#FCD34D',
  },
  accordionCardOpen: {borderColor: colors.primary},
  accordionHeader: {
    position: 'relative',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    gap: 12,
    overflow: 'hidden',
  },
  cardBatteryFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  fireBar: {
    backgroundColor: '#FEE2E2',
    borderTopWidth: 1,
    borderTopColor: '#FECACA',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  fireBarText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
  },
  fireBtnRow: {flexDirection: 'row', gap: 6},
  fireCallBtn: {
    backgroundColor: colors.danger,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  fireCallBtnText: {color: '#FFFFFF', fontSize: 11.5, fontWeight: '700'},
  fireOffBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  fireOffBtnText: {color: '#991B1B', fontSize: 11.5, fontWeight: '700'},
  appAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appAvatarText: {fontSize: 17, fontWeight: '800'},
  headerTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  appName: {color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1},
  statusPill: {paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6},
  statusPillText: {fontSize: 10.5, fontWeight: '700'},
  headerMetaRow: {flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4},
  headerMetaText: {color: colors.textMuted, fontSize: 12, fontWeight: '500'},
  headerDot: {color: colors.textSubtle, fontSize: 12},
  headerMiniTrack: {
    height: 3.5,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 7,
  },
  headerMiniFill: {height: '100%', borderRadius: 2},
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: {color: colors.textMuted, fontSize: 10, fontWeight: '800'},
  accordionBody: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 14,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: {backgroundColor: colors.surface},
  segmentText: {color: colors.textMuted, fontSize: 12.5, fontWeight: '600'},
  segmentTextActive: {color: colors.primary, fontWeight: '700'},
  progressWrap: {marginBottom: 12},
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressTitle: {color: colors.text, fontSize: 13, fontWeight: '700'},
  progressSub: {color: colors.textMuted, fontSize: 12},
  progressTrack: {
    height: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {height: '100%', borderRadius: 4},
  inviteRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  inviteLbl: {color: colors.primary, fontSize: 10, fontWeight: '700'},
  inviteCode: {color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: 1.5},
  copiedPill: {
    backgroundColor: colors.successBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  copiedPillText: {color: colors.success, fontSize: 11, fontWeight: '700'},
  shareBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  shareBtnText: {color: '#FFFFFF', fontWeight: '700', fontSize: 12.5},
  miniStatsRow: {flexDirection: 'row', gap: 8, marginBottom: 10},
  miniStat: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniStatVal: {fontSize: 17, fontWeight: '800'},
  miniStatLbl: {color: colors.textMuted, fontSize: 10.5, marginTop: 2, fontWeight: '600'},
  alertStrip: {
    backgroundColor: colors.warningBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  alertStripText: {color: '#92400E', fontSize: 12, fontWeight: '700'},
  nudgeStrip: {
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  nudgeStripText: {color: colors.primary, fontSize: 12, fontWeight: '700'},
  leaderBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  leaderTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  leaderRow: {flexDirection: 'row', gap: 8},
  leaderChip: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 9,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  leaderRank: {color: colors.primary, fontSize: 11, fontWeight: '800'},
  leaderName: {color: colors.text, fontSize: 12.5, fontWeight: '700', marginTop: 2},
  leaderSub: {color: colors.textMuted, fontSize: 10.5, marginTop: 2},
  actionRow: {flexDirection: 'row', gap: 8},
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
  },
  secondaryBtnText: {color: colors.text, fontSize: 12.5, fontWeight: '700'},
  deleteBtn: {
    flex: 0.7,
    backgroundColor: colors.dangerBg,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteBtnText: {color: colors.danger, fontSize: 12.5, fontWeight: '700'},
  editBox: {
    marginTop: 10,
    padding: 12,
    backgroundColor: colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ruleHintBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  ruleHintText: {color: colors.text, fontSize: 12, lineHeight: 17},
  ruleHintStrong: {color: colors.primary, fontWeight: '700'},
  filterRow: {marginBottom: 8},
  filterPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  filterPillActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  filterPillText: {color: colors.textMuted, fontSize: 11.5, fontWeight: '600'},
  filterPillTextActive: {color: '#FFFFFF'},
  legendRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 8,
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 5},
  legendSwatch: {width: 8, height: 8, borderRadius: 4},
  legendText: {color: colors.textSubtle, fontSize: 11},
  emptyText: {
    color: colors.textMuted,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  testerCard: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 11,
    marginTop: 8,
  },
  testerCardWarn: {borderColor: '#F59E0B', borderWidth: 1.5},
  testerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  testerName: {color: colors.text, fontSize: 14, fontWeight: '700', flex: 1},
  badge: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6},
  badgeText: {fontSize: 10.5, fontWeight: '700'},
  testerProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  testerSub: {color: colors.textMuted, fontSize: 11.5},
  dayDots: {flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8},
  dot: {
    width: 21,
    height: 21,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotToday: {borderWidth: 1.5, borderColor: colors.text},
  dotNum: {fontSize: 9.5, fontWeight: '700'},
  fbItem: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 9,
    marginTop: 8,
  },
  fbTop: {flexDirection: 'row', justifyContent: 'space-between'},
  fbAuthor: {color: colors.textMuted, fontSize: 11.5, fontWeight: '600'},
  fbCat: {fontSize: 11, fontWeight: '800'},
  fbMsg: {color: colors.text, fontSize: 13, marginTop: 3},
});

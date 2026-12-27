import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { useDialog } from '../components/AppDialog';
import { TestSyncNative } from '../native/TestSyncNative';
import { Campaign, RuleStatusSnapshot } from '../types/models';
import { colors, getAppAccent, shadows } from '../theme/colors';
import {
  formatDuration,
  formatTimeHM,
  getDateRangeKeys,
  todayDateKey,
} from '../utils/format';

const defaultSnapshotForCampaign = (c: Campaign): RuleStatusSnapshot => ({
  dateKey: todayDateKey(),
  state: 'IDLE',
  skipUsedToday: false,
  snoozeUntilMs: 0,
  usedMs: 0,
  targetMs: (c.dailyMinutes || 2) * 60 * 1000,
  triggeredAtMs: 0,
  completedAtMs: 0,
  permissionRevoked: false,
});

export const TesterScreen: React.FC = () => {
  const {
    joinedCampaigns,
    ruleStatusesByCampaign,
    allCorePermissionsGranted,
    selectActiveCampaign,
    joinCampaign,
  } = useApp();
  const { showDialog } = useDialog();

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (joinedCampaigns.length > 0) return;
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
  }, [joinedCampaigns.length, floatAnim]);

  const handleJoin = async () => {
    const code = inviteCode.trim().toUpperCase();
    if (code.length < 4) {
      showDialog({
        title: 'Enter Invite Code',
        message: 'Enter the 6-character invite code shared by the developer.',
        tone: 'warning',
      });
      return;
    }

    showDialog({
      title: 'Join Beta Test',
      message:
        'Test Sync will track your daily minutes on the target app and show a reminder overlay (with a 1-time 5-min skip).\n\nCalls, SMS, emergency dialer, and Settings always stay unlocked. You can leave anytime.',
      tone: 'info',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Agree & Join',
          onPress: async () => {
            setJoining(true);
            try {
              const joined = await joinCampaign(code);
              setInviteCode('');
              setExpandedId(joined.id);
              showDialog({
                title: 'Joined!',
                message: 'Install or open the test app shown on your screen.',
                tone: 'success',
              });
            } catch (e: any) {
              showDialog({
                title: 'Could Not Join',
                message: e?.message ?? 'Check the invite code.',
                tone: 'error',
              });
            } finally {
              setJoining(false);
            }
          },
        },
      ],
    });
  };

  const doneCount = joinedCampaigns.filter(
    c => ruleStatusesByCampaign[c.id]?.state === 'COMPLETED',
  ).length;
  const notDoneCount = Math.max(0, joinedCampaigns.length - doneCount);
  const overallPct =
    joinedCampaigns.length > 0
      ? Math.round((doneCount / joinedCampaigns.length) * 100)
      : 0;
  const totalUsedTodayMs = joinedCampaigns.reduce(
    (sum, c) => sum + (ruleStatusesByCampaign[c.id]?.usedMs ?? 0),
    0,
  );
  const rankBadge =
    doneCount === joinedCampaigns.length && joinedCampaigns.length > 0
      ? 'All Clear Today'
      : doneCount > 0
        ? 'In Progress'
        : 'Ready to Test';

  const allDoneToday =
    joinedCampaigns.length > 0 && doneCount === joinedCampaigns.length;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      {joinedCampaigns.length > 0 && (
        <View
          style={[
            styles.overviewCard,
            allDoneToday && styles.overviewCardSuccess,
          ]}>
          <View style={styles.overviewTop}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <View
                style={[
                  styles.rankPill,
                  allDoneToday && { backgroundColor: colors.success },
                ]}>
                <Text
                  style={[
                    styles.rankPillText,
                    allDoneToday && { color: '#FFFFFF' },
                  ]}>
                  {rankBadge}
                </Text>
              </View>
              <Text
                style={[
                  styles.overviewTitle,
                  allDoneToday && { color: '#064E3B' },
                ]}>
                Today's Testing
              </Text>
              <Text
                style={[
                  styles.overviewSub,
                  allDoneToday && { color: '#065F46', fontWeight: '600' },
                ]}>
                {doneCount} of {joinedCampaigns.length} apps completed •{' '}
                {formatDuration(totalUsedTodayMs)} tested today
              </Text>
            </View>
            <View
              style={[
                styles.overviewPctBadge,
                allDoneToday && { backgroundColor: '#FFFFFF' },
              ]}>
              <Text
                style={[
                  styles.overviewPctText,
                  allDoneToday && { color: colors.success },
                ]}>
                {overallPct}%
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.overviewTrack,
              allDoneToday && { backgroundColor: '#A7F3D0' },
            ]}>
            <View style={[styles.overviewFill, { width: `${overallPct}%` }]} />
          </View>

          <View style={styles.overviewStatsRow}>
            <View
              style={[
                styles.overviewStatTile,
                allDoneToday && { backgroundColor: '#FFFFFF' },
              ]}>
              <Text style={styles.overviewStatVal}>{joinedCampaigns.length}</Text>
              <Text style={styles.overviewStatLbl}>Joined</Text>
            </View>
            <View
              style={[
                styles.overviewStatTile,
                { backgroundColor: allDoneToday ? '#FFFFFF' : colors.successBg },
              ]}>
              <Text style={[styles.overviewStatVal, { color: colors.success }]}>
                {doneCount}
              </Text>
              <Text style={styles.overviewStatLbl}>Done</Text>
            </View>
            <View
              style={[
                styles.overviewStatTile,
                allDoneToday
                  ? { backgroundColor: '#FFFFFF' }
                  : notDoneCount > 0 && { backgroundColor: colors.warningBg },
              ]}>
              <Text
                style={[
                  styles.overviewStatVal,
                  { color: notDoneCount > 0 ? colors.warning : colors.textMuted },
                ]}>
                {notDoneCount}
              </Text>
              <Text style={styles.overviewStatLbl}>Pending</Text>
            </View>
          </View>
        </View>
      )}

      {/* Join by invite code */}
      <View style={styles.joinCard}>
        <Text style={styles.joinTitle}>Join a Closed Test</Text>
        <View style={styles.joinRow}>
          <TextInput
            style={[styles.input, styles.joinInput]}
            placeholder="Invite code (e.g. A7K2M9)"
            placeholderTextColor={colors.textSubtle}
            value={inviteCode}
            onChangeText={t => setInviteCode(t.toUpperCase())}
            autoCapitalize="characters"
            maxLength={8}
          />
          <TouchableOpacity
            style={styles.joinBtn}
            activeOpacity={0.85}
            onPress={handleJoin}
            disabled={joining}>
            <Text style={styles.joinBtnText}>{joining ? '...' : 'Join'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {joinedCampaigns.length > 0 && !allCorePermissionsGranted && (
        <View style={styles.alertBanner}>
          <Text style={styles.alertText}>
            ⚠ Required permissions are OFF. Open the Permissions tab so your daily
            minutes can be counted.
          </Text>
        </View>
      )}

      {joinedCampaigns.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Animated.View
            style={[
              styles.emptyIllustrationWrap,
              { transform: [{ translateY: floatAnim }] },
            ]}>
            <View style={styles.emptyOuterRing}>
              <View style={styles.emptyInnerCircle}>
                <Text style={styles.emptyCheck}>✓</Text>
              </View>
            </View>
          </Animated.View>

          <Text style={styles.emptyTitle}>Ready to Start Testing?</Text>
          <Text style={styles.emptyText}>
            Enter the 6-character invite code from a developer above to join a closed test and track your daily progress.
          </Text>

          <View style={styles.emptyStepsRow}>
            <View style={styles.emptyStepPill}>
              <Text style={styles.emptyStepText}>1. Enter Code</Text>
            </View>
            <Text style={styles.emptyStepArrow}>→</Text>
            <View style={styles.emptyStepPill}>
              <Text style={styles.emptyStepText}>2. Install App</Text>
            </View>
            <Text style={styles.emptyStepArrow}>→</Text>
            <View style={styles.emptyStepPill}>
              <Text style={styles.emptyStepText}>3. Test Daily</Text>
            </View>
          </View>
        </View>
      ) : (
        joinedCampaigns.map(campaign => {
          const status =
            ruleStatusesByCampaign[campaign.id] ?? defaultSnapshotForCampaign(campaign);
          const isOpen = expandedId === campaign.id;
          return (
            <TesterCampaignAccordion
              key={campaign.id}
              campaign={campaign}
              status={status}
              expanded={isOpen}
              onToggle={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                const nextOpen = !isOpen;
                setExpandedId(nextOpen ? campaign.id : null);
                if (nextOpen) {
                  selectActiveCampaign(campaign).catch(() => { });
                }
              }}
            />
          );
        })
      )}
    </ScrollView>
  );
};

const TesterCampaignAccordion: React.FC<{
  campaign: Campaign;
  status: RuleStatusSnapshot;
  expanded: boolean;
  onToggle: () => void;
}> = ({ campaign, status, expanded, onToggle }) => {
  const {
    leaveCampaign,
    triggerSkipOnce,
    triggerRuleNow,
    openTargetApp,
    submitFeedback,
    refreshRuleStatus,
  } = useApp();
  const { showDialog } = useDialog();

  const [installed, setInstalled] = useState<boolean>(
    status.targetInstalled ?? false,
  );
  const [fbCategory, setFbCategory] = useState<'OK' | 'BUG' | 'IDEA'>('OK');
  const [fbText, setFbText] = useState('');
  const [sendingFb, setSendingFb] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  const checkInstalled = async () => {
    const res = await TestSyncNative.isAppInstalled(campaign.packageName);
    setInstalled(res);
  };

  useEffect(() => {
    checkInstalled().catch(() => { });
  }, [campaign.packageName, expanded]);

  useEffect(() => {
    if (status.targetInstalled !== undefined) {
      setInstalled(status.targetInstalled);
    }
  }, [status.targetInstalled]);

  useEffect(() => {
    if (status.state !== 'SNOOZED') return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [status.state]);

  const today = todayDateKey();
  const dateKeys = getDateRangeKeys(campaign.startDate, campaign.durationDays);
  const todayIdx = dateKeys.indexOf(today);
  const dayNumber =
    today < campaign.startDate
      ? 0
      : today > campaign.endDate
        ? campaign.durationDays
        : todayIdx >= 0
          ? todayIdx + 1
          : 1;
  const daysLeft =
    today > campaign.endDate
      ? 0
      : today < campaign.startDate
        ? campaign.durationDays
        : Math.max(0, campaign.durationDays - dayNumber);

  const isDoneToday = status.state === 'COMPLETED';
  const progressPct =
    status.targetMs > 0
      ? Math.min(100, Math.round((status.usedMs / status.targetMs) * 100))
      : 0;
  const snoozeLeftMs = Math.max(0, status.snoozeUntilMs - nowMs);
  const canSkipManually =
    status.state !== 'COMPLETED' &&
    status.state !== 'STRICT_LOCK' &&
    !status.skipUsedToday;

  const headerStatus = isDoneToday
    ? { label: '✓ DONE', bg: colors.success, fg: '#FFFFFF' }
    : status.state === 'STRICT_LOCK'
      ? { label: 'LOCKED • NOT DONE', bg: colors.dangerBg, fg: colors.danger }
      : { label: 'NOT DONE', bg: colors.warningBg, fg: colors.warning };

  const handleOpenPlayStore = async () => {
    const url =
      campaign.playStoreUrl ||
      `https://play.google.com/store/apps/details?id=${campaign.packageName}`;
    try {
      await Linking.openURL(url);
    } catch {
      showDialog({
        title: 'Cannot Open Link',
        message: url,
        tone: 'error',
      });
    }
  };

  const handleSkip = async () => {
    const granted = await triggerSkipOnce();
    if (!granted) {
      showDialog({
        title: 'Skip Already Used',
        message: 'You already used your 1-time skip today.',
        tone: 'warning',
      });
    }
  };

  const handleLeave = () => {
    showDialog({
      title: 'Leave Campaign?',
      message: `Leaving "${campaign.appName}" stops reminders on your phone and alerts the developer.`,
      tone: 'warning',
      buttons: [
        { text: 'Stay', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => leaveCampaign(campaign.id),
        },
      ],
    });
  };

  const handleSendFeedback = async () => {
    if (!fbText.trim()) {
      showDialog({
        title: 'Write a Note',
        message: 'Add a quick note about what you tested today.',
        tone: 'warning',
      });
      return;
    }
    setSendingFb(true);
    try {
      await submitFeedback(campaign.id, fbCategory, fbText);
      setFbText('');
      showDialog({
        title: 'Feedback Sent',
        message: 'Your note was added to the developer dashboard.',
        tone: 'success',
      });
    } catch (e: any) {
      showDialog({
        title: 'Error',
        message: e?.message ?? 'Could not send feedback.',
        tone: 'error',
      });
    } finally {
      setSendingFb(false);
    }
  };

  const accent = getAppAccent(campaign.appName);
  const initial = (campaign.appName || 'A').trim().charAt(0).toUpperCase();

  const isCampaignComplete = today > campaign.endDate;
  const campaignPct = Math.min(
    100,
    Math.round((dayNumber / Math.max(1, campaign.durationDays)) * 100),
  );

  return (
    <View
      style={[
        styles.accordionCard,
        isCampaignComplete
          ? styles.accordionCardSuccess
          : !isDoneToday && styles.accordionCardPending,
        expanded && styles.accordionCardOpen,
      ]}>
      <TouchableOpacity
        style={styles.accordionHeader}
        activeOpacity={0.78}
        onPress={onToggle}>
        {/* Full-card day-by-day battery fill */}
        <View
          pointerEvents="none"
          style={[
            styles.cardBatteryFill,
            {
              width: `${campaignPct}%`,
              backgroundColor: isCampaignComplete
                ? 'rgba(16, 185, 129, 0.16)'
                : 'rgba(16, 185, 129, 0.12)',
            },
          ]}
        />

        <View
          style={[
            styles.appAvatar,
            { backgroundColor: isCampaignComplete ? '#FFFFFF' : accent.bg },
          ]}>
          <Text
            style={[
              styles.appAvatarText,
              { color: isCampaignComplete ? colors.success : accent.fg },
            ]}>
            {isCampaignComplete ? '✓' : initial}
          </Text>
        </View>

        <View style={{ flex: 1, marginRight: 8 }}>
          <View style={styles.headerTitleRow}>
            <Text
              style={[styles.appName, isCampaignComplete && { color: '#064E3B' }]}
              numberOfLines={1}>
              {campaign.appName}
            </Text>
            <View style={[styles.stateBadge, { backgroundColor: headerStatus.bg }]}>
              <Text style={[styles.stateBadgeText, { color: headerStatus.fg }]}>
                {headerStatus.label}
              </Text>
            </View>
          </View>

          <View style={styles.headerMetricsRow}>
            <Text
              style={[
                styles.headerMetaText,
                isCampaignComplete && { color: '#065F46', fontWeight: '600' },
              ]}>
              {formatDuration(status.usedMs)} / {formatDuration(status.targetMs)}
            </Text>
            <Text style={[styles.headerDot, isCampaignComplete && { color: '#059669' }]}>
              •
            </Text>
            <Text
              style={[
                styles.headerMetaText,
                isCampaignComplete && { color: '#065F46', fontWeight: '600' },
              ]}>
              Day {dayNumber}/{campaign.durationDays}
            </Text>
            {!installed && (
              <>
                <Text style={styles.headerDot}>•</Text>
                <Text style={[styles.headerMetaText, { color: colors.danger, fontWeight: '700' }]}>
                  Not Installed
                </Text>
              </>
            )}
          </View>
        </View>

        <View
          style={[
            styles.chevronCircle,
            isCampaignComplete && { backgroundColor: '#FFFFFF' },
            expanded && { backgroundColor: colors.primarySoft },
          ]}>
          <Text
            style={[
              styles.chevron,
              isCampaignComplete && { color: colors.success },
              expanded && { color: colors.primary },
            ]}>
            {expanded ? '▲' : '▼'}
          </Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.accordionBody}>
          <Text style={styles.eyebrow}>
            DAY {dayNumber} OF {campaign.durationDays} • {campaign.packageName}
          </Text>

          <View
            style={[
              styles.installBox,
              {
                backgroundColor: installed ? colors.successBg : colors.warningBg,
                borderColor: installed ? '#A7F3D0' : '#FDE68A',
              },
            ]}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.installTitle,
                  { color: installed ? colors.success : colors.warning },
                ]}>
                {installed
                  ? '✓ Installed on this phone'
                  : 'Not installed on this phone yet'}
              </Text>
              <Text style={styles.installSub}>
                {installed
                  ? `Keep installed through ${campaign.endDate} (${campaign.durationDays} days).`
                  : 'Step 1: Tap Install below to opt in on Google Play and download this app.'}
              </Text>
            </View>
            {!installed && (
              <TouchableOpacity
                style={styles.refreshMiniBtn}
                onPress={checkInstalled}>
                <Text style={styles.refreshMiniText}>↻</Text>
              </TouchableOpacity>
            )}
          </View>

          {!installed ? (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.warning }]}
              onPress={handleOpenPlayStore}>
              <Text style={styles.primaryBtnText}>
                Install {campaign.appName} on Play Store
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => openTargetApp(campaign)}>
              <Text style={styles.primaryBtnText}>Open {campaign.appName}</Text>
            </TouchableOpacity>
          )}

          <View style={styles.divider} />
          <Text style={styles.ruleSummary}>
            Daily goal: {campaign.dailyMinutes} min • Deadline{' '}
            {formatTimeHM(campaign.triggerHour, campaign.triggerMinute)}
            {campaign.triggerOnFirstUnlock ? ' (or first unlock)' : ''}
          </Text>

          {campaign.dailyMission ? (
            <View style={styles.missionBox}>
              <Text style={styles.missionLabel}>Today's test task</Text>
              <Text style={styles.missionText}>{campaign.dailyMission}</Text>
            </View>
          ) : null}

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progressPct}%`,
                  backgroundColor: isDoneToday ? colors.success : colors.primary,
                },
              ]}
            />
          </View>
          <View style={styles.progressMeta}>
            <Text style={styles.progressText}>
              {formatDuration(status.usedMs)} / {formatDuration(status.targetMs)}
            </Text>
            <Text style={styles.progressText}>{progressPct}%</Text>
          </View>

          {status.state === 'SNOOZED' && (
            <View style={styles.snoozeBox}>
              <Text style={styles.snoozeText}>
                ⏱{' '}
                {status.urgentPauseUsedToday
                  ? `Urgent pause (${status.urgentPauseReason || 'Urgent'})`
                  : 'Strict lock starts'}{' '}
                in {formatDuration(snoozeLeftMs)}
              </Text>
            </View>
          )}

          <View style={styles.rowButtons}>
            {canSkipManually && (
              <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
                <Text style={styles.skipBtnText}>
                  Skip once ({campaign.snoozeMinutes || 5}m)
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.ghostBtn} onPress={refreshRuleStatus}>
              <Text style={styles.ghostBtnText}>↻ Sync Progress</Text>
            </TouchableOpacity>
          </View>

          {!isDoneToday && (
            <TouchableOpacity style={styles.testTriggerBtn} onPress={triggerRuleNow}>
              <Text style={styles.testTriggerText}>Preview Lock Screen Overlay</Text>
            </TouchableOpacity>
          )}

          <View style={styles.dayStripWrap}>
            <Text style={styles.dayStripLabel}>
              Schedule ({campaign.startDate} → {campaign.endDate})
            </Text>
            <View style={styles.dayStrip}>
              {dateKeys.map((dk, i) => {
                const isToday = dk === today;
                const isDoneDot = isToday && isDoneToday;
                const isPast = dk < today;
                return (
                  <View
                    key={dk}
                    style={[
                      styles.dayDot,
                      isDoneDot && {
                        backgroundColor: colors.success,
                        borderColor: colors.success,
                      },
                      isToday && !isDoneDot && {
                        borderColor: colors.primary,
                        borderWidth: 2,
                      },
                      isPast && { backgroundColor: colors.surfaceAlt },
                    ]}>
                    <Text
                      style={[
                        styles.dayDotText,
                        isDoneDot && { color: '#FFFFFF' },
                        isToday && !isDoneDot && { color: colors.primary },
                      ]}>
                      {i + 1}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.subSection}>
            <Text style={styles.cardTitle}>Send Daily Feedback</Text>
            <View style={styles.catRow}>
              {(['OK', 'BUG', 'IDEA'] as const).map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catBtn, fbCategory === cat && styles.catBtnActive]}
                  onPress={() => setFbCategory(cat)}>
                  <Text
                    style={[
                      styles.catBtnText,
                      fbCategory === cat && styles.catBtnTextActive,
                    ]}>
                    {cat === 'OK' ? 'Working' : cat === 'BUG' ? 'Bug' : 'Idea'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickChipsRow}>
              {[
                'Smooth & fast',
                'No bugs found today',
                'UI looks clean',
                'Found a crash/bug',
              ].map(preset => (
                <TouchableOpacity
                  key={preset}
                  style={styles.quickChip}
                  onPress={() => setFbText(preset)}>
                  <Text style={styles.quickChipText}>+ {preset}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="What did you test today?"
              placeholderTextColor={colors.textSubtle}
              value={fbText}
              onChangeText={setFbText}
              multiline
            />
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={handleSendFeedback}
              disabled={sendingFb}>
              <Text style={styles.secondaryBtnText}>
                {sendingFb ? 'Sending...' : 'Send Feedback'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
            <Text style={styles.leaveText}>Leave Campaign</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 36 },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  overviewCardSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1.5,
  },
  overviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overviewTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  rankPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  rankPillText: { color: colors.primary, fontSize: 10, fontWeight: '800' },
  overviewSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  overviewPctBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  overviewPctText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  overviewTrack: {
    height: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 12,
  },
  overviewFill: { height: '100%', backgroundColor: colors.success, borderRadius: 4 },
  overviewStatsRow: { flexDirection: 'row', gap: 8 },
  overviewStatTile: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  overviewStatVal: { color: colors.text, fontSize: 18, fontWeight: '800' },
  overviewStatLbl: { color: colors.textMuted, fontSize: 11, marginTop: 2, fontWeight: '600' },
  joinCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  joinTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 12,
    ...shadows.card,
  },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '700', marginBottom: 10 },
  joinRow: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  joinInput: { flex: 1, letterSpacing: 1, fontWeight: '700' },
  joinBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  joinBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  overviewTitle: {
    color: colors.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  overviewGrid: { flexDirection: 'row', gap: 8 },
  overviewStat: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  overviewVal: { fontSize: 19, fontWeight: '800' },
  overviewLbl: { color: colors.textMuted, fontSize: 11, marginTop: 2, fontWeight: '600' },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  emptyIllustrationWrap: { marginBottom: 20 },
  emptyOuterRing: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInnerCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.success,
    ...shadows.card,
  },
  emptyCheck: { color: colors.success, fontSize: 30, fontWeight: '800' },
  emptyTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 300,
  },
  emptyStepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  emptyStepPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  emptyStepText: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  emptyStepArrow: { color: colors.textSubtle, fontSize: 12, fontWeight: '700' },
  alertBanner: {
    backgroundColor: colors.warningBg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 12,
  },
  alertText: { color: '#92400E', fontSize: 12.5, fontWeight: '600' },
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
  accordionCardPending: {
    borderColor: '#FDE68A',
  },
  accordionCardOpen: {
    borderColor: colors.primary,
  },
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
  appAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appAvatarText: { fontSize: 17, fontWeight: '800' },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appName: { color: colors.text, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  stateBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  stateBadgeText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  headerMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  headerMetaText: { color: colors.textMuted, fontSize: 12, fontWeight: '500' },
  headerDot: { color: colors.textSubtle, fontSize: 12 },
  headerMiniTrack: {
    height: 3.5,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 7,
  },
  headerMiniFill: { height: '100%', borderRadius: 2 },
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevron: { color: colors.textMuted, fontSize: 10, fontWeight: '800' },
  accordionBody: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 14,
    paddingTop: 12,
  },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  installBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    padding: 11,
    marginTop: 10,
    marginBottom: 12,
    gap: 8,
  },
  installTitle: { fontSize: 13, fontWeight: '700' },
  installSub: { color: colors.textMuted, fontSize: 12, marginTop: 2, lineHeight: 17 },
  refreshMiniBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshMiniText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  ruleSummary: { color: colors.textMuted, fontSize: 13 },
  missionBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  missionLabel: { color: colors.textSubtle, fontSize: 11, fontWeight: '700', marginBottom: 2 },
  missionText: { color: colors.text, fontSize: 13 },
  progressTrack: {
    height: 9,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: { height: '100%', borderRadius: 8 },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 12,
  },
  progressText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600' },
  snoozeBox: {
    backgroundColor: colors.warningBg,
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    alignItems: 'center',
  },
  snoozeText: { color: '#92400E', fontWeight: '700', fontSize: 13 },
  rowButtons: { flexDirection: 'row', gap: 8 },
  skipBtn: {
    flex: 1,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  skipBtnText: { color: '#92400E', fontSize: 13, fontWeight: '700' },
  ghostBtn: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  ghostBtnText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  testTriggerBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  testTriggerText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600' },
  dayStripWrap: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  dayStripLabel: { color: colors.textSubtle, fontSize: 11.5, fontWeight: '600', marginBottom: 8 },
  dayStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  dayDot: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotText: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted },
  subSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  catBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  catBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  catBtnText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  catBtnTextActive: { color: '#FFFFFF' },
  quickChipsRow: { marginBottom: 10 },
  quickChip: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  quickChipText: { color: colors.textMuted, fontSize: 11.5, fontWeight: '600' },
  textArea: { minHeight: 70, textAlignVertical: 'top', marginBottom: 10 },
  secondaryBtn: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  leaveBtn: {
    marginTop: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: colors.dangerBg,
  },
  leaveText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
});

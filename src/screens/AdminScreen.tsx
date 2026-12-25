import React, {useEffect, useState} from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {FirebaseService} from '../services/firebase';
import {Campaign, CampaignTester, FeedbackEntry} from '../types/models';
import {colors} from '../theme/colors';
import {
  buildQuestionnaireReport,
  formatDuration,
  formatTimeHM,
  getDateRangeKeys,
  todayDateKey,
} from '../utils/format';

type TesterFilter =
  | 'ALL'
  | 'ACTIVE'
  | 'DONE'
  | 'PERM_OFF'
  | 'NOT_INSTALLED'
  | 'LEFT';

function formatLastSeen(ts: number): string {
  if (!ts) return 'Never';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export const AdminScreen: React.FC = () => {
  const {ownedCampaigns, createCampaign} = useApp();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(ownedCampaigns.length === 0);

  const [appName, setAppName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [playStoreUrl, setPlayStoreUrl] = useState('');
  const [dailyMinutes, setDailyMinutes] = useState('2');
  const [durationDays, setDurationDays] = useState('14');
  const [triggerHour, setTriggerHour] = useState('20');
  const [triggerMinute, setTriggerMinute] = useState('0');
  const [triggerOnFirstUnlock, setTriggerOnFirstUnlock] = useState(true);
  const [dailyMission, setDailyMission] = useState('Open main screen & report any bug');
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!appName.trim() || !packageName.trim().includes('.')) {
      Alert.alert(
        'Missing details',
        'Enter your app name and Android package name (e.g. com.example.myapp).',
      );
      return;
    }
    setCreating(true);
    try {
      const c = await createCampaign({
        appName,
        packageName,
        playStoreUrl,
        dailyMinutes: Number(dailyMinutes) || 2,
        durationDays: Number(durationDays) || 14,
        triggerHour: Math.max(0, Math.min(23, Number(triggerHour) || 20)),
        triggerMinute: Math.max(0, Math.min(59, Number(triggerMinute) || 0)),
        triggerOnFirstUnlock,
        snoozeMinutes: 5,
        dailyMission,
      });
      setExpandedId(c.id);
      setShowCreateForm(false);
      setAppName('');
      setPackageName('');
      setPlayStoreUrl('');
      Alert.alert('Campaign Ready!', `Share invite code: ${c.inviteCode}`);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not create campaign.');
    } finally {
      setCreating(false);
    }
  };

  const today = todayDateKey();
  const runningCount = ownedCampaigns.filter(
    c => today >= c.startDate && today <= c.endDate,
  ).length;
  const endedCount = ownedCampaigns.filter(c => today > c.endDate).length;
  const totalTestersApprox = ownedCampaigns.reduce(
    (sum, c) => sum + (c.testerCount ?? 0),
    0,
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.heading}>Developer Dashboard</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => setShowCreateForm(v => !v)}>
          <Text style={styles.newBtnText}>{showCreateForm ? 'Close' : '+ New App'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.overviewCard}>
        <Text style={styles.overviewTitle}>Campaigns Overview</Text>
        <View style={styles.overviewGrid}>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewVal, {color: colors.text}]}>
              {ownedCampaigns.length}
            </Text>
            <Text style={styles.overviewLbl}>Total Apps</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewVal, {color: colors.success}]}>
              {runningCount}
            </Text>
            <Text style={styles.overviewLbl}>In Use</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewVal, {color: colors.textMuted}]}>
              {endedCount}
            </Text>
            <Text style={styles.overviewLbl}>Ended</Text>
          </View>
          <View style={styles.overviewStat}>
            <Text style={[styles.overviewVal, {color: colors.primary}]}>
              {totalTestersApprox}
            </Text>
            <Text style={styles.overviewLbl}>Total Joined</Text>
          </View>
        </View>
      </View>

      {showCreateForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Create New App Campaign</Text>
          <Text style={styles.label}>App Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. BudgetBuddy"
            placeholderTextColor={colors.textSubtle}
            value={appName}
            onChangeText={setAppName}
          />

          <Text style={styles.label}>Android Package Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. com.rohan.budgetbuddy"
            placeholderTextColor={colors.textSubtle}
            value={packageName}
            onChangeText={setPackageName}
            autoCapitalize="none"
          />

          <Text style={styles.label}>Play Store Closed Test Opt-In Link</Text>
          <TextInput
            style={styles.input}
            placeholder="https://play.google.com/apps/testing/..."
            placeholderTextColor={colors.textSubtle}
            value={playStoreUrl}
            onChangeText={setPlayStoreUrl}
            autoCapitalize="none"
          />

          <View style={styles.twoCol}>
            <View style={{flex: 1}}>
              <Text style={styles.label}>Minutes / day</Text>
              <TextInput
                style={styles.input}
                value={dailyMinutes}
                onChangeText={setDailyMinutes}
                keyboardType="number-pad"
              />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.label}>Days</Text>
              <TextInput
                style={styles.input}
                value={durationDays}
                onChangeText={setDurationDays}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{flex: 1}}>
              <Text style={styles.label}>Deadline Hour (0–23)</Text>
              <TextInput
                style={styles.input}
                value={triggerHour}
                onChangeText={setTriggerHour}
                keyboardType="number-pad"
              />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.label}>Deadline Min (0–59)</Text>
              <TextInput
                style={styles.input}
                value={triggerMinute}
                onChangeText={setTriggerMinute}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>
              Remind on first phone unlock each day
            </Text>
            <Switch
              value={triggerOnFirstUnlock}
              onValueChange={setTriggerOnFirstUnlock}
              trackColor={{false: colors.surfaceAlt, true: colors.primary}}
            />
          </View>

          <Text style={styles.label}>Daily Test Task</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Open Expenses tab and add 1 test item"
            placeholderTextColor={colors.textSubtle}
            value={dailyMission}
            onChangeText={setDailyMission}
          />

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleCreate}
            disabled={creating}>
            <Text style={styles.primaryBtnText}>
              {creating ? 'Creating...' : 'Create Campaign'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {ownedCampaigns.length === 0 && !showCreateForm ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No Campaigns Yet</Text>
          <Text style={styles.emptyText}>
            Tap "+ New App" above to create your first testing campaign and get an invite code for testers.
          </Text>
        </View>
      ) : (
        ownedCampaigns.map(campaign => (
          <CampaignAccordionItem
            key={campaign.id}
            campaign={campaign}
            expanded={expandedId === campaign.id}
            onToggle={() =>
              setExpandedId(prev => (prev === campaign.id ? null : campaign.id))
            }
          />
        ))
      )}
    </ScrollView>
  );
};

const CampaignAccordionItem: React.FC<{
  campaign: Campaign;
  expanded: boolean;
  onToggle: () => void;
}> = ({campaign, expanded, onToggle}) => {
  const [testers, setTesters] = useState<CampaignTester[]>([]);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [testerFilter, setTesterFilter] = useState<TesterFilter>('ALL');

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
  const campaignProgressPct = Math.min(
    100,
    Math.round((dayIndex / Math.max(1, campaign.durationDays)) * 100),
  );

  const activeTesters = testers.filter(t => t.membershipStatus === 'ACTIVE');
  const usedTodayList = activeTesters.filter(t => {
    const log = t.dailyLogs?.[today];
    return (log?.usedMs ?? 0) > 0 || log?.state === 'COMPLETED';
  });
  const completedTodayList = activeTesters.filter(
    t => t.dailyLogs?.[today]?.state === 'COMPLETED',
  );
  const revokedList = activeTesters.filter(t => t.permissionRevoked);
  const notInstalledList = activeTesters.filter(t => t.targetInstalled === false);
  const leftList = testers.filter(t => t.membershipStatus === 'LEFT');
  const trackingOkCount = activeTesters.filter(
    t => t.targetInstalled !== false && !t.permissionRevoked,
  ).length;

  const usedTodayCount = usedTodayList.length;
  const completedToday = completedTodayList.length;
  const revokedCount = revokedList.length;
  const notInstalledCount = notInstalledList.length;
  const leftCount = leftList.length;

  const todayCompletionPct =
    activeTesters.length > 0
      ? Math.round((completedToday / activeTesters.length) * 100)
      : 0;

  const filteredTesters =
    testerFilter === 'ACTIVE'
      ? activeTesters
      : testerFilter === 'DONE'
      ? completedTodayList
      : testerFilter === 'PERM_OFF'
      ? revokedList
      : testerFilter === 'NOT_INSTALLED'
      ? notInstalledList
      : testerFilter === 'LEFT'
      ? leftList
      : testers;

  const handleShareInvite = async () => {
    await Share.share({
      message: `Join my ${campaign.durationDays}-day beta test for ${campaign.appName}!\n\n1. Opt-in & install on Play Store: ${campaign.playStoreUrl}\n2. Open Test Sync and enter invite code: ${campaign.inviteCode}\n\nGoal: ${campaign.dailyMinutes} min/day (1-time 5-min skip, calls & SMS always allowed).`,
    });
  };

  const handleExportReport = async () => {
    const report = buildQuestionnaireReport(campaign, testers, feedback);
    await Share.share({message: report});
  };

  return (
    <View style={[styles.accordionCard, expanded && styles.accordionCardOpen]}>
      <TouchableOpacity
        style={styles.accordionHeader}
        activeOpacity={0.75}
        onPress={onToggle}>
        <View style={{flex: 1, marginRight: 10}}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.appName} numberOfLines={1}>
              {campaign.appName}
            </Text>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isRunning
                    ? colors.successBg
                    : isEnded
                    ? colors.surfaceAlt
                    : colors.warningBg,
                },
              ]}>
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color: isRunning
                      ? colors.success
                      : isEnded
                      ? colors.textMuted
                      : colors.warning,
                  },
                ]}>
                {isRunning ? 'IN USE' : isEnded ? 'ENDED' : 'UPCOMING'}
              </Text>
            </View>
          </View>

          <View style={styles.headerMetricsRow}>
            <View style={styles.headerMetricPill}>
              <Text style={styles.headerMetricText}>
                Today: <Text style={styles.headerMetricStrong}>{usedTodayCount}</Text>/
                {activeTesters.length} used
              </Text>
            </View>
            <View style={styles.headerMetricPill}>
              <Text style={styles.headerMetricText}>
                {isEnded ? (
                  <Text style={styles.headerMetricStrong}>Completed</Text>
                ) : (
                  <>
                    <Text style={styles.headerMetricStrong}>{daysLeft}d</Text> left
                  </>
                )}
              </Text>
            </View>
            <View style={styles.headerMetricPill}>
              <Text style={styles.headerMetricText}>
                Joined: <Text style={styles.headerMetricStrong}>{testers.length}</Text>
              </Text>
            </View>
            {revokedCount > 0 && (
              <View
                style={[
                  styles.headerMetricPill,
                  {backgroundColor: colors.warningBg, borderColor: '#FDE68A'},
                ]}>
                <Text style={[styles.headerMetricText, {color: colors.warning, fontWeight: '700'}]}>
                  ⚠ Perms Off: {revokedCount}
                </Text>
              </View>
            )}
          </View>
        </View>

        <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.accordionBody}>
          <Text style={styles.pkg}>{campaign.packageName}</Text>

          <View style={styles.campaignProgressBox}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressTitle}>
                Day {dayIndex} of {campaign.durationDays} ({daysLeft} days left)
              </Text>
              <Text style={styles.progressPct}>{campaignProgressPct}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {width: `${campaignProgressPct}%`, backgroundColor: colors.primary},
                ]}
              />
            </View>
            <Text style={styles.meta}>
              {campaign.startDate} → {campaign.endDate} • {campaign.dailyMinutes} min/day •
              Deadline {formatTimeHM(campaign.triggerHour, campaign.triggerMinute)}
            </Text>
          </View>

          <View style={styles.inviteBox}>
            <View>
              <Text style={styles.inviteLabel}>INVITE CODE</Text>
              <Text style={styles.inviteCode}>{campaign.inviteCode}</Text>
            </View>
            <TouchableOpacity style={styles.shareBtn} onPress={handleShareInvite}>
              <Text style={styles.shareBtnText}>Share Invite</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>Testers & Tracker Health</Text>
          <View style={styles.statsRow}>
            <StatBox
              label="Joined"
              value={String(testers.length)}
              color={colors.text}
              selected={testerFilter === 'ALL'}
              onPress={() => setTesterFilter('ALL')}
            />
            <StatBox
              label="Active"
              value={String(activeTesters.length)}
              color={colors.info}
              selected={testerFilter === 'ACTIVE'}
              onPress={() => setTesterFilter(p => (p === 'ACTIVE' ? 'ALL' : 'ACTIVE'))}
            />
            <StatBox
              label="Done Today"
              value={String(completedToday)}
              color={colors.success}
              selected={testerFilter === 'DONE'}
              onPress={() => setTesterFilter(p => (p === 'DONE' ? 'ALL' : 'DONE'))}
            />
            <StatBox
              label="Left"
              value={String(leftCount)}
              color={colors.danger}
              selected={testerFilter === 'LEFT'}
              onPress={() => setTesterFilter(p => (p === 'LEFT' ? 'ALL' : 'LEFT'))}
            />
          </View>

          <View style={styles.trackerSummaryBox}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.trackerSummaryTitle}>
                Today's Goal Completion ({completedToday}/{activeTesters.length} active)
              </Text>
              <Text style={[styles.progressPct, {color: colors.success}]}>
                {todayCompletionPct}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {width: `${todayCompletionPct}%`, backgroundColor: colors.success},
                ]}
              />
            </View>
            <View style={styles.healthRow}>
              <Text style={[styles.healthText, {color: colors.success}]}>
                Tracking OK: {trackingOkCount}
              </Text>
              <Text style={[styles.healthText, {color: colors.warning}]}>
                Perms Off: {revokedCount}
              </Text>
              <Text style={[styles.healthText, {color: colors.danger}]}>
                Not Installed: {notInstalledCount}
              </Text>
            </View>
          </View>

          {revokedCount > 0 && (
            <TouchableOpacity
              style={styles.warnBox}
              onPress={() =>
                setTesterFilter(prev => (prev === 'PERM_OFF' ? 'ALL' : 'PERM_OFF'))
              }>
              <Text style={[styles.warnText, {fontWeight: '700'}]}>
                ⚠ {revokedCount} active tester{revokedCount > 1 ? 's have' : ' has'} required
                permissions OFF (tracking & block screen will not work) — Tap to view
              </Text>
            </TouchableOpacity>
          )}

          {notInstalledCount > 0 && (
            <TouchableOpacity
              style={[
                styles.warnBox,
                {backgroundColor: colors.dangerBg, borderColor: '#FECACA'},
              ]}
              onPress={() =>
                setTesterFilter(prev =>
                  prev === 'NOT_INSTALLED' ? 'ALL' : 'NOT_INSTALLED',
                )
              }>
              <Text style={[styles.warnText, {color: colors.danger, fontWeight: '700'}]}>
                {notInstalledCount} joined tester{notInstalledCount > 1 ? 's have' : ' has'} not
                installed {campaign.appName} yet — Tap to view
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.exportBtn} onPress={handleExportReport}>
            <Text style={styles.exportBtnText}>Export Play Console Summary</Text>
          </TouchableOpacity>

          <View style={styles.subSection}>
            <View style={styles.testerHeaderRow}>
              <Text style={[styles.cardTitle, {marginBottom: 0}]}>
                Tester Tracker ({filteredTesters.length})
              </Text>
              {testerFilter !== 'ALL' && (
                <TouchableOpacity onPress={() => setTesterFilter('ALL')}>
                  <Text style={styles.clearFilterText}>Show All</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterRow}>
              {(
                [
                  ['ALL', `All (${testers.length})`],
                  ['ACTIVE', `Active (${activeTesters.length})`],
                  ['DONE', `Done Today (${completedToday})`],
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
              <LegendItem color={colors.success} label="Done" />
              <LegendItem color={colors.warning} label="Reminded / Snoozed" />
              <LegendItem color={colors.danger} label="Locked / Perm Off" />
              <LegendItem color={colors.surfaceAlt} label="No Data" border />
            </View>

            {filteredTesters.length === 0 ? (
              <Text style={styles.emptyText}>
                {testers.length === 0
                  ? `No testers have joined yet. Share invite code ${campaign.inviteCode}.`
                  : 'No testers match this filter.'}
              </Text>
            ) : (
              filteredTesters.map(t => {
                const todayLog = t.dailyLogs?.[today];
                const isLeft = t.membershipStatus === 'LEFT';
                const targetMs =
                  todayLog?.targetMs || campaign.dailyMinutes * 60 * 1000;
                const usedMs = todayLog?.usedMs ?? 0;
                const todayPct =
                  targetMs > 0 ? Math.min(100, Math.round((usedMs / targetMs) * 100)) : 0;

                let badgeLabel = 'Tracking OK';
                let badgeBg = colors.successBg;
                let badgeFg = colors.success;

                if (isLeft) {
                  badgeLabel = 'Left';
                  badgeBg = colors.dangerBg;
                  badgeFg = colors.danger;
                } else if (t.targetInstalled === false) {
                  badgeLabel = 'Not Installed';
                  badgeBg = colors.dangerBg;
                  badgeFg = colors.danger;
                } else if (t.permissionRevoked) {
                  badgeLabel = 'Perms Off';
                  badgeBg = colors.warningBg;
                  badgeFg = colors.warning;
                } else if (todayLog?.state === 'COMPLETED') {
                  badgeLabel = 'Done Today';
                  badgeBg = colors.successBg;
                  badgeFg = colors.success;
                } else if (todayLog?.urgentPauseUsedToday) {
                  badgeLabel = `Paused: ${todayLog.urgentPauseReason || 'Urgent'}`;
                  badgeBg = colors.warningBg;
                  badgeFg = colors.warning;
                }

                return (
                  <View
                    key={t.uid}
                    style={[
                      styles.testerCard,
                      !isLeft && t.permissionRevoked && styles.testerCardWarn,
                    ]}>
                    <View style={styles.testerTopRow}>
                      <View style={{flex: 1, marginRight: 8}}>
                        <Text style={styles.testerName}>{t.displayName}</Text>
                        {!!t.email && <Text style={styles.testerEmail}>{t.email}</Text>}
                      </View>
                      <View style={[styles.badge, {backgroundColor: badgeBg}]}>
                        <Text style={[styles.badgeText, {color: badgeFg}]}>{badgeLabel}</Text>
                      </View>
                    </View>

                    {!isLeft && t.permissionRevoked && (
                      <View style={styles.permWarnBanner}>
                        <Text style={styles.permWarnBannerText}>
                          Usage Access or Display Over Other Apps is OFF — tracking & block UI paused
                        </Text>
                      </View>
                    )}

                    <View style={styles.todayTrackerBox}>
                      <View style={styles.progressLabelRow}>
                        <Text style={styles.todayTrackerLabel}>
                          Today: {formatDuration(usedMs)} / {formatDuration(targetMs)} ({todayPct}%)
                        </Text>
                        <Text style={styles.todayStateText}>
                          {todayLog?.state ?? t.latestState ?? 'IDLE'}
                        </Text>
                      </View>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${todayPct}%`,
                              backgroundColor:
                                todayLog?.state === 'COMPLETED'
                                  ? colors.success
                                  : colors.info,
                            },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.testerMetricsRow}>
                      <Text style={styles.metricText}>
                        Streak: <Text style={styles.metricStrong}>{t.currentStreak}d</Text>
                      </Text>
                      <Text style={styles.metricText}>
                        Completed:{' '}
                        <Text style={styles.metricStrong}>
                          {t.totalCompletedDays}/{campaign.durationDays}d
                        </Text>
                      </Text>
                      <Text style={styles.metricText}>
                        Seen: <Text style={styles.metricStrong}>{formatLastSeen(t.lastSeenAt)}</Text>
                      </Text>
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
                  </View>
                );
              })
            )}
          </View>

          <View style={styles.subSection}>
            <Text style={styles.cardTitle}>Recent Feedback ({feedback.length})</Text>
            {feedback.length === 0 ? (
              <Text style={styles.emptyText}>No feedback logged yet.</Text>
            ) : (
              feedback.slice(0, 12).map(item => (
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
        </View>
      )}
    </View>
  );
};

const StatBox: React.FC<{
  label: string;
  value: string;
  color: string;
  selected?: boolean;
  onPress?: () => void;
}> = ({label, value, color, selected, onPress}) => (
  <TouchableOpacity
    style={[
      styles.statBox,
      selected && {borderColor: color, borderWidth: 1.5, backgroundColor: colors.surface},
    ]}
    activeOpacity={0.75}
    onPress={onPress}>
    <Text style={[styles.statVal, {color}]}>{value}</Text>
    <Text style={styles.statLbl}>{label}</Text>
  </TouchableOpacity>
);

const LegendItem: React.FC<{color: string; label: string; border?: boolean}> = ({
  color,
  label,
  border,
}) => (
  <View style={styles.legendItem}>
    <View
      style={[
        styles.legendSwatch,
        {backgroundColor: color},
        border && {borderWidth: 1, borderColor: colors.border},
      ]}
    />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {padding: 16, paddingBottom: 36},
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heading: {color: colors.text, fontSize: 20, fontWeight: '800'},
  newBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newBtnText: {color: '#FFFFFF', fontWeight: '700', fontSize: 13},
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
  overviewGrid: {flexDirection: 'row', gap: 8},
  overviewStat: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  overviewVal: {fontSize: 19, fontWeight: '800'},
  overviewLbl: {color: colors.textMuted, fontSize: 11, marginTop: 2, fontWeight: '600'},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardTitle: {color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 10},
  label: {color: colors.textMuted, fontSize: 12, fontWeight: '600', marginBottom: 5, marginTop: 8},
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
  twoCol: {flexDirection: 'row', gap: 10},
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  switchLabel: {color: colors.text, fontSize: 13, flex: 1, marginRight: 8},
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnText: {color: '#FFFFFF', fontSize: 15, fontWeight: '700'},
  accordionCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    overflow: 'hidden',
  },
  accordionCardOpen: {
    borderColor: colors.primary,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appName: {color: colors.text, fontSize: 17, fontWeight: '800', flexShrink: 1},
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4},
  headerMetricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  headerMetricPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  headerMetricText: {color: colors.textMuted, fontSize: 11.5},
  headerMetricStrong: {color: colors.text, fontWeight: '700'},
  chevron: {color: colors.textMuted, fontSize: 13, fontWeight: '700'},
  accordionBody: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 14,
    paddingTop: 12,
  },
  pkg: {color: colors.textSubtle, fontSize: 12},
  campaignProgressBox: {
    marginTop: 10,
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressTitle: {color: colors.text, fontSize: 13, fontWeight: '700'},
  progressPct: {color: colors.primary, fontSize: 13, fontWeight: '800'},
  progressTrack: {
    height: 7,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {height: '100%', borderRadius: 4},
  meta: {color: colors.textMuted, fontSize: 12, marginTop: 8},
  inviteBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  inviteLabel: {color: colors.primary, fontSize: 10, fontWeight: '700'},
  inviteCode: {color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: 2},
  shareBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
  },
  shareBtnText: {color: '#FFFFFF', fontWeight: '700', fontSize: 13},
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statsRow: {flexDirection: 'row', gap: 8},
  statBox: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statVal: {fontSize: 18, fontWeight: '800'},
  statLbl: {color: colors.textMuted, fontSize: 11, marginTop: 2},
  trackerSummaryBox: {
    marginTop: 10,
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trackerSummaryTitle: {color: colors.text, fontSize: 12.5, fontWeight: '700'},
  healthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  healthText: {fontSize: 11.5, fontWeight: '700'},
  warnBox: {
    backgroundColor: colors.warningBg,
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warnText: {color: '#92400E', fontSize: 12, lineHeight: 17},
  exportBtn: {
    marginTop: 12,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  exportBtnText: {color: colors.text, fontWeight: '700', fontSize: 13},
  subSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  testerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  clearFilterText: {color: colors.primary, fontSize: 13, fontWeight: '700'},
  filterRow: {marginBottom: 10},
  filterPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginRight: 6,
  },
  filterPillActive: {backgroundColor: colors.primary, borderColor: colors.primary},
  filterPillText: {color: colors.textMuted, fontSize: 12, fontWeight: '600'},
  filterPillTextActive: {color: '#FFFFFF'},
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: colors.bg,
    borderRadius: 8,
    marginBottom: 10,
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 5},
  legendSwatch: {width: 10, height: 10, borderRadius: 3},
  legendText: {color: colors.textMuted, fontSize: 11, fontWeight: '600'},
  emptyText: {color: colors.textMuted, fontSize: 13},
  testerCard: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  testerCardWarn: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
  },
  permWarnBanner: {
    backgroundColor: colors.warningBg,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  permWarnBannerText: {
    color: '#92400E',
    fontSize: 11.5,
    fontWeight: '600',
  },
  testerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  testerName: {color: colors.text, fontSize: 14.5, fontWeight: '700'},
  testerEmail: {color: colors.textSubtle, fontSize: 11.5, marginTop: 1},
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  badgeText: {fontSize: 11, fontWeight: '700'},
  todayTrackerBox: {marginTop: 10},
  todayTrackerLabel: {color: colors.text, fontSize: 12, fontWeight: '600'},
  todayStateText: {color: colors.textMuted, fontSize: 11, fontWeight: '700'},
  testerMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  metricText: {color: colors.textMuted, fontSize: 11.5},
  metricStrong: {color: colors.text, fontWeight: '700'},
  dayDots: {flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10},
  dot: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotToday: {borderWidth: 1.5, borderColor: colors.text},
  dotNum: {fontSize: 10.5, fontWeight: '700'},
  fbItem: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    marginTop: 8,
  },
  fbTop: {flexDirection: 'row', justifyContent: 'space-between'},
  fbAuthor: {color: colors.textMuted, fontSize: 11.5, fontWeight: '600'},
  fbCat: {fontSize: 11, fontWeight: '800'},
  fbMsg: {color: colors.text, fontSize: 13, marginTop: 4},
});

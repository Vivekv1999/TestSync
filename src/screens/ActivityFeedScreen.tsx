import React, {useEffect, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useApp} from '../context/AppContext';
import {FirebaseService} from '../services/firebase';
import {CampaignTester, FeedbackEntry} from '../types/models';
import {colors, shadows} from '../theme/colors';

interface ActivityFeedScreenProps {
  onBack: () => void;
}

interface AlertItem {
  id: string;
  tone: 'warning' | 'danger' | 'info';
  appName: string;
  title: string;
  subtitle: string;
}

export const ActivityFeedScreen: React.FC<ActivityFeedScreenProps> = ({onBack}) => {
  const {ownedCampaigns} = useApp();
  const [testersMap, setTestersMap] = useState<Record<string, CampaignTester[]>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, FeedbackEntry[]>>({});

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    ownedCampaigns.forEach(c => {
      unsubs.push(
        FirebaseService.subscribeCampaignTesters(c.id, list => {
          setTestersMap(prev => ({...prev, [c.id]: list}));
        }),
      );
      unsubs.push(
        FirebaseService.subscribeCampaignFeedback(c.id, list => {
          setFeedbackMap(prev => ({...prev, [c.id]: list}));
        }),
      );
    });
    return () => unsubs.forEach(u => u());
  }, [ownedCampaigns]);

  const items: AlertItem[] = [];
  ownedCampaigns.forEach(c => {
    const testers = testersMap[c.id] ?? [];
    const feedback = feedbackMap[c.id] ?? [];

    const permsOff = testers.filter(
      t => t.membershipStatus === 'ACTIVE' && t.permissionRevoked,
    );
    if (permsOff.length > 0) {
      items.push({
        id: `${c.id}-perm`,
        tone: 'warning',
        appName: c.appName,
        title: `${permsOff.length} tester(s) have permissions OFF`,
        subtitle: permsOff.map(t => t.displayName).join(', '),
      });
    }

    const notInstalled = testers.filter(
      t => t.membershipStatus === 'ACTIVE' && t.targetInstalled === false,
    );
    if (notInstalled.length > 0) {
      items.push({
        id: `${c.id}-inst`,
        tone: 'danger',
        appName: c.appName,
        title: `${notInstalled.length} tester(s) haven't installed yet`,
        subtitle: notInstalled.map(t => t.displayName).join(', '),
      });
    }

    feedback.slice(0, 5).forEach(f => {
      items.push({
        id: `fb-${f.id}`,
        tone: f.category === 'BUG' ? 'danger' : 'info',
        appName: c.appName,
        title: `${f.category} from ${f.displayName}`,
        subtitle: f.message,
      });
    });
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Activity & Alerts</Text>
        <View style={{width: 60}} />
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>All clear</Text>
          <Text style={styles.emptyText}>
            Alerts for permissions off, uninstalled apps, and tester feedback will appear here.
          </Text>
        </View>
      ) : (
        items.map(item => {
          const bg =
            item.tone === 'danger'
              ? colors.dangerBg
              : item.tone === 'warning'
              ? colors.warningBg
              : colors.infoBg;
          const fg =
            item.tone === 'danger'
              ? colors.danger
              : item.tone === 'warning'
              ? colors.warning
              : colors.info;
          return (
            <View key={item.id} style={styles.card}>
              <View style={[styles.appPill, {backgroundColor: bg}]}>
                <Text style={[styles.appPillText, {color: fg}]}>{item.appName}</Text>
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.sub}>{item.subtitle}</Text>
            </View>
          );
        })
      )}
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
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    ...shadows.card,
  },
  emptyTitle: {color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 4},
  emptyText: {color: colors.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19},
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    marginBottom: 10,
    ...shadows.card,
  },
  appPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  appPillText: {fontSize: 10.5, fontWeight: '800'},
  title: {color: colors.text, fontSize: 14, fontWeight: '700'},
  sub: {color: colors.textMuted, fontSize: 12.5, marginTop: 3, lineHeight: 18},
});

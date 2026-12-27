import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {colors, shadows} from '../theme/colors';

interface PrivacyPolicyScreenProps {
  onBack: () => void;
}

export const PrivacyPolicyScreen: React.FC<PrivacyPolicyScreenProps> = ({
  onBack,
}) => {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Privacy & Data Safety</Text>
        <View style={{width: 60}} />
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>What Test Sync Collects</Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>Account Info:</Text> Name and email address used only for authentication and identifying testers/developers inside campaigns.
        </Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>App Usage Time:</Text> Foreground duration for joined test apps only (via Android Usage Access), used to track daily test goals.
        </Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>Feedback Notes:</Text> Bug reports and ideas you choose to submit to the campaign developer.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Permissions Explained</Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>Usage Access:</Text> Measures daily minutes in the target test app and detects non-whitelisted apps during lock mode.
        </Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>Display Over Other Apps:</Text> Displays the daily check-in and lock gate screen.
        </Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>Call State (Phone):</Text> Used solely to hide overlays during active/incoming phone calls. Test Sync never reads phone numbers or call logs.
        </Text>
        <Text style={styles.item}>
          • <Text style={styles.bold}>No AccessibilityService:</Text> Test Sync does not use Android Accessibility APIs.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Your Data & Account Deletion</Text>
        <Text style={styles.item}>
          • Testers can leave any campaign at any time from the My Test tab.
        </Text>
        <Text style={styles.item}>
          • You can permanently delete your account and profile data anytime from the Profile screen.
        </Text>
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
  title: {color: colors.text, fontSize: 15.5, fontWeight: '800', marginBottom: 8},
  item: {color: colors.textMuted, fontSize: 13, lineHeight: 20, marginBottom: 6},
  bold: {color: colors.text, fontWeight: '700'},
});
